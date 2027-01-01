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
SMALL_IMAGE_WIDTH = 640  # Sharp in a list on a phone, and a fifth of the size of the biggest one
LEVELS = ("A2", "B1", "B2", "C1")
LANGUAGES = ("bokmål", "nynorsk")

refresh_lock = asyncio.Lock()

async def rate_article(title: str, summary: str) -> tuple[Optional[str], Optional[str]]:
    """
    Uses a small model to guess the reading level, and if it's bokmål or nynorsk.
    NRK's web pages say which one it is too, but not always correctly.
    Returns None for what the answer doesn't say clearly.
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

    Also say if the text is written in bokmål or nynorsk. Look at words such as "ikke"/"ikkje", "en"/"ein" and "fra"/"frå".
    Names and quotes don't count.

    CRITICAL: Respond with ONLY the level and the language (e.g. "B1 bokmål"). Do not write sentences.
    """

    response = await client.chat.completions.create(
        model="gpt-6-luna",
        messages=[{"role": "system", "content": "You are a linguistics expert."},
                  {"role": "user", "content": prompt}]
    )
    content = response.choices[0].message.content or ""
    print(f"📊 Classified '{title[:20]}...' as: {content}")

    level, _, language = content.strip(' ."\n').partition(" ")
    if level.upper() not in LEVELS:
        return None, None
    return level.upper(), language.lower() if language.lower() in LANGUAGES else None

def extract_images(entry) -> tuple[Optional[str], Optional[str]]:
    """NRK's own picture: the biggest one, and a small one for lists. None if the article has none."""
    # A video has no address here
    pictures = [media for media in entry.get('media_content', []) if media.get('url') and media.get('medium') != 'video']
    if pictures:
        def width(picture): return int(picture.get('width', 0))
        big = max(pictures, key=width)
        small = min((picture for picture in pictures if width(picture) >= SMALL_IMAGE_WIDTH), key=width, default=big)
        return big['url'], small['url']
    img = BeautifulSoup(str(entry.get('summary', '')), 'html.parser').find('img')
    url = str(img['src']) if img and img.get('src') else None
    return url, url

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
        image_url, small_image_url = extract_images(entry)
        db.save_media_item({
            "title": str(entry.get('title', 'No Title')),
            "summary": clean_summary(str(entry.get('summary', ''))),
            "link": str(entry.get('link', '')),
            "image_url": image_url,
            "small_image_url": small_image_url,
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
            level, language = await rate_article(article["title"], article["summary"])
        except Exception as e:
            print(f"⚠️ Could not rate the news, trying again next time: {e}")
            return
        if level:
            db.set_media_level(article["link"], level, language)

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
