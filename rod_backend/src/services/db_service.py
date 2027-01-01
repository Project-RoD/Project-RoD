import sqlite3
import json
from pathlib import Path
from datetime import datetime
from typing import List, Optional, Dict

# Define the database file location
BASE_DIR = Path(__file__).resolve().parent.parent.parent
DB_FILE = BASE_DIR / "rod.db"

def get_connection():
    """Establishes a connection to the SQLite database."""
    conn = sqlite3.connect(str(DB_FILE))
    conn.row_factory = sqlite3.Row 
    return conn

def init_db():
    """Initializes the database tables."""
    print(f"Initializing Database at: {DB_FILE}")
    conn = get_connection()
    cursor = conn.cursor()
    
    # 1. Users
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        proficiency_level TEXT DEFAULT 'A1',
        streak_days INTEGER DEFAULT 0,
        last_active_date TEXT,
        created_at TEXT
    )
    """)

    # 2. Conversations
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        context_lock TEXT, 
        title TEXT,
        created_at TEXT,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )
    """)

    # 3. Messages
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id INTEGER,
        role TEXT,
        content TEXT,
        created_at TEXT,
        translation TEXT,
        FOREIGN KEY(conversation_id) REFERENCES conversations(id)
    )
    """)
    # Databases made before v0.10 don't have the translation yet
    columns = [row["name"] for row in cursor.execute("PRAGMA table_info(messages)")]
    if "translation" not in columns:
        cursor.execute("ALTER TABLE messages ADD COLUMN translation TEXT")

    # 4. Feedback
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS feedback (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        message_id INTEGER,
        user_text TEXT,
        correction TEXT,
        explanation TEXT,
        created_at TEXT,
        FOREIGN KEY(message_id) REFERENCES messages(id)
    )
    """)

    # 5. Media Cache
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS media_cache (
        link TEXT PRIMARY KEY,
        title TEXT,
        summary TEXT,
        image_url TEXT,
        level TEXT,
        source TEXT,
        created_at TEXT,
        published_at TEXT,
        small_image_url TEXT,
        language TEXT
    )
    """)
    # Databases made before v0.10 don't have these yet
    columns = [row["name"] for row in cursor.execute("PRAGMA table_info(media_cache)")]
    for column in ("published_at", "small_image_url", "language"):
        if column not in columns:
            cursor.execute(f"ALTER TABLE media_cache ADD COLUMN {column} TEXT")
    
    conn.commit()
    conn.close()
    print("Database Initialized")


# USER FUNCTIONS
def create_user_if_not_exists(user_id: str):
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("INSERT OR IGNORE INTO users (id, created_at) VALUES (?, ?)", 
                       (user_id, datetime.now().isoformat()))
        conn.commit()
    except Exception as e:
        print(f"Error creating user: {e}")
    finally:
        conn.close()

def set_user_level(user_id: str, level: str):
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            INSERT INTO users (id, proficiency_level, created_at) 
            VALUES (?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET proficiency_level=excluded.proficiency_level
        """, (user_id, level, datetime.now().isoformat()))
        conn.commit()
    finally:
        conn.close()

def get_user_level(user_id: str) -> str:
    conn = get_connection()
    cursor = conn.cursor()
    row = cursor.execute("SELECT proficiency_level FROM users WHERE id = ?", (user_id,)).fetchone()
    conn.close()
    if row and row['proficiency_level']:
        return row['proficiency_level']
    return 'A1'

def update_user_streak(user_id: str):
    """
    Updates streak based on activity. 
    Rules:
    - Active today? Do nothing.
    - Active yesterday? Streak + 1.
    - Inactive for > 1 day? Reset to 1.
    """
    conn = get_connection()
    cursor = conn.cursor()
    
    # Get current state
    row = cursor.execute("SELECT streak_days, last_active_date FROM users WHERE id = ?", (user_id,)).fetchone()
    
    today_str = datetime.now().date().isoformat()
    
    if not row:
        create_user_if_not_exists(user_id)
        current_streak = 1
    else:
        last_date_str = row['last_active_date']
        current_streak = row['streak_days'] or 0
        
        if last_date_str == today_str:
            # Already active today, do nothing
            conn.close()
            return
        
        if last_date_str:
            last_date = datetime.fromisoformat(last_date_str).date()
            delta = (datetime.now().date() - last_date).days
            
            if delta == 1:
                # Was active yesterday -> Increment
                current_streak += 1
            else:
                # Missed a day (or more) -> Reset
                current_streak = 1
        else:
            # First time active
            current_streak = 1

    # Save updates
    cursor.execute("UPDATE users SET streak_days = ?, last_active_date = ? WHERE id = ?", 
                   (current_streak, today_str, user_id))
    conn.commit()
    conn.close()

def get_user_streak(user_id: str) -> int:
    conn = get_connection()
    cursor = conn.cursor()
    row = cursor.execute("SELECT streak_days, last_active_date FROM users WHERE id = ?", (user_id,)).fetchone()
    conn.close()
    if not row or not row['last_active_date']:
        return 0

    # Active yesterday still counts: the user has the rest of today to continue
    last_date = datetime.fromisoformat(row['last_active_date']).date()
    missed_a_day = (datetime.now().date() - last_date).days > 1
    return 0 if missed_a_day else row['streak_days']


# CONVERSATION FUNCTIONS
def start_new_conversation(user_id: str, context_data: Optional[dict] = None) -> int:
    conn = get_connection()
    cursor = conn.cursor()
    
    context_str = json.dumps(context_data) if context_data else None
    
    cursor.execute("""
        INSERT INTO conversations (user_id, context_lock, created_at) 
        VALUES (?, ?, ?)
    """, (user_id, context_str, datetime.now().isoformat()))
    
    conversation_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return conversation_id or 0

def owns_conversation(user_id: str, conversation_id: int) -> bool:
    conn = get_connection()
    cursor = conn.cursor()
    row = cursor.execute("SELECT 1 FROM conversations WHERE id = ? AND user_id = ?", (conversation_id, user_id)).fetchone()
    conn.close()
    return row is not None

def get_latest_conversation_id(user_id: str) -> Optional[int]:
    conn = get_connection()
    cursor = conn.cursor()
    row = cursor.execute("""
        SELECT id FROM conversations
        WHERE user_id = ?
        ORDER BY id DESC LIMIT 1
    """, (user_id,)).fetchone()
    conn.close()
    return row['id'] if row else None

def get_conversation_context(conversation_id: int) -> Optional[dict]:
    conn = get_connection()
    cursor = conn.cursor()
    row = cursor.execute("SELECT context_lock FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
    conn.close()
    if row and row['context_lock']:
        return json.loads(row['context_lock'])
    return None

def update_conversation_title(conversation_id: int, new_title: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE conversations SET title = ? WHERE id = ?", (new_title, conversation_id))
    conn.commit()
    conn.close()

def needs_title(conversation_id: int) -> bool:
    """True from RoD's second answer, until the chat has a title or a name from the user."""
    conn = get_connection()
    cursor = conn.cursor()
    row = cursor.execute("""
        SELECT COUNT(*) AS answers FROM messages
        JOIN conversations c ON c.id = conversation_id
        WHERE c.id = ? AND role = 'assistant' AND COALESCE(c.title, '') = ''
    """, (conversation_id,)).fetchone()
    conn.close()
    return row["answers"] >= 2

def add_title(conversation_id: int, title: str):
    """Only if there is none, because the user may have written a name in the meantime."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE conversations SET title = ? WHERE id = ? AND COALESCE(title, '') = ''", (title, conversation_id)
    )
    conn.commit()
    conn.close()

def get_user_conversations(user_id: str) -> List[Dict]:
    """The user's chats with their last message. The one that was used last comes first. New ones have no title."""
    conn = get_connection()
    cursor = conn.cursor()
    
    query = """
        SELECT c.id, c.title, m.content AS last_message, m.created_at AS last_used
        FROM conversations c
        JOIN messages m ON m.id = (SELECT MAX(id) FROM messages WHERE conversation_id = c.id)
        WHERE c.user_id = ?
        ORDER BY m.id DESC
    """
    rows = cursor.execute(query, (user_id,)).fetchall()
    
    conn.close()
    return [
        {"id": row["id"], "date": row["last_used"], "title": row["title"] or None, "last_message": row["last_message"]}
        for row in rows
    ]


# MESSAGE & FEEDBACK FUNCTIONS
def add_message(conversation_id: int, role: str, content: str, translation: Optional[str] = None) -> int:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO messages (conversation_id, role, content, translation, created_at)
        VALUES (?, ?, ?, ?, ?)
    """, (conversation_id, role, content, translation, datetime.now().isoformat()))
    msg_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return msg_id or 0

def take_back_message(message_id: int):
    """Removes a message RoD couldn't answer, so it isn't there twice when the user tries again."""
    conn = get_connection()
    cursor = conn.cursor()
    row = cursor.execute("SELECT conversation_id FROM messages WHERE id = ?", (message_id,)).fetchone()
    if row:
        cursor.execute("DELETE FROM messages WHERE id = ?", (message_id,))
        # If it was the first message, don't leave an empty chat behind
        cursor.execute("""
            DELETE FROM conversations
            WHERE id = ? AND NOT EXISTS (SELECT 1 FROM messages WHERE conversation_id = conversations.id)
        """, (row["conversation_id"],))
    conn.commit()
    conn.close()

def get_messages(conversation_id: int) -> List[Dict]:
    """The messages as the user sees them, with RoD's translations."""
    conn = get_connection()
    cursor = conn.cursor()
    rows = cursor.execute("""
        SELECT id, role, content, translation FROM messages
        WHERE conversation_id = ? 
        ORDER BY id ASC
    """, (conversation_id,)).fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_chat_history(conversation_id: int) -> List[Dict]:
    """The messages as RoD sees them, without the translations."""
    return [{"role": message["role"], "content": message["content"]} for message in get_messages(conversation_id)]

def add_feedback(message_id: int, user_text: str, correction: str, explanation: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO feedback (message_id, user_text, correction, explanation, created_at)
        VALUES (?, ?, ?, ?, ?)
    """, (message_id, user_text, correction, explanation, datetime.now().isoformat()))
    conn.commit()
    conn.close()

def get_feedback(user_id: str, conversation_id: Optional[int] = None) -> List[Dict]:
    """The corrections in one conversation, or in all of them. The newest first."""
    conn = get_connection()
    cursor = conn.cursor()
    query = """
        SELECT f.message_id, f.user_text, f.correction, f.explanation, f.created_at 
        FROM feedback f
        JOIN messages m ON f.message_id = m.id
        JOIN conversations c ON m.conversation_id = c.id
        WHERE c.user_id = ? AND (? IS NULL OR c.id = ?)
        ORDER BY f.created_at DESC, f.id DESC
    """
    rows = cursor.execute(query, (user_id, conversation_id, conversation_id)).fetchall()
    conn.close()
    return [dict(row) for row in rows]


# MEDIA HUB
def save_media_item(item: Dict):
    """Saves a single media item. If it's already there, it only gets what older versions of RoD didn't save."""
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            INSERT INTO media_cache (link, title, summary, image_url, level, source, created_at, published_at,
                                     small_image_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(link) DO UPDATE SET image_url = excluded.image_url, published_at = excluded.published_at,
                                            small_image_url = excluded.small_image_url
        """, (item['link'], item['title'], item['summary'], item['image_url'], item['level'], item['source'],
              datetime.now().isoformat(), item['published_at'], item['small_image_url']))
        conn.commit()
    finally:
        conn.close()

def get_cached_media(limit=20) -> List[Dict]:
    """The articles that were published last come first. Those without a date come after them."""
    conn = get_connection()
    cursor = conn.cursor()
    rows = cursor.execute("SELECT * FROM media_cache ORDER BY published_at DESC, created_at DESC LIMIT ?", (limit,)).fetchall()
    conn.close()
    return [dict(row) for row in rows]

def set_media_level(link: str, level: str, language: Optional[str]):
    """The language is "bokmål" or "nynorsk", or None if we don't know."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE media_cache SET level = ?, language = ? WHERE link = ?", (level, language, link))
    conn.commit()
    conn.close()