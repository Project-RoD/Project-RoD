import sqlite3

import pytest

import src.services.db_service as db
from src.services.textgen_service import get_system_prompt

WRITE_OR_TALK = pytest.mark.parametrize("talking", [False, True], ids=["write", "talk"])


def without_ids(messages):
    return [{name: value for name, value in message.items() if name != "id"} for message in messages]


# Given someone who has never used RoD
# When they send "Hei"
# Then they get RoD's reply, and both messages are saved
def test_first_message_gets_a_reply_and_is_saved(app, rod):
    app.choose_level("B1")
    rod.answer = "Hei! Hva heter du?"

    reply = app.chat("Hei")

    assert reply["content"] == "Hei! Hva heter du?"
    assert without_ids(app.messages(reply["conversation_id"])) == [
        {"role": "user", "content": "Hei", "translation": None},
        {"role": "assistant", "content": "Hei! Hva heter du?", "translation": None},
    ]


# Given a conversation with earlier messages
# When the user sends another one
# Then RoD sees the earlier messages in the right order
def test_rod_sees_earlier_messages_in_order(app, rod):
    rod.answer = "Hei! Hva heter du?"
    conversation = app.chat("Hei")["conversation_id"]

    reply = app.chat("Jeg heter Kari", conversation_id=conversation)

    assert reply["conversation_id"] == conversation
    instructions, *history = rod.requests[-1]
    assert history == [
        {"role": "user", "content": "Hei"},
        {"role": "assistant", "content": "Hei! Hva heter du?"},
        {"role": "user", "content": "Jeg heter Kari"},
    ]


# Given an existing conversation
# When the user starts a new chat
# Then RoD sees nothing from the old one
def test_new_chat_starts_without_the_old_messages(app, rod):
    old = app.chat("Jeg liker fotball")["conversation_id"]

    new = app.chat("Hei igjen", new_chat=True)["conversation_id"]

    assert new != old
    instructions, *history = rod.requests[-1]
    assert history == [{"role": "user", "content": "Hei igjen"}]


# Given two chats
# When the user sends a message in the older one
# Then it is saved there, RoD sees only that chat, and the newer one doesn't change
def test_an_older_chat_can_be_continued(app, rod):
    older = app.chat("Jeg liker fotball")["conversation_id"]
    newer = app.chat("Jeg liker kaffe", new_chat=True)["conversation_id"]
    newer_messages = app.messages(newer)

    reply = app.chat("Hvem vant kampen?", conversation_id=older)

    assert reply["conversation_id"] == older
    assert "Hvem vant kampen?" in str(app.messages(older))
    assert "Jeg liker fotball" in str(rod.requests[-1])
    assert "Jeg liker kaffe" not in str(rod.requests[-1])
    assert app.messages(newer) == newer_messages


# Given a user on level B1
# When they chat
# Then RoD gets the B1 instructions, not the beginner ones
def test_rod_follows_the_users_level(app, rod):
    app.choose_level("B1")

    app.chat("Hei")

    instructions = rod.requests[-1][0]["content"]
    assert instructions == get_system_prompt("B1")
    assert instructions != get_system_prompt("A1")


# Given a chat started from a news article
# When the user sends a first and a second message
# Then RoD knows the article both times
def test_rod_remembers_the_article(app, rod):
    article = {"title": "Ny bro i Hamar", "summary": "Broen åpner i mai."}

    conversation = app.chat("Hva synes du?", new_chat=True, article=article)["conversation_id"]
    app.chat("Når åpner den?", conversation_id=conversation)

    first, second = [str(request) for request in rod.requests]
    assert "Ny bro i Hamar" in first and "Broen åpner i mai." in first
    assert "Ny bro i Hamar" in second and "Broen åpner i mai." in second


# Given a user on A1
# When they write or talk to RoD
# Then the translation comes on its own, and is still there when they open the chat again
@WRITE_OR_TALK
def test_a1_gets_a_separate_translation(app, rod, talking):
    app.choose_level("A1")
    rod.answer = "Så fint! Kjøpte du noe godt?"
    rod.translation = "How nice! Did you buy anything good?"

    reply = app.send("Jeg var på butikken", talking=talking).json()

    assert reply["content"] == "Så fint! Kjøpte du noe godt?"
    assert reply["translation"] == "How nice! Did you buy anything good?"
    assert without_ids(app.messages(reply["conversation_id"])) == [
        {"role": "user", "content": "Jeg var på butikken", "translation": None},
        {"role": "assistant", "content": "Så fint! Kjøpte du noe godt?",
         "translation": "How nice! Did you buy anything good?"},
    ]


# Given a reply with a translation
# When the user sends another message
# Then neither RoD nor the grammar checker is sent the English, which would cost more
def test_the_translation_is_only_for_the_user(app, rod, checker):
    app.choose_level("A1")
    rod.translation = "How nice!"
    conversation = app.chat("Hei")["conversation_id"]

    app.chat("Jeg heter Kari", conversation_id=conversation)

    assert "How nice!" not in str(rod.requests)
    assert "How nice!" not in str(checker.requests)


# Given a user on A2 or higher
# When they write or talk to RoD
# Then there is no translation
@WRITE_OR_TALK
@pytest.mark.parametrize("level", ["A2", "B1"])
def test_higher_levels_get_no_translation(app, rod, level, talking):
    app.choose_level(level)
    rod.answer = "Så fint! Kjøpte du noe godt?"

    reply = app.send("Jeg var på butikken", talking=talking).json()

    assert reply["content"] == "Så fint! Kjøpte du noe godt?"
    assert reply["translation"] is None


# Given the AI forgets the translation
# When a user on A1 sends a message
# Then they still get the reply
def test_a_missing_translation_does_not_stop_the_reply(app, rod):
    app.choose_level("A1")
    rod.broken_answer = '{"reply": "Så fint!"}'

    reply = app.chat("Hei")

    assert (reply["content"], reply["translation"]) == ("Så fint!", None)


# Given a database from before translations were saved
# When the backend starts, also more than once
# Then the old messages are still there, and new ones can be saved
def test_an_older_database_still_works(app):
    conversation = app.chat("Hei")["conversation_id"]
    with sqlite3.connect(db.DB_FILE) as old:
        old.execute("ALTER TABLE messages DROP COLUMN translation")
    old.close()

    db.init_db()
    db.init_db()

    app.chat("Jeg heter Kari", conversation_id=conversation)
    messages = app.messages(conversation)
    assert [message["content"] for message in messages if message["role"] == "user"] == ["Hei", "Jeg heter Kari"]
    assert messages[1]["translation"] is None
    assert messages[3]["translation"] == "Hi! How are you?"


# Given the AI is down, says nothing or answers in the wrong format
# When the user writes or talks to RoD
# Then the app gets an error, not something that looks like RoD said it, and we don't pay for a grammar check
@WRITE_OR_TALK
@pytest.mark.parametrize("answer", [None, "", "Hei!", "[]", '{"reply": ""}', '{"reply": null}', '{"translation": "Hi"}'])
def test_a_failed_reply_is_an_error(app, rod, checker, answer, talking):
    app.choose_level("A1")
    rod.is_down = answer is None
    rod.broken_answer = answer

    response = app.send("Hei", talking=talking)

    assert response.status_code == 502
    assert "content" not in response.json()
    assert checker.requests == []


# Given a reply that failed
# When the user tries again
# Then their message is saved once, not twice, and RoD sees it once
@WRITE_OR_TALK
def test_trying_again_does_not_repeat_the_message(app, rod, talking):
    app.choose_level("B1")
    conversation = app.chat("Hei")["conversation_id"]
    before = app.messages(conversation)
    rod.is_down = True
    app.send("Jeg heter Kari", conversation_id=conversation, talking=talking)
    assert app.messages(conversation) == before

    rod.is_down = False
    app.send("Jeg heter Kari", conversation_id=conversation, talking=talking)

    said = [message["content"] for message in app.messages(conversation) if message["role"] == "user"]
    assert said == ["Hei", "Jeg heter Kari"]
    assert str(rod.requests[-1]).count("Jeg heter Kari") == 1


# Given a new chat
# When the very first reply fails
# Then no empty chat is left in the list, and older chats are still there
@WRITE_OR_TALK
def test_a_failed_first_message_leaves_no_empty_chat(app, rod, talking):
    app.choose_level("B1")
    older = app.chat("Jeg liker fotball")["conversation_id"]
    rod.is_down = True

    app.send("Hei", new_chat=True, talking=talking)

    assert [chat["id"] for chat in app.history()] == [older]


# Given two chats
# When the user goes back to the older one and writes there
# Then it comes first in the list, with RoD's last answer and the time it was used
def test_the_chat_you_used_last_comes_first(app, rod, set_date):
    set_date("2026-12-01")
    first = app.chat("Jeg liker fotball")["conversation_id"]
    set_date("2026-12-02")
    second = app.chat("Jeg liker kaffe", new_chat=True)["conversation_id"]
    set_date("2026-12-03")
    rod.answer = "Hvem vant kampen?"
    app.chat("Jeg så en kamp", conversation_id=first)

    chats = app.history()

    assert [chat["id"] for chat in chats] == [first, second]
    assert chats[0]["last_message"] == "Hvem vant kampen?"
    assert [chat["date"][:10] for chat in chats] == ["2026-12-03", "2026-12-02"]


# Given someone at any level, who talks or writes
# When they send a message
# Then RoD is told to always help when they ask for English, and to go on in Norwegian
@pytest.mark.parametrize("talking", [True, False])
@pytest.mark.parametrize("level", ["A1", "A2", "B1", "C1"])
def test_rod_always_helps_with_english_when_asked(app, rod, level, talking):
    app.choose_level(level)

    app.chat("Hva betyr koselig?", talking=talking)

    instructions = rod.requests[0][0]["content"]
    assert "ber om engelsk, skal du alltid gi en kort engelsk oversettelse. Fortsett så samtalen på norsk." in instructions


# Given someone at each level
# When they want something explained, without asking for English
# Then RoD is told to explain in Norwegian only from A2. At A1, the English translation comes along anyway
@pytest.mark.parametrize("level", ["A1", "A2", "B1", "C1"])
def test_english_only_comes_when_asked_from_a2(app, rod, level):
    app.choose_level(level)

    app.chat("Kan du forklare hva dugnad er?")

    instructions = rod.requests[0][0]["content"]
    assert ("Da forklarer du bare på norsk, uten engelske ord." in instructions) == (level != "A1")
