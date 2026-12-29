import asyncio

import feedparser
import pytest

import src.services.media_service as media_service
from conftest import FakeAI

FEED = """<rss version="2.0"><channel>
<item><title>Ny bro i Hamar</title><link>https://nrk.no/bro</link><description>Broen åpner i mai.</description></item>
<item><title>Mye snø i Tromsø</title><link>https://nrk.no/snø</link><description>Det snør mye.</description></item>
</channel></rss>"""


class FakeNRK:
    """Stands in for NRK's news feed."""

    def __init__(self):
        self.is_down = False

    def read(self):
        if self.is_down:
            raise ConnectionError("The fake NRK is down")
        return feedparser.parse(FEED).entries


@pytest.fixture(autouse=True)
def nrk(monkeypatch):
    fake = FakeNRK()
    monkeypatch.setattr(media_service, "read_feed", fake.read)
    return fake


@pytest.fixture(autouse=True)
def rater(monkeypatch):
    """The AI that rates how hard an article is."""
    fake = FakeAI("A2")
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


# Given the AI answers with something else than just a level
# When the app is opened again
# Then a clear level is used, and anything else is left out
@pytest.mark.parametrize("answer, level", [
    ("B2", "B2"),
    (' "c1".\n', "C1"),
    ("I think it is B1", None),
    ("B3", None),
    ("", None),
])
def test_only_real_levels_are_saved(app, rater, answer, level):
    rater.answer = answer
    open_news(app)

    assert levels(open_news(app)) == [level, level]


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
