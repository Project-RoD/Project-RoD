import pytest

from src.services.textgen_service import get_system_prompt


# Given a user on any level
# When they talk to RoD
# Then RoD is told to answer in one or two short sentences, and to stop at about 40 words
#      when they ask for an explanation or a story. Then RoD talks like a friend, and ends with
#      a question or an offer to go on. When they write, nothing changes
@pytest.mark.parametrize("level", ["A1", "A2", "B1"])
def test_rod_is_short_only_when_you_talk(app, rod, level):
    app.choose_level(level)

    app.talk("Hei")
    app.chat("Hei")

    when_talking, when_writing = [request[0]["content"] for request in rod.requests]
    rules = ["én eller to korte setninger", "forklaring eller en historie", "omtrent 40 ord",
             "slik en venn ville sagt det", "et lite eksempel", "med et kort spørsmål", "Vil du høre mer?"]
    for rule in rules:
        assert rule in when_talking
        assert rule not in when_writing


# Given a user on A1 or A2
# When they talk to RoD
# Then RoD is told to use very simple words, also in the longer answers. Higher levels don't get this rule
@pytest.mark.parametrize("level, simple", [("A1", True), ("A2", True), ("B1", False)])
def test_lower_levels_get_simple_words(level, simple):
    assert ("veldig enkle og vanlige ord" in get_system_prompt(level, talking=True)) == simple


# Given a conversation where the user has both written and talked
# When they talk again
# Then RoD sees all of it
def test_talking_and_writing_are_one_conversation(app, rod):
    app.choose_level("B1")
    conversation = app.chat("Jeg heter Kari")["conversation_id"]

    reply = app.talk("Hva heter jeg?", conversation_id=conversation)

    assert reply["conversation_id"] == conversation
    assert "Jeg heter Kari" in str(rod.requests[-1])


# Given a reply from RoD
# When it is read aloud
# Then the app gets the sound, and when each word starts and ends
def test_the_app_knows_when_each_word_is_spoken(app, voice, tmp_path):
    result = app.read_aloud("Så fint!  Hva\nnå?").json()

    assert result["words"] == [
        {"text": "Så", "start": 0.0, "end": 0.2},
        {"text": "fint!", "start": 0.3, "end": 0.8},
        {"text": "Hva", "start": 1.0, "end": 1.3},
        {"text": "nå?", "start": 1.4, "end": 1.7},
    ]
    sound = tmp_path / result["url"].split("/")[-1]
    assert sound.read_bytes() == voice.sound


# Given the voice comes without times
# When a reply is read aloud
# Then it can still be played
def test_a_voice_without_times_still_works(app, voice):
    voice.gives_times = False

    response = app.read_aloud("Hei!")

    assert response.status_code == 200
    assert response.json()["words"] == []


# Given the voice is down, or sends an empty sound, or the sound can't be saved
# When a reply is read aloud
# Then the app gets an error, not an address with nothing to play
@pytest.mark.parametrize("problem", ["down", "empty", "disk"])
def test_a_failed_voice_is_an_error(app, voice, monkeypatch, tmp_path, problem):
    voice.is_down = problem == "down"
    if problem == "empty":
        voice.sound = b""
    if problem == "disk":
        monkeypatch.setattr("src.services.tts_service.AUDIO_OUTPUT_DIR", tmp_path / "missing")

    response = app.read_aloud("Hei!")

    assert response.status_code == 500
    assert "url" not in response.json()
