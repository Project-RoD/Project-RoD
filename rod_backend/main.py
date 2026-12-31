import uvicorn
from fastapi import FastAPI, UploadFile, File, Request, HTTPException, BackgroundTasks
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Dict, Optional
from pathlib import Path
import uuid

# Import our modules
import src.services.db_service as db
from src.services.textgen_service import get_rod_response
from src.services.stt_service import speech_to_text, UnusableRecording
from src.services.tts_service import text_to_speech
from src.services.grammar_check_service import analyze_grammar, changes_words
from src.services.title_service import make_title
import src.services.media_service as media

app = FastAPI()

# Pydantic Models (Defines JSON data shape)
class LevelUpdate(BaseModel):
    user_id: str
    level: str # 'A1', 'A2', 'B1'

class UserMessage(BaseModel):
    user_id: str
    message: str
    conversation_id: Optional[int] = None
    context_data: Optional[dict] = None
    force_new: bool = False
    talking: bool = False # Gives short answers

class SynthesisRequest(BaseModel):
    text: str

class TitleUpdate(BaseModel):
    user_id: str
    title: str


# LIFECYCLE
@app.on_event("startup")
async def startup_event():
    """Initialize the Database when server starts."""
    print("Checking database...")
    db.init_db()


# STATIC FILES
AUDIO_DIR = Path.cwd() / "src" / "assets" / "audio"
# Create if it doesn't exist
AUDIO_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/audio", StaticFiles(directory=AUDIO_DIR), name="audio")


def require_owner(user_id: str, conversation_id: int):
    """Someone else's conversation gives the same answer as one that doesn't exist."""
    if not db.owns_conversation(user_id, conversation_id):
        raise HTTPException(status_code=404, detail="Conversation not found")


# ENDPOINTS
@app.post("/user/activity")
async def record_activity(data: LevelUpdate):
    """Generic endpoint to update streak from games/media."""
    db.update_user_streak(data.user_id)
    return {"status": "updated"}

@app.get("/user/streak/{user_id}")
async def get_streak(user_id: str):
    streak = db.get_user_streak(user_id)
    return {"streak": streak}

@app.get("/user/level/{user_id}")
async def get_level(user_id: str):
    return {"level": db.get_user_level(user_id)}

@app.post("/user/level")
async def update_level(data: LevelUpdate):
    """Updates the user's proficiency level."""
    print(f"Setting user {data.user_id} to level {data.level}")
    db.set_user_level(data.user_id, data.level)
    return {"status": "success", "level": data.level}

@app.get("/feedback/{conversation_id}")
async def get_conversation_feedback(conversation_id: int, user_id: str):
    """Returns a list of grammar corrections for a specific chat."""
    require_owner(user_id, conversation_id)
    return {"feedback": db.get_feedback(user_id, conversation_id)}

@app.get("/feedback")
async def get_all_feedback(user_id: str):
    """Returns the grammar corrections from all of the user's chats."""
    return {"feedback": db.get_feedback(user_id)}

async def run_grammar_check(msg_id: int, history: List[Dict], user_text: str, ai_response: str, level: str):
    """
    Background Task: Checks grammar without blocking the chat.
    """
    print(f"🕵️ Checking grammar for: {user_text}")
    result = await analyze_grammar(history, user_text, ai_response, level)
    
    if result and result.get("has_error") and changes_words(user_text, result["correction"]):
        print(f"🚩 Feedback Generated ({level})")
        # Save to DB so the user can see it later in the feedback menu
        db.add_feedback(msg_id, user_text, result["correction"], result["explanation"])
    else:
        print("✅ Message looks good.")

async def give_title(conversation_id: int):
    """
    Background Task: Names a chat by its topic, when there is enough to go by.
    """
    if not db.needs_title(conversation_id):
        return
    title = await make_title(db.get_chat_history(conversation_id))
    if title:
        db.add_title(conversation_id, title)

@app.post("/chat")
async def handle_chat(request: UserMessage, background_tasks: BackgroundTasks):
    """
    The Main Brain. 
    1. Ensures user exists.
    2. Finds/Creates the conversation thread.
    3. Saves user message to DB.
    4. Generates AI response using full DB history.
    5. Saves AI response to DB.
    """
    user_id = request.user_id
    text_input = request.message.strip()

    # Before anything is saved or paid for
    if request.conversation_id is not None:
        require_owner(user_id, request.conversation_id)

    # 1. Ensure User Exists
    db.create_user_if_not_exists(user_id)
    db.update_user_streak(user_id)

    # 2. Determine Conversation ID
    if request.force_new or request.context_data:
        print("Starting NEW conversation")
        conversation_id = db.start_new_conversation(user_id, request.context_data)
    elif request.conversation_id:
        conversation_id = request.conversation_id
        print(f"Resuming conversation ID: {conversation_id}")
    else:
        conversation_id = db.get_latest_conversation_id(user_id)
        if not conversation_id:
            conversation_id = db.start_new_conversation(user_id)

    # 3. Save User Message & Trigger Grammar Check
    msg_id = db.add_message(conversation_id, "user", text_input)

    # 4. Fetch History & Generate Response
    history_dicts = db.get_chat_history(conversation_id)

    active_context = db.get_conversation_context(conversation_id)

    if active_context:
        print(f"📖 Found Active Context: {active_context.get('title')}")
        # Create a "System Note" that Rod sees, but isn't saved to the user's chat log
        context_injection = {
            "role": "system",
            "content": f"""
            VIKTIG KONTEKST:
            Brukeren har nettopp lest artikkelen: "{active_context.get('title')}".
            Sammendrag: "{active_context.get('summary')}".
            
            DINE INSTRUKSER FOR DENNE SAMTALEN:
            1. **FOKUS:** Hele denne samtalen skal handle om denne artikkelen.
            2. **SVAR PÅ SPØRSMÅL:** 
            3. **LED SAMTALEN:** Etter at du har svart, still et spørsmål tilbake om hva brukeren mener om saken.
            """
        }
        # Injects it at the BEGINNING of the history sent to AI
        history_dicts.insert(0, context_injection)

    # 5. Generate Response
    user_level = db.get_user_level(user_id)
    print(f"Generating response for level: {user_level}")
    reply = await get_rod_response(history_dicts, level=user_level, talking=request.talking)

    # Without a reply, the grammar check has no clue to what the user meant, so skip it
    if not reply:
        db.take_back_message(msg_id)
        raise HTTPException(status_code=502, detail="RoD can't answer right now")
    response_text, translation = reply["text"], reply["translation"]

    # 6. Save AI Response
    db.add_message(conversation_id, "assistant", response_text, translation)

    # 7. Trigger Background Checks
    context_history = history_dicts[:-1] 
    
    background_tasks.add_task(
        run_grammar_check, 
        msg_id, 
        context_history, 
        text_input,     
        response_text,
        user_level 
    )
    background_tasks.add_task(give_title, conversation_id)

    return {
        "role": "assistant", 
        "content": response_text, 
        "translation": translation,
        "conversation_id": conversation_id,
        "user_message_id": msg_id # So the app knows which message a correction belongs to
    }


@app.post("/transcribe")
async def handle_transcription(audio_file: UploadFile = File(...)):
    """
    Turns a voice message into text. A failure gives an error status,
    so the app never mistakes an error for something the user said.
    """
    try:
        text = await speech_to_text(await audio_file.read(), audio_file.filename or "")
    except UnusableRecording as e:
        print(f"Unusable recording: {e}")
        raise HTTPException(status_code=422, detail="Could not understand the recording")
    except Exception as e:
        print(f"Error during transcription: {e}")
        raise HTTPException(status_code=502, detail="Speech to text is not working right now")
    return {"text": text}


@app.post("/synthesize")
async def handle_synthesis(request: SynthesisRequest, req: Request):
    """
    Reads a text aloud. Returns where the sound is, and when each word is spoken.
    """
    filename = f"{uuid.uuid4()}.mp3"
    words = await text_to_speech(request.text, filename=filename)

    if words is None:
        raise HTTPException(status_code=500, detail="Failed to generate audio")
    return {"url": f"{req.base_url}audio/{filename}", "words": words}
    
@app.get("/chat/{conversation_id}")
async def get_conversation_messages(conversation_id: int, user_id: str):
    """Loads the actual messages for a specific thread."""
    require_owner(user_id, conversation_id)
    return {"messages": db.get_messages(conversation_id)}

@app.patch("/conversations/{conversation_id}")
async def update_title(conversation_id: int, update: TitleUpdate):
    """Renames a conversation."""
    require_owner(update.user_id, conversation_id)
    db.update_conversation_title(conversation_id, update.title)
    return {"status": "success"}

@app.get("/history/{user_id}")
async def get_history(user_id: str):
    """
    Returns the list of past conversations for the burger menu.
    """
    conversations = db.get_user_conversations(user_id)
    return {"conversations": conversations}

@app.get("/media/news")
async def get_news(background_tasks: BackgroundTasks):
    """
    Returns the saved news. Triggers refresh for next time.
    """
    news = await media.get_news()
    
    background_tasks.add_task(media.refresh_news)
    
    return {"articles": news}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)