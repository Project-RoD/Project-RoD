# RoD (Rettskriving og Dialog AI Project 2025)

This repository contains **RoD**, a Human-Centered AI platform designed to bridge the gap between passive media consumption and active conversation practice for Norwegian learners.

The project features a Client-Server architecture (React Native + Python FastAPI) and introduces novel architectural patterns like **"Oracle Prompting"** for context-aware grammar correction and a **Cache-Aside Media Hub** for real-time news integration.

**➡️ Current Status: Beta v0.7 (Feature Complete)**

---

<div align="center">

<h3>RoD in Action</h3>
Disclaimer: Some of the Gifs take a while to load

| **1. Opening Screen & Navigation** | **2. Adaptive Chat & Feedback** |
|:---:|:---:|
| <img src="https://i.ibb.co/DFHhkdH/general-demo.gif" width="250"> | <img src="https://i.ibb.co/d02th7yy/chat-demo.gif" width="250">  |
| **3. The Media Hub** | **4. Gamification (Wordle)** |
| <img src="https://i.ibb.co/WW98GvQ2/media-demo.gif" width="250">  | <img src="https://i.ibb.co/gFbRV0X5/games-demo.gif" width="250">  |

</div>

---

## Key Features & Modules

RoD is built as an integrated ecosystem, not just a chatbot. Key modules include:

* **Adaptive Chatbot (A1-C1):** The AI persona changes dynamically based on the user's proficiency. For A1 users, it acts as a translator/guide; for B1+, it acts as a native immersion partner.
* **Asynchronous Feedback ("Shadow Tutor"):** A non-intrusive feedback system that runs in the background. It uses our custom **"Oracle Logic"** to reverse-engineer user intent from the AI's response, providing highly accurate corrections without interrupting conversation flow.
* **Real-Time Media Hub:** Fetches live news from NRK via RSS. The backend classifies article difficulty (A2-C1) using GPT-6 Luna and caches results in SQLite for 0ms load times.
* **Context Injection:** Clicking "Discuss" on an article injects a system-level context note into the Chatbot, grounding the conversation in the specific news topic.
* **Gamification:** A Norwegian implementation of Wordle ("Ordle") with local dictionary validation, connected to a daily streak counter via event emitters.
* **Frictionless Identity:** Uses persistent device UUIDs (`SecureStore`) to maintain user history and levels without requiring a login screen. (Only for prototype build)

---

## How it Works & Tech Stack

The application uses a separated Client-Server architecture to handle heavy logic on the backend and UI responsiveness on the frontend.

### 1. The "Oracle" Logic (Grammar)
Standard grammar checkers fail on short, ambiguous sentences (e.g., "Hvorfor går med du?"). RoD sends the *Chatbot's Answer* back to the Feedback Agent as context. The Agent uses the answer to deduce what the user *meant* to ask, solving the ambiguity problem.

### 2. Cache-Aside Architecture (Media)
To prevent API latency, the Media Hub never fetches live data on the read path. It serves cached articles from the SQLite database instantly. A background worker silently refreshes the RSS feed and classifies new articles with AI, updating the cache asynchronously.

### 3. Tech Stack
* **Frontend:** `React Native (Expo)`, `TypeScript`, `Expo Router`
* **Backend:** `Python`, `FastAPI`, `Uvicorn`
* **Database:** `SQLite` (Relational persistence for Users, History, Media)
* **AI APIs:** `OpenAI` (GPT-6.2 Sol, GPT-6 Luna, Whisper), `ElevenLabs` (TTS)
* **Tools:** `BeautifulSoup4` (Scraping), `FFMPEG` (Audio conversion)

---

## How to Run

RoD has two parts: a backend that runs on your computer, and an app that runs on your phone. You need one terminal for each. The commands are for Windows PowerShell.

### What you need

* **Python 3.14** and **Node.js 24**. These are the versions we test with.
* **FFmpeg**, for voice messages. Install it with `winget install ffmpeg` and open a new terminal.
* An **OpenAI** API key with credits, and an **ElevenLabs** API key (the free plan works).
* An Android phone with **Expo Go**, on the same Wi-Fi as your computer.

### What costs money

| When you | RoD uses |
|---|---|
| Send a message | OpenAI twice: for the reply and the grammar check |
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

### If something doesn't work

* **The app opens, but nothing loads:** open `http://<your IPv4 address>:8000/docs` in the browser on your phone. If that doesn't open either, check that both are on the same Wi-Fi, and that the Windows firewall allows Python.
* **Expo Go says the project is incompatible:** the project uses Expo SDK 58. Get the matching Expo Go from [expo.dev/go](https://expo.dev/go).
* **You changed `RodApp/.env`:** restart the app with `npx expo start -c`.

### Running the Tests

From `rod_backend/`:
```powershell
.venv\Scripts\python -m pip install -r ..\requirements-dev.txt
.venv\Scripts\python -m pytest
```
The tests use a fake AI and a temporary database, so they are free, need no API keys and never touch your own data. "1 xfailed" is a known bug that has its own issue.

---

## Contributors

This project was developed as a final exam delivery for **KIUA1008 (Human-Centred Design Principles for AI Systems)** at INN University.

* [Engebret Smidesang](https://www.linkedin.com/in/engebret-haugum-smidesang-8b2006370/)
* [Fredrik Rogneslien](https://www.linkedin.com/in/fredrik-rogneslien-976067180/)
* [Pedro Torrão](https://www.linkedin.com/in/pedro-torrao/)
