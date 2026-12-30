import os
import asyncio
import ffmpeg
import tempfile
from pathlib import Path
from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()
API_KEY = os.getenv("OPENAI_API_KEY")
client = AsyncOpenAI(api_key=API_KEY)

AUDIO_TYPES = (".m4a", ".mp3", ".wav", ".aac", ".ogg")

class UnusableRecording(Exception):
    """The recording can't be turned into text, so trying the same one again won't help."""

def _convert_to_wav(recording: Path, wav: Path):
    """Blocking, so this must run in a separate thread."""
    (
        ffmpeg
        .input(str(recording))
        .output(str(wav), ar=16000, ac=1, format='wav')
        .overwrite_output()
        .run(quiet=True)
    )

async def speech_to_text(audio: bytes, filename: str) -> str:
    """
    Turns a recording into text using Whisper.
    Raises UnusableRecording if there is nothing to understand in it.
    """
    # The name comes from outside, so only its ending is used, and only if we know it
    audio_type = Path(filename).suffix.lower()
    if audio_type not in AUDIO_TYPES:
        raise UnusableRecording("Unsupported audio format")

    # The folder and everything in it is deleted afterwards, also when something fails
    with tempfile.TemporaryDirectory() as folder:
        recording = Path(folder) / f"recording{audio_type}"
        wav = Path(folder) / "converted.wav"
        await asyncio.to_thread(recording.write_bytes, audio)

        try:
            await asyncio.to_thread(_convert_to_wav, recording, wav)
        except ffmpeg.Error as e:
            raise UnusableRecording("FFmpeg could not read the recording") from e

        with open(wav, "rb") as audio_file:
            transcript = await client.audio.transcriptions.create(
                model="whisper-1",
                file=audio_file,
                language="no"
            )

    text = transcript.text.strip()
    if not text:
        raise UnusableRecording("No words in the recording")
    return text
