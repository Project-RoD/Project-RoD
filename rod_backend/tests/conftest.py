"""
Shared setup for all tests. Every test gets a fake AI and its own empty
database, so tests cost nothing and never touch rod.db.
"""
import array
import base64
import json
import math
import os
import wave
from datetime import datetime
from types import SimpleNamespace

import ffmpeg
import pytest

# Set before the app is imported, so it never uses the real keys from .env
os.environ["OPENAI_API_KEY"] = "fake-key-for-tests"
os.environ["ELEVENLABS_API_KEY"] = "fake-key-for-tests"

from fastapi.testclient import TestClient

import main
import src.services.db_service as db
import src.services.grammar_check_service as grammar_check_service
import src.services.stt_service as stt_service
import src.services.textgen_service as textgen_service
import src.services.title_service as title_service
import src.services.tts_service as tts_service


class FakeAI:
    """Stands in for OpenAI: gives a fixed answer and remembers what it was sent."""

    def __init__(self, answer: str):
        self.answer = answer
        self.is_down = False
        self.requests = []
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

    async def _create(self, model, messages, **options):
        self.requests.append(messages)
        if self.is_down:
            raise ConnectionError("The fake AI is down")
        message = SimpleNamespace(content=self._content(options))
        return SimpleNamespace(choices=[SimpleNamespace(message=message)])

    def _content(self, options):
        return self.answer


class FakeRoD(FakeAI):
    """Sends a translation along with the answer at A1, like the real one."""

    translation = "Hi! How are you?"
    broken_answer = None # Sent exactly as it is, instead of the answer

    def _content(self, options):
        if self.broken_answer is not None:
            return self.broken_answer
        if "response_format" not in options:
            return self.answer
        return json.dumps({"reply": self.answer, "translation": self.translation})


class FakeNamer(FakeAI):
    """Can let something happen while it thinks of a title."""

    def meanwhile(self):
        pass

    def _content(self, options):
        self.meanwhile()
        return self.answer


class FakeSpeechToText:
    """Stands in for OpenAI's speech to text, and for FFmpeg, which GitHub doesn't have."""

    def __init__(self):
        self.text = "Hei, jeg heter Kari"
        self.is_down = False
        self.can_convert = True
        self.sounds = [(1, 0.1)] # What is in the recording, as (seconds, volume from 0 to 1)
        self.paid_calls = 0
        self.files = []
        self.audio = SimpleNamespace(transcriptions=SimpleNamespace(create=self._create))

    def convert(self, recording, wav):
        self.files += [recording, wav]
        if not self.can_convert:
            raise ffmpeg.Error("ffmpeg", b"", b"Invalid data")
        samples = array.array("h")
        for seconds, volume in self.sounds:
            samples.extend(int(volume * 32767 * math.sin(i / 5)) for i in range(int(seconds * 16000)))
        with wave.open(str(wav), "wb") as file:
            file.setparams((1, 2, 16000, 0, "NONE", None))
            file.writeframes(samples.tobytes())

    async def _create(self, model, file, **options):
        self.paid_calls += 1
        if self.is_down:
            raise ConnectionError("The fake AI is down")
        return SimpleNamespace(text=self.text)


class FakeVoice:
    """Stands in for ElevenLabs. Every letter and space takes 0.1 seconds to say."""

    def __init__(self):
        self.sound = b"some sound"
        self.is_down = False
        self.gives_times = True
        self.texts = []
        self.text_to_speech = SimpleNamespace(convert_with_timestamps=self._convert)

    async def _convert(self, voice_id, text, **options):
        self.texts.append(text)
        if self.is_down:
            raise ConnectionError("The fake voice is down")
        alignment = SimpleNamespace(
            characters=list(text),
            character_start_times_seconds=[round(i * 0.1, 1) for i in range(len(text))],
            character_end_times_seconds=[round((i + 1) * 0.1, 1) for i in range(len(text))],
        )
        return SimpleNamespace(
            audio_base_64=base64.b64encode(self.sound).decode(),
            alignment=alignment if self.gives_times else None,
        )


class App:
    """Does what the phone app does: sends the same requests to the backend."""

    def __init__(self, client: TestClient):
        self.client = client

    def _ok(self, response):
        assert response.status_code == 200, response.text
        return response.json()

    def send(self, message, conversation_id=None, new_chat=False, article=None, user="kari", talking=False):
        """Returns the whole response, because it may be an error."""
        return self.client.post("/chat", json={
            "user_id": user,
            "message": message,
            "conversation_id": conversation_id,
            "force_new": new_chat,
            "context_data": article,
            "talking": talking,
        })

    def chat(self, message, **options):
        return self._ok(self.send(message, **options))

    def talk(self, message, **options):
        return self._ok(self.send(message, talking=True, **options))

    def read_aloud(self, text):
        return self.client.post("/synthesize", json={"text": text})

    def messages(self, conversation_id, user="kari"):
        return self._ok(self.client.get(f"/chat/{conversation_id}", params={"user_id": user}))["messages"]

    def corrections(self, conversation_id, user="kari"):
        return self._ok(self.client.get(f"/feedback/{conversation_id}", params={"user_id": user}))["feedback"]

    def all_corrections(self, user="kari"):
        return self._ok(self.client.get("/feedback", params={"user_id": user}))["feedback"]

    def rename(self, conversation_id, title, user="kari"):
        self._ok(self.client.patch(f"/conversations/{conversation_id}", json={"user_id": user, "title": title}))

    def history(self, user="kari"):
        return self._ok(self.client.get(f"/history/{user}"))["conversations"]

    def choose_level(self, level, user="kari"):
        self._ok(self.client.post("/user/level", json={"user_id": user, "level": level}))

    def win_word_game(self, user="kari"):
        self._ok(self.client.post("/user/activity", json={"user_id": user, "level": "game"}))

    def streak(self, user="kari"):
        return self._ok(self.client.get(f"/user/streak/{user}"))["streak"]


@pytest.fixture(autouse=True)
def rod(monkeypatch):
    """The AI that writes RoD's replies."""
    fake = FakeRoD("Hei! Hvordan går det?")
    monkeypatch.setattr(textgen_service, "client", fake)
    return fake


@pytest.fixture(autouse=True)
def checker(monkeypatch):
    """The AI that checks grammar. Finds no mistakes unless a test says so."""
    fake = FakeAI(json.dumps({"has_error": False, "correction": "", "explanation": ""}))
    monkeypatch.setattr(grammar_check_service, "client", fake)
    return fake


@pytest.fixture(autouse=True)
def namer(monkeypatch):
    """The AI that gives chats a title."""
    fake = FakeNamer("Vi blir kjent")
    monkeypatch.setattr(title_service, "client", fake)
    return fake


@pytest.fixture(autouse=True)
def speech(monkeypatch):
    """The AI that turns voice messages into text."""
    fake = FakeSpeechToText()
    monkeypatch.setattr(stt_service, "client", fake)
    monkeypatch.setattr(stt_service, "_convert_to_wav", fake.convert)
    return fake


@pytest.fixture(autouse=True)
def voice(monkeypatch, tmp_path):
    """The AI that reads RoD's replies aloud."""
    fake = FakeVoice()
    monkeypatch.setattr(tts_service, "client", fake)
    monkeypatch.setattr(tts_service, "AUDIO_OUTPUT_DIR", tmp_path)
    return fake


@pytest.fixture
def app(monkeypatch, tmp_path):
    """The backend, running on an empty temporary database."""
    monkeypatch.setattr(db, "DB_FILE", tmp_path / "test.db")
    with TestClient(main.app) as client:
        yield App(client)


@pytest.fixture
def set_date(monkeypatch):
    """Lets a test pretend that today is another date."""
    def set_to(date: str):
        class PretendDatetime(datetime):
            @classmethod
            def now(cls, tz=None):
                return cls.fromisoformat(f"{date}T12:00:00")

        monkeypatch.setattr(db, "datetime", PretendDatetime)

    return set_to
