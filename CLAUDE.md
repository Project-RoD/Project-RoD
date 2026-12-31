# RoD

An app for practising Norwegian by chatting with an AI, with grammar feedback.
React Native/Expo app in `RodApp/`, Python/FastAPI + SQLite backend in `rod_backend/`.

## Working rules
- If `docs/PLAN.md` exists, read it at the start of every session. It is a private local file: never commit it.
- Tick off a task in the plan when its pull request is merged. Ask before changing goals, order or dates.
- One issue, one branch, one small pull request. Delete the branch, on GitHub and locally, once it is merged.
- Give every new issue and pull request a label, a milestone and Frogekko as assignee.
- New features and bug fixes come with a test that fails without the change. Screens have no tests, so check those by hand and say what was checked.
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
GitHub runs these on every pull request (`.github/workflows/checks.yml`). Run them locally first.

From `RodApp/`:
- `npx tsc --noEmit` checks types. Should print nothing.
- `npm run lint` should show no errors. The warnings are known: don't add more.
- `npm test` runs the app's tests.
- `npx expo export --platform android --output-dir dist` checks that the app builds.

From `rod_backend/`:
- `.venv\Scripts\python -m pip install -r ..\requirements-dev.txt` installs the test tool (once).
- `.venv\Scripts\python -m pytest` runs the backend tests. Free: fake AI, temporary database.

Tests are in `rod_backend/tests/` and `RodApp/tests/`, with Given / When / Then in plain English above each one.
A known bug gets an issue and a test marked `xfail` that links to it. Fixing the bug makes that test fail until the mark is removed.
The tests don't cover the app's screens, voice, news or the real AI services. Check those by hand.

## What costs money
- `POST /chat`: two OpenAI calls (reply and grammar check), and one small one for the title of a new chat.
- `GET /media/news`: one OpenAI call per new article, up to 20. Opening the app's home screen triggers it.
- `POST /transcribe` (OpenAI) and `POST /synthesize` (ElevenLabs).

For free testing, use fake keys and point `OPENAI_BASE_URL` at a local fake server.

## Where things are
- `rod_backend/main.py`: all endpoints
- `rod_backend/src/services/`: one file per job. `textgen` = replies, `grammar_check` = feedback, `title` = names of chats,
  `stt`/`tts` = speech in/out, `media` = NRK news, `db` = all SQL
- `rod_backend/rod.db`: local database, created on first start, not in git
- `RodApp/app/`: screens, where file name = route. `talk.tsx` is where you talk, `chat.tsx` where you write
- `RodApp/constants/config.ts`: endpoint URLs, built from the address in `RodApp/.env`
- `RodApp/utils/user_manager.ts`: creates and stores the device's user ID
