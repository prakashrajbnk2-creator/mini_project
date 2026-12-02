# Handoff: Triage Assistant console

## Current state

Phases F1–F8 are implemented in this frontend workspace. Mock mode is the local default; production
builds require `VITE_USE_MOCK=false`. Roles and deployment modes in a real deployment come from the
backend session.

F7 adds reconnect/resume by event sequence, duplicate filtering, retry-safe write metadata, memory-only
CSRF tokens and call state, End-call cleanup, and a live-panel error boundary. The backend foundation
now supports the session CSRF and idempotency contracts; non-session write routes and an enabled live
adapter remain future work.

F8 adds browser coverage for call lifecycle, mode-dependent UI, failure controls, idle warning,
redaction, network origins, and contained panel errors. Axe covers the added live, field, and incoming
call screens in light and dark themes. F1/F2 logic tests already run under `npm run test`.

## Verification

```bash
npm ci
npm run test
npm run lint
# In PowerShell, set VITE_USE_MOCK=false and VITE_API_BASE before the production build.
npm run build
npm run dev
node scripts/interact.mjs
node scripts/a11y.mjs
node scripts/acceptance-greps.mjs
node scripts/shoot.mjs
```

Playwright uses the installed Chrome executable when `CHROMIUM_PATH` is set. To exercise mode-specific
browser branches, start the dev server and run `interact.mjs` with the same `VITE_MOCK_MODE` value;
the default is `test`. Unit coverage checks all four mode rules without requiring four servers.

## Backend work started

The `backend/` scaffold has signed prototype sessions, CSRF on session writes, idempotency for
sign-in/out, SQLite/Alembic setup, CORS, role checks, honest empty/unavailable read responses, and a
bounded in-memory sequenced event buffer. It is runnable without protocol content, transcripts, or
model downloads. See [backend/README.md](backend/README.md) and the status section in `INTEGRATION.md`.

Remaining work includes full write endpoints and idempotency, call/replay persistence, rules and
cost configuration, transcript/audio ingestion, telephony and ASR/LLM adapters, and actual review and
evaluation data. Live audio is denied by default; CAD is disabled. The passwordless role selector is
only suitable for the research prototype.

## Reference screens

Refresh `docs/screens/` with `node scripts/shoot.mjs` while the dev server is running. Captures include
sign-in, calls, incoming-call banner, live call, answered and hand-off states, and the clinician field
screen.
