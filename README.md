# Strudel AI Copilot

A fork of [Strudel](https://strudel.cc), the browser-based live-coding music environment, with an integrated AI copilot. Describe what you want in plain language, and the copilot generates or edits Strudel code, checks it against the Strudel function library, and presents the changes for review in the editor.

![Strudel REPL with AI Copilot sidebar](./website/public/img/strudel-AI.png)

## How it works

- **Generate → validate → repair → patch:** generated code is checked for unknown functions, unknown sound presets and wrong argument counts. Validation failures trigger a targeted repair pass.
- **Retrieval over the Strudel knowledge base:** SQLite stores functions, sound presets and example recipes; ChromaDB provides semantic search to ground generation in documented Strudel APIs.
- **Diff-based edits:** proposed changes arrive as patches you accept or reject per hunk, with a guard against applying stale diffs.
- **Streaming FastAPI backend:** handles retrieval, generation and validation, with optional tracing via Langfuse.

**Stack:** Python · FastAPI · React · OpenAI API · ChromaDB · SQLite

## Getting started

> ⚠️ This setup is for **development and learning only**.

### Prerequisites

- **Node.js** 18+
- **pnpm** (or npm)
- **Python** 3.9+
- **OpenAI API key** (for the copilot)

### One-time setup

From the **project root**:

**1. Backend (Python)**

```bash
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
```

Create `backend/.env` with your API key:

```
OPENAI_API_KEY=sk-...
```

**2. Frontend (Node)**

```bash
pnpm install
```

**3. Optional – RAG and knowledge base (recommended)**

So the copilot can use the Strudel function reference and validation:

```bash
# With .venv activated, from project root
python -m backend.db.init_db
python -m backend.scripts.import_data
python -m backend.scripts.indexing
```

- `backend.db.init_db` creates the SQLite DB and tables.
- `backend.scripts.import_data` imports functions from `doc.json` (must exist at project root; generate with `pnpm run jsdoc-json`).
- `backend.scripts.indexing` builds the vector store for RAG (requires `OPENAI_API_KEY`).

Details and troubleshooting: [backend/README.md](backend/README.md).

### Run the app

From the project root (macOS/Linux):

```bash
./start.sh
```

- Backend: http://localhost:8000  
- Frontend: http://localhost:4321  
- Press **Ctrl+C** to stop both.

Open **http://localhost:4321** and use the copilot sidebar.

**Without the script (e.g. Windows):**

- **Terminal 1 – backend:** `source .venv/bin/activate` then `python -m uvicorn backend.main:app --reload --port 8000`
- **Terminal 2 – frontend:** `pnpm run start`

### Testing

Backend tests (venv activated, from project root):

```bash
python -m pytest backend/tests -v
```

### Troubleshooting

- **Backend / copilot does nothing** – Backend may have failed (e.g. missing `OPENAI_API_KEY`). Run it in a separate terminal: `source .venv/bin/activate && python -m uvicorn backend.main:app --reload --port 8000`. In the browser, DevTools (F12) → Network: check for failed requests to `http://localhost:8000/api/copilot/chat`.
- **"OPENAI_API_KEY not set"** – Add it to `backend/.env`.
- **Port 8000 or 4321 in use** – Stop the other process or change the port in `start.sh` / uvicorn / Astro.
- **Copilot returns errors** – Ensure the backend is running and the frontend uses `http://localhost:8000`.
- **RAG / "not in the knowledge base"** – Run the optional RAG setup (init_db, import_data, indexing). See [backend/README.md](backend/README.md).
- **Import or indexing fails** – Ensure `doc.json` exists at project root (`pnpm run jsdoc-json`).

---

Built as my graduation project at Masterschool (Software & AI Engineering).

Based on Strudel by uzu and contributors. Not affiliated with the Strudel project. Licensed under AGPL-3.0.
