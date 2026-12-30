import tempfile
from pathlib import Path

import pytest


def send_recording(app, name="recording.m4a"):
    return app.client.post("/transcribe", files={"audio_file": (name, b"some audio")})


# Given a clear recording
# When it is sent
# Then the app gets the words back, and no files are left behind
def test_a_recording_becomes_text(app, speech):
    speech.text = "Hei, jeg heter Kari"

    response = send_recording(app)

    assert response.status_code == 200
    assert response.json() == {"text": "Hei, jeg heter Kari"}
    assert speech.files and not any(file.exists() for file in speech.files)


# Given a recording with a file name that points to another folder
# When it is sent
# Then the server uses its own file name, inside the folder for temporary files
@pytest.mark.parametrize("name", ["x/../../evil.m4a", "x\\..\\..\\evil.m4a", "C:\\evil.m4a", "/evil.m4a"])
def test_a_crafted_file_name_is_not_used(app, speech, name):
    response = send_recording(app, name)

    assert response.status_code == 200
    assert speech.files
    for file in speech.files:
        assert "evil" not in file.name
        assert Path(tempfile.gettempdir()).resolve() in file.resolve().parents


# Given a recording that can't be converted
# When it is sent
# Then the app gets an error, not a text to send to RoD, and no files are left behind
def test_an_unusable_recording_gives_an_error(app, speech):
    speech.can_convert = False

    response = send_recording(app)

    assert response.status_code == 422
    assert "text" not in response.json()
    assert speech.files and not any(file.exists() for file in speech.files)


# Given a file that isn't audio
# When it is sent
# Then the app gets an error, and the file is never saved
def test_other_files_are_refused(app, speech):
    response = send_recording(app, "virus.exe")

    assert response.status_code == 422
    assert speech.files == []


# Given a recording with sound, but no words
# When it is sent
# Then the app gets an error instead of an empty message
def test_no_words_gives_an_error(app, speech):
    speech.text = "  "

    assert send_recording(app).status_code == 422


# Given OpenAI doesn't answer
# When a recording is sent
# Then the app gets an error, not a text to send to RoD
def test_speech_to_text_failure_gives_an_error(app, speech):
    speech.is_down = True

    response = send_recording(app)

    assert response.status_code == 502
    assert "text" not in response.json()


# Given a recording where nobody speaks
# When it is sent
# Then the app gets an error, and we don't pay for turning it into text
@pytest.mark.parametrize("sounds", [
    pytest.param([], id="empty"),
    pytest.param([(3, 0)], id="complete silence"),
    pytest.param([(3, 0.001)], id="quiet room"),
    pytest.param([(1, 0.001), (0.05, 0.5), (1, 0.001)], id="a click"),
])
def test_silence_is_never_sent(app, speech, sounds):
    speech.sounds = sounds
    speech.text = "Undertekster av Ai-Media"

    assert send_recording(app).status_code == 422
    assert speech.paid_calls == 0


# Given someone who speaks quietly, or only says "ja"
# When the recording is sent
# Then it still becomes text
@pytest.mark.parametrize("sounds", [
    pytest.param([(1, 0.001), (1, 0.01), (1, 0.001)], id="quiet"),
    pytest.param([(1, 0), (0.25, 0.1), (1, 0)], id="one short word"),
])
def test_quiet_and_short_speech_works(app, speech, sounds):
    speech.sounds = sounds

    assert send_recording(app).status_code == 200


# Given a noisy room where nobody speaks, so Whisper makes up a subtitle credit
# When the recording is sent
# Then the app gets an error instead of the credit
@pytest.mark.parametrize("credit", [
    "Undertekster av Ai-Media",
    "Teksting av Nicolai Winther.",
    "Norsk teksting av Nicolai Winther",
    "Undertekster av Amara.org-gemenskapen",
])
def test_a_made_up_credit_is_not_a_message(app, speech, credit):
    speech.text = credit

    assert send_recording(app).status_code == 422


# Given Whisper adds a credit after a real sentence
# When the recording is sent
# Then only the sentence is kept
def test_a_credit_after_a_sentence_is_removed(app, speech):
    speech.text = "Jeg var på kino i går. Undertekster av Ai-Media"

    assert send_recording(app).json() == {"text": "Jeg var på kino i går."}


# Given someone who really talks about subtitles
# When the recording is sent
# Then their sentence is not changed
@pytest.mark.parametrize("sentence", [
    "Jeg ser på film med undertekster.",
    "Undertekster av god kvalitet er viktig.",
    "Undertekster av Ai-Media er ofte feil.",
])
def test_you_can_talk_about_subtitles(app, speech, sentence):
    speech.text = sentence

    assert send_recording(app).json() == {"text": sentence}
