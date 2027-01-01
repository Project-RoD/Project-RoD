import asyncio

import feedparser
import pytest

import src.services.db_service as db
import src.services.media_service as media_service
from conftest import FakeAI

def article(title, link, summary, published=None, media=""):
    date = f"<pubDate>{published}</pubDate>" if published else ""
    return f"<item><title>{title}</title><link>https://nrk.no/{link}</link><description>{summary}</description>{date}{media}</item>"


BRIDGE = article("Ny bro i Hamar", "bro", "Broen åpner i mai.", "Thu, 31 Dec 2026 08:14:00 GMT")
SNOW = article("Mye snø i Tromsø", "snø", "Det snør mye.", "Thu, 31 Dec 2026 10:30:00 +0100")


class FakeNRK:
    """Stands in for NRK's news feed."""

    def __init__(self):
        self.is_down = False
        self.articles = [BRIDGE, SNOW]

    def read(self):
        if self.is_down:
            raise ConnectionError("The fake NRK is down")
        return feedparser.parse(f'<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel>{"".join(self.articles)}</channel></rss>').entries


@pytest.fixture(autouse=True)
def nrk(monkeypatch):
    fake = FakeNRK()
    monkeypatch.setattr(media_service, "read_feed", fake.read)
    return fake


@pytest.fixture(autouse=True)
def rater(monkeypatch):
    """The AI that says how hard an article is, and if it's bokmål or nynorsk."""
    fake = FakeAI("A2 bokmål")
    monkeypatch.setattr(media_service, "client", fake)
    return fake


def open_news(app):
    response = app.client.get("/media/news")
    assert response.status_code == 200, response.text
    return response.json()["articles"]


def levels(articles):
    return [article["level"] for article in articles]


# Given a backend that has never fetched news
# When someone opens the app for the first time
# Then they see the news right away, without levels
def test_the_first_launch_shows_news(app):
    articles = open_news(app)

    assert {article["title"] for article in articles} == {"Ny bro i Hamar", "Mye snø i Tromsø"}
    assert levels(articles) == [None, None]


# Given news that was rated in the background
# When the app is opened again
# Then the levels show, and nothing is rated twice
def test_levels_show_next_time_and_are_paid_for_once(app, rater):
    open_news(app)

    assert levels(open_news(app)) == ["A2", "A2"]
    open_news(app)
    assert len(rater.requests) == 2


# Given the AI can't rate the news
# When the app is opened again after it works
# Then the articles had no level instead of a made-up one, and are rated now
def test_a_failed_rating_is_tried_again(app, rater):
    rater.is_down = True
    open_news(app)
    assert levels(open_news(app)) == [None, None]

    rater.is_down = False
    open_news(app)

    assert levels(open_news(app)) == ["A2", "A2"]


# Given the AI answers with something else than just a level and a language
# When the app is opened again
# Then what is clear is used, and anything else is left out
@pytest.mark.parametrize("answer, level, language", [
    ("B2 nynorsk", "B2", "nynorsk"),
    ("A2 bokmål", "A2", "bokmål"),
    (' "c1 Nynorsk".\n', "C1", "nynorsk"),
    ("B1", "B1", None),
    ("B1 svensk", "B1", None),
    ("I think it is B1 bokmål", None, None),
    ("B3 bokmål", None, None),
    ("", None, None),
])
def test_only_real_levels_and_languages_are_saved(app, rater, answer, level, language):
    rater.answer = answer
    open_news(app)

    assert [(news["level"], news["language"]) for news in open_news(app)] == [(level, language)] * 2


# Given new articles
# When RoD finds out how hard they are and which language they are in
# Then it asks once for each article, not once for each question
def test_the_language_costs_no_extra_calls(app, rater):
    open_news(app)

    assert len(rater.requests) == 2
    assert all("nynorsk" in request[1]["content"] for request in rater.requests)


# Given NRK doesn't answer
# When someone opens the app
# Then it still works, and the news comes back when NRK does
def test_the_app_works_without_nrk(app, nrk):
    nrk.is_down = True
    assert open_news(app) == []

    nrk.is_down = False
    assert len(open_news(app)) == 2


# Given two screens that ask for news at the same time
# When both start rating the same articles
# Then each article is only paid for once
def test_two_screens_at_once_pay_once(app, rater, monkeypatch):
    answer_right_away = rater.chat.completions.create

    async def answer_slowly(**request):
        await asyncio.sleep(0.01)
        return await answer_right_away(**request)

    monkeypatch.setattr(rater.chat.completions, "create", answer_slowly)

    async def open_two_screens():
        await asyncio.gather(media_service.refresh_news(), media_service.refresh_news())

    asyncio.run(open_two_screens())

    assert len(rater.requests) == 2


# Given articles that NRK published at different times
# When someone opens the news
# Then the newest one comes first, with the time from NRK and not when RoD found it. One without a date comes last
def test_the_newest_article_comes_first(app, nrk):
    nrk.articles = [article("Uten dato", "uten", "Hei."), BRIDGE, SNOW]

    assert [(news["title"], news["published_at"]) for news in open_news(app)] == [
        ("Mye snø i Tromsø", "2026-12-31T09:30:00Z"),
        ("Ny bro i Hamar", "2026-12-31T08:14:00Z"),
        ("Uten dato", None),
    ]


# Given a database made before RoD saved the date
# When the backend starts again and finds the same article at NRK
# Then the article gets its date, and keeps the level that is already paid for. We don't pay again to get the language
def test_an_older_database_gets_the_new_columns(app, rater):
    conn = db.get_connection()
    conn.execute("ALTER TABLE media_cache DROP COLUMN published_at")
    conn.execute("ALTER TABLE media_cache DROP COLUMN small_image_url")
    conn.execute("ALTER TABLE media_cache DROP COLUMN language")
    conn.execute("INSERT INTO media_cache (link, title, level) VALUES ('https://nrk.no/bro', 'Ny bro i Hamar', 'B2')")
    conn.commit()
    conn.close()
    db.init_db()
    open_news(app)

    bridge = next(news for news in open_news(app) if news["title"] == "Ny bro i Hamar")
    assert (bridge["published_at"], bridge["level"], bridge["language"]) == ("2026-12-31T08:14:00Z", "B2", None)
    assert "Ny bro" not in str(rater.requests)


# Given an article without a picture
# When someone opens the news
# Then the app is told that there is none, instead of getting a logo
def test_an_article_can_be_without_a_picture(app):
    assert [news["image_url"] for news in open_news(app)] == [None, None]


def picture(name, width=None):
    size = f' width="{width}"' if width else ""
    return f'<media:content medium="image" url="https://gfx.nrk.no/{name}.jpg"{size} />'


VIDEO = '<media:content medium="video"><media:player url="https://nrk.no/video" /></media:content>'
ALL_SIZES = picture("1200", 1200) + picture("320", 320) + picture("640", 640) + picture("1600", 1600)


# Given an article with NRK's own picture in some sizes, and maybe a video
# When someone opens the news
# Then the app gets the biggest one, and a small one for the list that is still sharp on a phone. A video is not a picture
@pytest.mark.parametrize("media, big, small", [
    (ALL_SIZES, "1600", "640"),
    (picture("only"), "only", "only"),
    (picture("320", 320), "320", "320"),
    (VIDEO + picture("only"), "only", "only"),
    (VIDEO, None, None),
])
def test_the_right_size_of_picture(app, nrk, media, big, small):
    nrk.articles = [article("Snø", "snø", "Det snør.", media=media)]

    news = open_news(app)[0]

    assert (news["image_url"], news["small_image_url"]) == tuple(
        name and f"https://gfx.nrk.no/{name}.jpg" for name in (big, small)
    )
