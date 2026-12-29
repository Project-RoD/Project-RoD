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


# Given OpenAI doesn't answer
# When the user sends a message
# Then no correction is made from the error message
@pytest.mark.xfail(
    raises=AssertionError,
    reason="Known bug, see https://github.com/Project-RoD/Project-RoD/issues/19",
)
def test_no_correction_is_made_from_the_error_message(app, rod, checker):
    rod.is_down = True
    checker.answer = MISTAKE

    error_message = app.chat("Jeg gå til butikken")["content"]

    assert error_message not in str(checker.requests)
