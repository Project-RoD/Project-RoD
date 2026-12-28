# RoD

An app for practising Norwegian by chatting with an AI, with grammar feedback.
React Native/Expo app in `RodApp/`, Python/FastAPI + SQLite backend in `rod_backend/`.

## Working rules
- If `docs/PLAN.md` exists, read it at the start of every session. It is a private local file: never commit it.
- Tick off a task in the plan when its pull request is merged. Ask before changing goals, order or dates.
- One issue, one branch, one small pull request.
- Never commit straight to `main`.
- Ask before pushing, merging or adding a new library.
- Show the owner that a change works before calling it done.
- Never print or commit the contents of `.env` files. This repo is public.
- Ask before anything that makes paid API calls (see "What costs money").

## Run (Windows PowerShell, two terminals)
Backend, from `rod_backend/` (it must start there, because audio paths depend on it):
```
python -m venv .venv
.venv\Scripts\python -m pip install -r ..\requirements.txt
.venv\Scripts\python -m uvicorn main:app --reload --host 0.0.0.0
```
- Needs `rod_backend/.env` with `OPENAI_API_KEY` and `ELEVENLABS_API_KEY`. It crashes at startup without the OpenAI key.
- Needs FFmpeg on PATH for voice messages.
- If output goes to a file or pipe, set `$env:PYTHONUTF8=1` first, or the emoji in `print` calls crash.

App, from `RodApp/`:
```
npm install
npx expo start -c
```
- Needs `RodApp/.env` (copy `.env.example`) with this computer's local IPv4 address. Restart with `-c` after changing it.

## Check
From `RodApp/`:
- `npx tsc --noEmit` checks types. Should print nothing.
- `npm run lint` has 2 known errors in `chat.tsx`. Don't add more.
- `npx expo export --platform android --output-dir dist` checks that the app builds.

There are no automated tests yet. To check the backend, start it and open http://localhost:8000/docs.

## What costs money
- `POST /chat`: two OpenAI calls (reply and grammar check).
- `GET /media/news`: one OpenAI call per new article, up to 20. Opening the app's home screen triggers it.
- `POST /transcribe` (OpenAI) and `POST /synthesize` (ElevenLabs).

For free testing, use fake keys and point `OPENAI_BASE_URL` at a local fake server.

## Where things are
- `rod_backend/main.py`: all endpoints
- `rod_backend/src/services/`: one file per job. `textgen` = replies, `grammar_check` = feedback,
  `stt`/`tts` = speech in/out, `media` = NRK news, `db` = all SQL
- `rod_backend/rod.db`: local database, created on first start, not in git
- `RodApp/app/`: screens, where file name = route. `(tabs)/chat.tsx` is the main one
- `RodApp/constants/config.ts`: endpoint URLs, built from the address in `RodApp/.env`
- `RodApp/utils/user_manager.ts`: creates and stores the device's user ID
