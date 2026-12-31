import json

import pytest

MISTAKE = json.dumps({
    "has_error": True,
    "correction": "Jeg går til butikken",
    "explanation": "Use the present tense here.",
})
NO_MISTAKE = json.dumps({"has_error": False, "correction": "", "explanation": ""})


# Given the checker finds a mistake
# When the user opens corrections
# Then they see their sentence, the correction and the explanation
def test_a_mistake_shows_up_in_corrections(app, checker):
    checker.answer = MISTAKE

    conversation = app.chat("Jeg gå til butikken")["conversation_id"]

    [correction] = app.corrections(conversation)
    assert correction["user_text"] == "Jeg gå til butikken"
    assert correction["correction"] == "Jeg går til butikken"
    assert correction["explanation"] == "Use the present tense here."


# Given a correct sentence
# When it is checked
# Then no correction is saved
def test_a_correct_sentence_gives_no_correction(app, checker):
    checker.answer = NO_MISTAKE

    conversation = app.chat("Jeg går til butikken")["conversation_id"]

    assert len(checker.requests) == 1
    assert app.corrections(conversation) == []


# Given RoD has replied
# When the checker runs
# Then it gets both the user's message and RoD's reply (the Oracle)
def test_the_checker_gets_rods_reply(app, rod, checker):
    rod.answer = "Så fint! Hva skal du kjøpe?"

    app.chat("Jeg gå til butikken")

    [request] = checker.requests
    question = request[-1]["content"]
    assert "Jeg gå til butikken" in question
    assert "Så fint! Hva skal du kjøpe?" in question


# Given the checker returns nonsense
# When the user sends a message
# Then RoD still replies, and no correction is saved
def test_a_broken_checker_does_not_break_the_chat(app, rod, checker):
    rod.answer = "Hei! Hva heter du?"
    checker.answer = "this is not JSON"

    reply = app.chat("Hei")

    assert reply["content"] == "Hei! Hva heter du?"
    assert app.corrections(reply["conversation_id"]) == []


# Given two conversations, with a mistake in the first one
# When the user opens corrections in each
# Then the mistake only shows up in the first
def test_corrections_stay_in_their_own_conversation(app, checker):
    checker.answer = MISTAKE
    first = app.chat("Jeg gå til butikken")["conversation_id"]
    checker.answer = NO_MISTAKE
    second = app.chat("Jeg liker kaffe", new_chat=True)["conversation_id"]

    assert len(app.corrections(first)) == 1
    assert app.corrections(second) == []


# Given a conversation with a mistake in the second message
# When the app gets the messages and the corrections
# Then the correction points to that message, and the reply to it said the same number
def test_a_correction_belongs_to_the_right_message(app, checker):
    checker.answer = NO_MISTAKE
    conversation = app.chat("Jeg gå til butikken")["conversation_id"]
    checker.answer = MISTAKE
    reply = app.chat("Jeg gå til butikken", conversation_id=conversation)

    [correction] = app.corrections(conversation)

    first, _, second, _ = app.messages(conversation)
    assert correction["message_id"] == second["id"] == reply["user_message_id"]
    assert second["id"] != first["id"]


# Given a sentence where only capital letters or punctuation could be better
# When the checker calls it a mistake
# Then there is no correction, because nothing is wrong with the words
@pytest.mark.parametrize("written, correction", [
    ("jeg heter kari", "Jeg heter Kari."),
    ("Hei jeg heter Kari", "Hei, jeg heter Kari!"),
    ("Ja - det er fint", "Ja, det er fint."),
])
def test_capital_letters_and_punctuation_are_not_mistakes(app, checker, written, correction):
    checker.answer = json.dumps({"has_error": True, "correction": correction, "explanation": "Capital letters."})

    conversation = app.chat(written)["conversation_id"]

    assert app.corrections(conversation) == []


# Given a small mistake in how a word is written
# When the checker finds it
# Then it is a correction, also when it's only a space, a hyphen or an accent
@pytest.mark.parametrize("written, correction", [
    ("Jeg bor på en bonde gård", "Jeg bor på en bondegård"),
    ("Send meg en epost", "Send meg en e-post"),
    ("Jeg vil ha en kafe", "Jeg vil ha en kafé"),
])
def test_small_spelling_mistakes_are_corrections(app, checker, written, correction):
    checker.answer = json.dumps({"has_error": True, "correction": correction, "explanation": "Spelling."})

    conversation = app.chat(written)["conversation_id"]

    assert len(app.corrections(conversation)) == 1


# Given corrections in two chats, and someone else who also uses RoD
# When the user opens all corrections
# Then they see their own from both chats, with the newest first, and nobody else's
def test_all_corrections_newest_first(app, checker):
    checker.answer = MISTAKE
    app.chat("Jeg gå til butikken")
    app.chat("Han gå til butikken", new_chat=True)
    app.chat("Vi gå til butikken", user="ola")

    assert [one["user_text"] for one in app.all_corrections()] == ["Han gå til butikken", "Jeg gå til butikken"]
    assert [one["user_text"] for one in app.all_corrections(user="ola")] == ["Vi gå til butikken"]


# Given someone at each level
# When their message is checked
# Then the explanation is in the language of the app: English at A1, and very simple Norwegian from A2
@pytest.mark.parametrize("level, language", [
    ("A1", "enkel engelsk"), ("A2", "veldig enkel norsk"), ("B1", "veldig enkel norsk"),
])
def test_explanations_are_in_the_language_of_the_app(app, checker, level, language):
    app.choose_level(level)

    app.chat("Jeg gå til butikken")

    instructions = checker.requests[0][0]["content"]
    assert f'"explanation". Skriv den på {language}' in instructions
    assert ("Here is how" in instructions) == (level == "A1")


# Given someone at any level
# When they ask RoD what something means
# Then the checker is told that asking for English is never a mistake
@pytest.mark.parametrize("level", ["A1", "A2", "B1", "C1"])
def test_asking_for_english_is_never_a_mistake(app, checker, level):
    app.choose_level(level)

    app.chat("Hva betyr koselig på engelsk?")

    instructions = checker.requests[0][0]["content"]
    assert "ber om engelsk eller en oversettelse, er det ALDRI en feil" in instructions
    assert "Engelsk skal markeres som feil" not in instructions


# Given someone at any level
# When their message is checked
# Then the checker is told to quote exactly what they wrote. From A2, it must also say why in one simple sentence
@pytest.mark.parametrize("level", ["A1", "A2", "B1"])
def test_explanations_quote_the_user_and_say_why(app, checker, level):
    app.choose_level(level)

    app.chat("Jeg gå til butikken")

    instructions = checker.requests[0][0]["content"]
    assert "NØYAKTIG det de skrev" in instructions
    assert ("Si alltid hvorfor i én kort og enkel setning" in instructions) == (level != "A1")
