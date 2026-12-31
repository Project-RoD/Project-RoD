import pytest

import src.services.db_service as db


# Given a new chat
# When RoD has answered once
# Then it has no title yet, because it's too early to know what it is about
def test_no_title_after_the_first_answer(app, namer):
    app.chat("Hei")

    assert app.history()[0]["title"] is None
    assert namer.requests == []


# Given a chat with one answer from RoD
# When RoD answers for the second time
# Then the chat gets a title about what was said, and keeps it
@pytest.mark.parametrize("talking", [False, True], ids=["write", "talk"])
def test_a_title_after_the_second_answer(app, namer, talking):
    namer.answer = "Brunost og vafler"
    chat = app.chat("Hei", talking=talking)["conversation_id"]
    app.chat("Jeg liker brunost", conversation_id=chat, talking=talking)

    assert app.history()[0]["title"] == "Brunost og vafler"
    assert "Jeg liker brunost" in str(namer.requests[0])

    app.chat("Og vafler", conversation_id=chat, talking=talking)
    assert len(namer.requests) == 1


# Given a chat the user has named
# When RoD answers again
# Then the name stays, and nothing is paid for a title
def test_a_name_you_wrote_is_never_changed(app, namer):
    chat = app.chat("Hei")["conversation_id"]
    app.rename(chat, "Min samtale")
    app.chat("Jeg liker brunost", conversation_id=chat)

    assert app.history()[0]["title"] == "Min samtale"
    assert namer.requests == []


# Given RoD is just thinking of a title
# When the user writes a name in the meantime
# Then the user's name wins
def test_a_name_you_write_at_the_same_time_wins(app, namer):
    chat = app.chat("Hei")["conversation_id"]
    namer.meanwhile = lambda: db.update_conversation_title(chat, "Min samtale")
    app.chat("Jeg liker brunost", conversation_id=chat)

    assert len(namer.requests) == 1
    assert app.history()[0]["title"] == "Min samtale"


# Given a title can't be made, or what comes back isn't a title
# When RoD answers again later
# Then the chat still worked, and it gets its title then
@pytest.mark.parametrize("answer", [None, "", "Dette er en samtale om brunost og vafler"], ids=["down", "empty", "too long"])
def test_a_failed_title_is_tried_again(app, namer, answer):
    namer.is_down, namer.answer = answer is None, answer
    chat = app.chat("Hei")["conversation_id"]
    app.chat("Jeg liker brunost", conversation_id=chat)
    assert app.history()[0]["title"] is None

    namer.is_down, namer.answer = False, "Brunost og vafler"
    app.chat("Og vafler", conversation_id=chat)
    assert app.history()[0]["title"] == "Brunost og vafler"


# Given the AI puts quotes and a full stop around the title
# When it is saved
# Then only the title itself is left
def test_a_title_has_no_quotes_or_full_stop(app, namer):
    namer.answer = '"Brunost og vafler."\n'
    chat = app.chat("Hei")["conversation_id"]
    app.chat("Jeg liker brunost", conversation_id=chat)

    assert app.history()[0]["title"] == "Brunost og vafler"
