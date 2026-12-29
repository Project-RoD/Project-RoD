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


# Given a recording without any words
# When it is sent
# Then the app gets an error instead of an empty message
def test_silence_gives_an_error(app, speech):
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
