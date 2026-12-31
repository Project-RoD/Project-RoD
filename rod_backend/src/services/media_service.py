import feedparser
from bs4 import BeautifulSoup
from openai import AsyncOpenAI
import os
from dotenv import load_dotenv
import asyncio
from datetime import datetime
from typing import Optional
import src.services.db_service as db

load_dotenv()
API_KEY = os.getenv("OPENAI_API_KEY")
client = AsyncOpenAI(api_key=API_KEY)

NRK_RSS_URL = "https://www.nrk.no/toppsaker.rss"

NRK_TIMEOUT = 10  # Seconds
MAX_ARTICLES = 20
LEVELS = ("A2", "B1", "B2", "C1")

refresh_lock = asyncio.Lock()

async def rate_difficulty(title: str, summary: str) -> Optional[str]:
    """
    Uses a small model to guess the reading level.
    Returns None if the answer isn't a level.
    """
    prompt = f"""
    Classify the Norwegian reading level of this news text.
    Title: "{title}"
    Summary: "{summary}"

    Levels:
    - A2: Very simple, familiar topics.
    - B1: Clear standard language, work/school topics.
    - B2: Complex concrete/abstract topics.
    - C1: Demanding, implicit meaning.

    CRITICAL: Respond with ONLY the two chars (e.g. "B1"). Do not write sentences.
    """

    response = await client.chat.completions.create(
        model="gpt-6-luna",
        messages=[{"role": "system", "content": "You are a linguistics expert."},
                  {"role": "user", "content": prompt}]
    )
    content = response.choices[0].message.content or ""
    print(f"📊 Classified '{title[:20]}...' as: {content}")

    level = content.strip(' ."\n').upper()
    return level if level in LEVELS else None

def extract_image(entry) -> Optional[str]:
    """NRK's own picture, or None if the article has none."""
    if 'media_content' in entry:
        media = sorted(entry.media_content, key=lambda x: int(x.get('width', 0)), reverse=True)
        if media: return str(media[0]['url'])
    if 'summary' in entry:
        soup = BeautifulSoup(str(entry.summary), 'html.parser')
        img = soup.find('img')
        if img and img.get('src'): return str(img['src'])
    return None

def published_at(entry) -> Optional[str]:
    """When NRK published it, in UTC. The app shows it in the time of the phone."""
    time = entry.get('published_parsed')
    return f"{datetime(*time[:6]).isoformat()}Z" if time else None

def clean_summary(html_summary: str) -> str:
    if not html_summary: return ""
    soup = BeautifulSoup(html_summary, 'html.parser')
    return soup.get_text().strip()

def read_feed() -> list:
    """Blocking, so this must run in a separate thread."""
    return feedparser.parse(NRK_RSS_URL).entries

async def save_new_articles():
    """Saves new articles from NRK, without a level. Free."""
    print("🌍 Checking for fresh news...")
    try:
        entries = await asyncio.wait_for(asyncio.to_thread(read_feed), NRK_TIMEOUT)
    except Exception as e:
        print(f"⚠️ Could not read the news: {e!r}")
        return

    for entry in entries[:MAX_ARTICLES]:
        db.save_media_item({
            "title": str(entry.get('title', 'No Title')),
            "summary": clean_summary(str(entry.get('summary', ''))),
            "link": str(entry.get('link', '')),
            "image_url": extract_image(entry),
            "level": None,
            "source": "NRK",
            "published_at": published_at(entry)
        })

async def rate_new_articles():
    """Rates the articles that have no level yet. One paid AI call for each."""
    for article in db.get_cached_media(limit=MAX_ARTICLES):
        if article["level"]:
            continue
        try:
            level = await rate_difficulty(article["title"], article["summary"])
        except Exception as e:
            print(f"⚠️ Could not rate the news, trying again next time: {e}")
            return
        if level:
            db.set_media_level(article["link"], level)

async def refresh_news():
    """Gets the news ready for next time."""
    if refresh_lock.locked():
        return  # Another screen already asked, so don't pay for the same ratings twice
    async with refresh_lock:
        await save_new_articles()
        await rate_new_articles()

async def get_news() -> list:
    """Returns the saved articles right away. Only the very first time, it waits for NRK."""
    if not db.get_cached_media(limit=1):
        await save_new_articles()
    return db.get_cached_media(limit=MAX_ARTICLES)
