import array
import asyncio
import math
import os
import re
import tempfile
import wave

import ffmpeg
from pathlib import Path
from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()
API_KEY = os.getenv("OPENAI_API_KEY")
client = AsyncOpenAI(api_key=API_KEY)

AUDIO_TYPES = (".m4a", ".mp3", ".wav", ".aac", ".ogg")

# A recording needs this much sound to count as speech. 0 dB is the loudest possible.
# Normal speech is around -15 to -35 dB, and a quiet room is below -55 dB.
SPEECH_LOUDNESS = -50
SPEECH_SECONDS = 0.2 # Longer than the click of a button

# Whisper learned from subtitles. When it hears nothing, it can make up one of these credits.
MADE_UP_CREDIT = re.compile(
    r"\s*\b(norsk )?(undertekster|undertekst|teksting|tekstet) av (ai-media|nicolai winther|amara\.org.*)\W*$",
    re.IGNORECASE,
)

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

def _has_speech(wav: Path) -> bool:
    """Blocking, so this must run in a separate thread."""
    with wave.open(str(wav)) as file:
        samples = array.array("h", file.readframes(file.getnframes()))
        piece = file.getframerate() // 20 # 0.05 seconds

    loud_pieces = 0
    for start in range(0, len(samples), piece):
        part = samples[start:start + piece]
        volume = math.sqrt(sum(sample * sample for sample in part) / len(part)) / 32768
        if volume > 0 and 20 * math.log10(volume) > SPEECH_LOUDNESS:
            loud_pieces += 1

    seconds = loud_pieces / 20
    print(f"🎤 {seconds:.1f} seconds of sound in the recording")
    return seconds >= SPEECH_SECONDS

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

        # Checked here, so we don't pay for silence
        if not await asyncio.to_thread(_has_speech, wav):
            raise UnusableRecording("The recording is silent")

        with open(wav, "rb") as audio_file:
            transcript = await client.audio.transcriptions.create(
                model="whisper-1",
                file=audio_file,
                language="no"
            )

    text = MADE_UP_CREDIT.sub("", transcript.text).strip()
    if not text:
        raise UnusableRecording("No words in the recording")
    return text
