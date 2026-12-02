# Triage Assistant console

A dispatcher console and research prototype. The assistant suggests a priority and cites a protocol
rule; a dispatcher makes every decision. Calls and rules in mock mode are synthetic. This is not a
clinical product.

## Screens

| Route | Audience | Purpose |
| --- | --- | --- |
| `/` and `/signin` | everyone | Project overview and sign-in |
| `/console/dashboard` | dispatcher, researcher | Queue and operational counts |
| `/console/calls` | dispatcher, researcher | Call queue and hand-offs |
| `/console/calls/:callId` | dispatcher | Transcript, suggestion, and decision |
| `/console/calls/live` | dispatcher | Live transcript, audio status, and decision controls |
| `/bridge` | test mode | Phone audio source |
| `/console/kb`, `/console/costs`, `/console/evaluation` | researcher | Rules, cost settings, and evaluation |
| `/review` | reviewer | Blinded review study |
| `/console/field` | clinician, researcher | Redacted field review |

## Run locally

Requirements: Node.js `^20.19.0` or `>=22.12.0` and npm. The backend is optional for the mock
console; its Python requirement is documented in [backend/README.md](backend/README.md).

```bash
npm ci
npm run dev
```

Open <http://localhost:5173>. The default is mock mode with simulated sign-in and fixture data, so
the backend is not needed for this quickstart. `VITE_MOCK_MODE` sets the mock deployment mode
(`test`, `shadow`, `assist`, or `live`). The browser never chooses a real session's role or mode;
the backend supplies those through `GET /session`.

### Run with the backend

In a second terminal, follow the setup in [backend/README.md](backend/README.md). Then create the
frontend environment file and set the API URL:

```bash
cp .env.example .env
```

Set `VITE_USE_MOCK=false` and `VITE_API_BASE=http://127.0.0.1:8000/api` in `.env`, then restart
`npm run dev`. In this mode the console uses backend sessions and presence, and researchers can open
the India draft collection in Knowledge Base. The backend does not yet provide call records, live
triage suggestions, model inference, or evaluation results, so those screens are empty or unavailable.
The India rules are review-only drafts and are not used for calls.

Production builds refuse mock mode. Set the backend before building:

```bash
export VITE_USE_MOCK=false
export VITE_API_BASE=http://127.0.0.1:8000/api
npm run build
```

PowerShell:

```powershell
$env:VITE_USE_MOCK = 'false'
$env:VITE_API_BASE = 'http://127.0.0.1:8000/api'
npm run build
```

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_USE_MOCK` | `true` | Use fixtures instead of the API |
| `VITE_API_BASE` | empty | HTTP API base URL when mock mode is off |
| `VITE_LIVE_WS` | empty | Optional live WebSocket URL |
| `VITE_MOCK_MODE` | `test` | Mock deployment mode |
| `VITE_MOCK_CAN_ANSWER` | `false` | Expose the mock Answer action |
| `VITE_MOCK_ADAPTER` | empty | Mock audio adapter (`two_device` or `bridge`) |

## Verify

```bash
npm run test
npm run lint
node scripts/interact.mjs
node scripts/a11y.mjs
node scripts/shoot.mjs
```

The Playwright scripts expect the dev server to be running. Set `BASE` for another console URL and
`CHROMIUM_PATH` if Chromium is installed outside Playwright's default browser directory. The
interaction script checks the server's configured mock mode; pass the same `VITE_MOCK_MODE` value
to the server and script when checking `assist` or `shadow`. Unit tests cover all four mode rules.

`npm run test` includes the F1/F2 mode, idle, bridge, queue-count, and role checks. The acceptance
grep check is part of `scripts/interact.mjs`; run `node scripts/acceptance-greps.mjs` directly to
require no output.

## Human decisions and privacy

- The assistant has no dispatch path. Decisions require confirmation; overrides require an audited reason.
- A hand-off cannot be accepted. The dispatcher selects and records a level.
- The console does not persist transcripts, caller numbers, or locations, and clears in-memory call
  state on End call and sign-out.
- Shadow-mode dispatchers receive no suggestion. Reviewer and clinician views use redacted data.
- Research comparisons are separate from dispatcher and reviewer screens.

The API, CSRF, idempotency, and live-event contracts are in [INTEGRATION.md](INTEGRATION.md).
The initial FastAPI service and setup steps are in [backend/README.md](backend/README.md); model
downloads are not needed for the current backend foundation.
Visual tokens and layout guidance are in [DESIGN.md](DESIGN.md). Current reference captures are in
[`docs/screens/`](docs/screens/).
