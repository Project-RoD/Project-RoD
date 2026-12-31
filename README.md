# RoD

RoD (*Rettskriving og Dialog*, "spelling and dialogue") is an app for practising Norwegian by chatting with an AI. It never interrupts you to correct a mistake. A second AI checks your messages in the background, and you look at the corrections when you want to.

RoD is for adults who recently moved to Norway. The goal is to help them get from everyday chatting to B1, the level where you manage most everyday situations.

**Status:** in development. There is no public version yet, so you run RoD on your own computer and phone.

---

## What You Can Do Today

* **Chat with RoD** by typing or by voice. If you speak, RoD answers out loud.
* **Choose your level.** At A1, RoD writes simple Norwegian with an English translation. At A2, it writes simple Norwegian only. From B1, it talks like a Norwegian friend, slang included.
* **See your corrections.** Tap the lightbulb to see what you wrote, a better version and a short explanation in English.
* **Read the news.** RoD shows the latest articles from NRK, with an estimated reading level. Tap "Diskuter" to talk about one with RoD.
* **Play Ordle,** a Norwegian word game: guess a five-letter word in six tries.
* **Keep a streak** by chatting or winning a word game every day.
* **Go back to earlier chats** from the menu.

### What's missing

* Only Android has been tested, not iPhone.
* The level test, video, music and books are only placeholders.
* The reading levels on news articles are rough. RoD judges them from the title and summary, not the whole article.
* The very first time you open the app, there is no news. RoD fetches it in the background, so open the app again after a minute.
* You can't delete a chat in the app yet.

Known bugs are listed in the [issues](https://github.com/Project-RoD/Project-RoD/issues).

---

## How the Corrections Work

Short sentences from learners are often unclear. Take "Hvorfor går med du?". Did they mean *why are you coming along* or *who are you going with*? A grammar checker that only sees that sentence has to guess.

RoD's checker also sees the conversation, including RoD's answer. If RoD answered "Jeg gikk dit med broren min" (I went there with my brother), the learner probably asked *who*. We call this **the Oracle**: the answer shows what the question meant.

```mermaid
flowchart LR
    You([You]) -->|message| Chat[Chat AI]
    Chat -->|reply, right away| You
    You -->|message| Check[Grammar AI]
    Chat -->|reply, as a clue| Check
    Check -->|corrections, when you ask| You
```

The check runs after the reply is sent, so you don't wait for it. The weak spot is that if RoD misunderstands you, the correction can be wrong too. We haven't measured yet how much the Oracle helps. That test is planned.

---

## Where RoD Is Going

Most of this isn't in the app yet. It's what we're building towards.

**Practise real life.** Quests are everyday situations, such as buying something on Finn or chatting with a neighbour. RoD plays the other person, and something unexpected always happens. If you do it for real afterwards, tell RoD in Norwegian how it went.

**Choose your own path to B1.** Quests form a star map with four tracks: speaking, writing, reading and listening. B1 is the North Star. You choose where to go next.

**Prove your level.** When you feel ready, you take a check: a new situation, with no help. Speaking comes first. It's RoD's own assessment, not an official test result.

**Get help that fits you.** RoD will remember the mistakes you often make and what you tell it about your life, and use that to choose topics and quests. You can see, correct and delete what it remembers.

**A calm new design.** The dark theme is inspired by mørketida, the dark Norwegian winter. When you speak, the buttons fade away and only the words are left. A light theme inspired by midnattssol, the midnight sun, comes later.

| Milestone | What it adds |
|---|---|
| v0.8 Solid base | Easy setup, automatic tests, one user ID per device |
| v0.9 Everything works | Known bugs fixed, unfinished parts hidden |
| v0.10 Polished | The new design, and a sign when you have a new correction |
| v0.11 B1 speaking | The first five quests and the B1 speaking check |
| v0.12 Safe for users | Secure accounts, cost limits, and control over your own data |
| v1.0 Online | The first version for real users |
| After v1.0 | Writing, reading and listening tracks, and RoD's memory |

Follow the progress under [milestones](https://github.com/Project-RoD/Project-RoD/milestones). Plans can change.

---

## How It's Built

The app on your phone talks to a backend on your computer. The backend stores the data and calls the AI services.

| Part | Built with |
|---|---|
| App (`RodApp/`) | React Native, Expo, TypeScript |
| Backend (`rod_backend/`) | Python, FastAPI, SQLite |
| Chat replies | OpenAI GPT-6.2 Sol |
| Corrections and news levels | OpenAI GPT-6 Luna |
| Speech to text | OpenAI Whisper |
| RoD's voice | ElevenLabs |
| News | NRK's RSS feed |

### Where your data goes

* Your chats are stored in `rod_backend/rod.db` on the computer that runs the backend. They are not encrypted.
* Your messages and voice recordings are sent to OpenAI. When you use voice, RoD's reply is sent to ElevenLabs.
* There is no login. The app creates a random user ID and keeps it on your device.

**Don't put the backend on the internet yet.** Without a login, other people could read your chats and spend your AI credits. Secure accounts come in v0.12.

---

## How to Run

RoD has two parts: a backend that runs on your computer, and an app that runs on your phone. You need one terminal for each. The commands are for Windows PowerShell.

### What you need

* **Python 3.14** and **Node.js 24**. These are the versions we test with.
* **FFmpeg**, for voice messages. Install it with `winget install ffmpeg` and open a new terminal.
* An **OpenAI** API key with credits.
* An **ElevenLabs** API key, for RoD's voice. The free plan is enough, but you need to [create your own voice](#4-give-rod-a-voice).
* An Android phone with **Expo Go**, on the same Wi-Fi as your computer.

### What costs money

| When you | RoD uses |
|---|---|
| Send a message | OpenAI twice: for the reply and the grammar check. Once more per chat, to give it a title |
| Send a voice message | Also OpenAI to understand it, and ElevenLabs credits for the spoken reply |
| Open the home screen or the Media Hub | OpenAI once for each new article, up to 20 at a time |

Set a spending limit in your OpenAI account before you start.

### 1. Get the code

```powershell
git clone https://github.com/Project-RoD/Project-RoD.git
cd Project-RoD
```

### 2. Start the backend

```powershell
cd rod_backend
python -m venv .venv
.venv\Scripts\python -m pip install -r ..\requirements.txt
copy .env.example .env
```

Open `rod_backend/.env` and fill in your two keys. Git ignores this file, so your keys stay on your computer. Then start the backend:

```powershell
.venv\Scripts\python -m uvicorn main:app --host 0.0.0.0
```

It works when http://localhost:8000/docs opens in your browser. If Windows asks, allow Python on private networks, or your phone can't reach it.

### 3. Start the app

Open a second terminal in the `Project-RoD` folder:

```powershell
cd RodApp
npm install
copy .env.example .env
ipconfig
```

Find your **IPv4 Address** in the `ipconfig` output, and put it in `RodApp/.env`:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.50:8000
```

Then start the app, and scan the QR code with Expo Go:

```powershell
npx expo start -c
```

### 4. Give RoD a voice

RoD's voices belong to our ElevenLabs account, so RoD may be silent with your key. You still get its replies as text. To hear them, create a voice of your own:

1. In [ElevenLabs](https://elevenlabs.io/app), go to **Voices** > **My Voices** > **Add a new voice** > **Voice Design**.
2. Describe the voice, for example "A friendly Norwegian in their thirties from Oslo, warm, relaxed and clear". Pick the version you like best and save it.
3. Find it in **My Voices**, open the three-dot menu and choose **Copy voice ID**.
4. In `rod_backend/src/services/tts_service.py`, replace the `"male"` ID with yours:

   ```python
   VOICES = {
       "male": "your-voice-id",
   ```

5. Stop the backend with Ctrl+C and start it again. Then send RoD a voice message. It only speaks when you do.

Voices from ElevenLabs' Voice Library don't work here on the free plan, so create one instead of picking one there.

### If something doesn't work

* **The app opens, but nothing loads:** open `http://<your IPv4 address>:8000/docs` in the browser on your phone. If that doesn't open either, check that both are on the same Wi-Fi, and that the Windows firewall allows Python.
* **Expo Go says the project is incompatible:** the project uses Expo SDK 58. Get the matching Expo Go from [expo.dev/go](https://expo.dev/go).
* **RoD answers your voice messages in text, but not out loud:** [give RoD a voice](#4-give-rod-a-voice). If you already did, check in ElevenLabs that your API key is allowed to use Text to Speech.
* **You changed `RodApp/.env`:** restart the app with `npx expo start -c`.

### Running the Tests

From `rod_backend/`:
```powershell
.venv\Scripts\python -m pip install -r ..\requirements-dev.txt
.venv\Scripts\python -m pytest
```
The tests use a fake AI and a temporary database, so they are free, need no API keys and never touch your own data. "1 xfailed" is a known bug that has its own issue.

The app has its own tests. From `RodApp/`:
```bash
npm test
```

---

## Contributors

RoD started in 2025 as an exam project for **KIUA1008 (Human-Centred Design Principles for AI Systems)** at INN University. Development started again in December 2026.

* [Engebret Smidesang](https://www.linkedin.com/in/engebret-haugum-smidesang-8b2006370/)
* [Fredrik Rogneslien](https://www.linkedin.com/in/fredrik-rogneslien-976067180/)
* [Pedro Torrão](https://www.linkedin.com/in/pedro-torrao/)
