# Backend foundation

This service provides a FastAPI app, SQLite session/idempotency and staff presence tables, signed
session cookies, CSRF protection, CORS for the console, and sequenced live-call events. It serves the
India protocol KB as read-only researcher draft material; those rules are not published and are not
used for calls or model outputs. Local presence updates use an in-process event broker.

No model download is needed for these pieces. ASR, embeddings, telephony, and LLM adapters are not
loaded by the API process yet. Live audio is denied unless `ALLOW_LIVE_TEST_CALLS=true`; CAD stays
disabled in this foundation.

## Run locally

Use Python 3.12 or 3.13. No model download is required. The commands below create a local virtual
environment, install the backend and its development dependencies, apply the database migrations,
and start the service. The development `.env.example` values work locally; change the secret before
using the service outside local development.

### Bash (Linux, macOS, or WSL)

```bash
cd backend
cp .env.example .env
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev]"
python -m alembic -c alembic.ini upgrade head
python -m triage
```

If `python3.12` is not the installed executable, use another Python 3.12–3.13 executable.

### PowerShell (Windows)

```powershell
Set-Location backend
Copy-Item .env.example .env
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
python -m alembic -c alembic.ini upgrade head
python -m triage
```

The service listens on `http://127.0.0.1:8000`; health is at <http://127.0.0.1:8000/health> and API
routes are under `/api`. Researcher sessions can read the India draft from `GET /api/kb/rules?state=draft`.
Published rules remain empty. To connect the console, set `VITE_USE_MOCK=false` and
`VITE_API_BASE=http://127.0.0.1:8000/api` in the frontend's root `.env`, then restart Vite.

## Configuration

Copy `.env.example` to `backend/.env`. Development defaults to `REGION=IN`, `LANGUAGES=["en-IN"]`,
`DEPLOYMENT_MODE=test`, `STORE_AUDIO=false`, and `ALLOW_LIVE_TEST_CALLS=false`. Production requires
a unique `SECRET_KEY`, HTTPS cookies (`COOKIE_SECURE=true`), `REDIS_URL` for cross-worker presence
updates, a shared PostgreSQL `DATABASE_URL`, and an explicit allowed-origin list. The PostgreSQL
driver and Redis client are installed with the backend dependencies.
Use `COOKIE_SAMESITE=none` with secure cookies only when the production UI and API are cross-site.
This role-selecting, passwordless session flow is a prototype integration; it is not identity
verification for a real control room.

Provision the roster from `backend/` with a CSV containing `staff_id,display_name,role`:

```powershell
python -m alembic -c alembic.ini upgrade head
python -m scripts.import_staff .\staff.csv
```

Allowed roles are `dispatcher`, `reviewer`, `researcher`, and `clinician`. Unknown IDs are also added
when they sign in in the current prototype; production must connect provisioned IDs to real accounts.

## Tests

```bash
python -m unittest discover -s tests -v
```

PowerShell:

```powershell
python -m unittest discover -s tests -v
```

The tests exercise session and presence CSRF/idempotency, status timeouts, multiple sessions, offline
roster entries, event fan-out, and researcher-only access to draft protocol rules. Call transcripts,
audio fixtures, and model-backed behavior remain unavailable.
