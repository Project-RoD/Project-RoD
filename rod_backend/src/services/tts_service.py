import base64
import os
from dotenv import load_dotenv
from elevenlabs.client import AsyncElevenLabs
import asyncio
from pathlib import Path
from typing import Dict, List, Optional

load_dotenv()
API_KEY = os.getenv("ELEVENLABS_API_KEY")
client = AsyncElevenLabs(api_key=API_KEY)

# RoD's own voices, saved in our ElevenLabs account
VOICES = {
    "male": "FFZkSpWp7pjdSrBeaksl",
    "female": "9ZdjTNdQPELpZfQr4dbk",
}
ROD_VOICE = VOICES["male"]

# Resource Folder
# Create a dedicated folder for audio files inside resources
AUDIO_OUTPUT_DIR = Path.cwd() / "src" / "assets" / "audio"
AUDIO_OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def get_word_times(alignment) -> List[Dict]:
    """
    Turns the time of each letter into the time of each word, in seconds,
    so the app can light up the words as they are spoken.
    """
    words = []
    if not alignment:
        return words # The voice still works, only without times

    in_word = False
    letters = zip(alignment.characters, alignment.character_start_times_seconds, alignment.character_end_times_seconds)
    for letter, start, end in letters:
        if letter.isspace():
            in_word = False
        elif in_word:
            words[-1]["text"] += letter
            words[-1]["end"] = end
        else:
            words.append({"text": letter, "start": start, "end": end})
            in_word = True
    return words

async def text_to_speech(chat_text: str, filename="output.mp3") -> Optional[List[Dict]]:
    """
    Asynchronously converts text to speech using ElevenLabs and saves it.
    Returns the time of each word, or None if there is no sound to play.
    """
    print("Generating speech...")
    try:
        speech = await client.text_to_speech.convert_with_timestamps(
            voice_id=ROD_VOICE,
            model_id="eleven_flash_v2_5",
            text=chat_text,
            output_format="mp3_44100_128"
        )
        audio = base64.b64decode(speech.audio_base_64)
        if not audio:
            raise ValueError("The sound is empty")

        output_path = AUDIO_OUTPUT_DIR / filename
        await asyncio.to_thread(output_path.write_bytes, audio)
        print(f"Audio saved to {output_path}")
        return get_word_times(speech.alignment)
    except Exception as e:
        print(f"Could not make speech: {e}")
        return None
