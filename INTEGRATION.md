# Backend integration contract — B0–B3

What the frontend must supply so the four systems, the KB, the dataset and the reviewer study
can all plug in without touching a component again.

---

## 1. Transport

All calls go through `src/lib/api.ts`. Endpoints live in `src/lib/endpoints.ts`. Set the base URL:

```bash
VITE_API_BASE=http://localhost:8000/api
VITE_USE_MOCK=false        # flips every function from fixture to HTTP
```

Automatic behaviour you get for free:

* retries with backoff on 5xx and network errors (2 attempts, 400 ms base)
* request timeout (12 s) with a typed error
* `422`/`400` bodies surfaced in the UI as field-level or inline errors
* in-flight dedupe for GETs, and `AbortController` on unmount
* every failure is a typed `ApiError` with `kind: 'network' | 'timeout' | 'http' | 'parse'`
* `X-System` header on dispatch/decision writes so the backend knows which system produced the
  suggestion being acted on
* SSE for live calls (`GET /calls/:id/stream`) with an automatic fall back to 4 s polling

If your backend is Express + fetch streaming, SSE is the least work. If it is FastAPI, same. If you
would rather poll, delete the `stream` branch and the poll path takes over.

## 2. Endpoints the console calls

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/session` | the signed-in session (see section 11); 401 when nobody is signed in |
| `POST` | `/session` | sign in with `{user, role}`; the server sets the cookie and returns the session |
| `DELETE` | `/session` | sign out |
| `GET` | `/team/presence` | provisioned staff roster and current user's derived availability |
| `POST` | `/presence/heartbeat` | refresh this session's heartbeat and recent-activity signal |
| `PUT` | `/presence/me` | set current user to `away` or `automatic` |
| `GET` | `/calls?status=` | call list; `status` is `live`, `handoff` or `closed` (replaces `/escalated`) |
| `GET` | `/calls/:id` | one call: transcript, latest suggestion, timed `replay_suggestions` |
| `GET` | `/calls/:id/suggestions` | all four systems' outputs for the same call (research only) |
| `GET` | `/calls/:id/stream` | SSE: `transcript` · `suggestion` · `state` |
| `POST` | `/calls/:id/decisions` | accept / override / takeover / handed_off, with confirm flag |
| `POST` | `/calls/:id/end` | end call |
| `GET` | `/kb/rules?state=published\|draft\|all` | published rules or researcher-only draft collection |
| `GET` | `/kb/rules/:rule_id` | one rule incl. provenance, evidence, licensing and review metadata (researcher-only for India drafts) |
| `GET` | `/costs` · `PUT` `/costs` | the 5×5 matrix and the abstain threshold `c` |
| `GET` | `/evaluation/summary?split=&noise=` | per-system metrics for the Evaluation screen |
| `GET` | `/evaluation/risk-coverage?system=` | curve points `[coverage, risk]` |
| `GET` | `/evaluation/cases?split=&noise=` | per-call comparison of what each system said (replaces `/evaluation/dataset`) |
| `GET` | `/review/queue` | frozen B3 cards for the reviewer study |
| `GET` | `/review/export` | CSV export |

The India protocol source in `protocol-kb-india/kb/` is exposed only as draft review material.
`GET /kb/rules?state=draft` and draft rule details require the researcher role. `state=published`
returns no India rules; `state=all` is researcher-only and currently contains drafts only. The
response preserves source documents and reuse status, page-level evidence, linked pre-arrival drafts,
and unresolved review items. Pending rules are not included. These records are not used by dispatcher
suggestions, citations, or model retrieval.

`GET /calls/:id/suggestions` is the important one. Its response shape is fixed by
`src/lib/types.ts → SystemSuggestion[]`, one object per system with `system`, `model_version`,
`latency_ms`, `level`, `rule_id`, `confidence`, `probs`, `channel`, `noise_level`, `handoff`,
`reason_codes`, `citation`.

## 3. Canonical types

`src/lib/types.ts` is the contract. Field names are snake_case on the wire to match a JSONL /
FastAPI habit; the UI reads them directly, so **do not rename** without changing the type file.

```ts
type Level = 'A' | 'B' | 'C' | 'D' | 'E'   // ascending urgency: E is the most urgent
type ReasonCode =
  | 'LOW_CONFIDENCE' | 'CITATION_FAILED' | 'RED_FLAG'
  | 'MISSING_INFO' | 'CONFLICTING_ANSWERS'
type SystemId = 'B0' | 'B1' | 'B2' | 'B3'
```

The UI ships `code → human label` maps, so the API sends codes only:
`LOW_CONFIDENCE → "Low confidence"`, `RED_FLAG → "Red-flag word heard"`, and so on. There is no
separate code for the cost rule: when the cheapest expected cost is above `c`, send `LOW_CONFIDENCE`.

Direction matters for the cost matrix (rows = true level, columns = predicted). Predicting a level
*below* the true one is under-triage and is the expensive direction (true E predicted A costs 20);
predicting *above* it is over-triage (true A predicted E costs 4).

## 4. Suggestion payload (the core object)

```json
{
  "system": "B3",
  "model_version": "b3-rag-cite-0.4.2",
  "latency_ms": 812,
  "level": "D",
  "rule_id": "CHEST-D-01",
  "confidence": 0.87,
  "probs": { "A": 0.01, "B": 0.03, "C": 0.05, "D": 0.87, "E": 0.04 },
  "channel": "clean",
  "noise_level": 0,
  "wer": null,
  "handoff": false,
  "reason_codes": [],
  "red_flag_phrases": [],
  "costs": { "A": 14.5, "B": 9.6, "C": 4.8, "D": 0.3, "E": 1.1 },
  "abstain_threshold": 1.5,
  "citation": {
    "rule_id": "CHEST-D-01",
    "verified": true,
    "supporting_sentences": [
      { "transcript_index": 3, "text": "She says the pain has lasted about ten minutes." }
    ]
  }
}
```

Notes:

* **Contract addition:** `red_flag_phrases: string[]` is new and optional (default `[]`). The backend's
  B3 red-flag scan already finds these phrases; return them on the suggestion so the console can
  highlight them in the transcript (caller lines only, case-insensitive). If it is non-empty then
  `handoff` must be `true` and `reason_codes` must include `RED_FLAG`.
* A red-flag word and a failed citation check always hand off, whatever the confidence. On a hand-off
  send `level: null`; `rule_id` is the closest rule and is shown as plain text, never as an answer.
* A later event can replace an earlier one: a call can start answered and switch to a `RED_FLAG`
  hand-off when the flagged line arrives. The console never changes a number client-side.
* `probs` must be **calibrated** (Platt or isotonic on the calibration split). The stack bar is
  labelled "Expected cost from calibrated probabilities", so unexplained raw softmax belongs in a
  different field.
* `costs` is optional — the console computes it from the matrix if you omit it. Sending it wins,
  because you know the operational numbers.
* `handoff = true` **requires** at least one `reason_codes` entry, and the UI disables *Accept* so a
  dispatcher cannot accept a handed-off suggestion. That is the human-in-the-loop guarantee.

## 5. Dispatch / decision write

```json
POST /calls/CALL-0142/decisions
{
  "decision": "override",            // accept | override | takeover | handed_off
  "system": "B3",
  "suggested_level": "D",            // null on a hand-off
  "final_level": "C",
  "override_reason": "Caller described radiation to the jaw",
  "confirmed": true,
  "dispatcher_id": "DSP-1042",
  "client_ts": "2026-11-09T09:41:12Z"
}
```

There is no `action_ids`: the response text comes from the rule, or from `levelResponse(level)` when the
dispatcher picks a level. On a hand-off `decision: "accept"` is invalid. The console never sends it and
the backend must reject it (422). A level chosen on a hand-off is recorded as `handed_off`.

The frontend never sends without `confirmed: true`, and the button that produces it is only reachable
after the confirmation dialog. Keep `override_reason` required for `override` — the UI enforces
8+ characters and the backend should re-validate.

Every non-GET write uses the common request headers `X-CSRF-Token`, `X-Client-Timestamp` (ISO-8601 UTC)
and `Idempotency-Key`. JSON writes also include matching `client_ts` and `idempotency_key` fields.
The client creates this metadata once and reuses it for transport retries; the backend must treat a
repeated idempotency key as the same operation. This applies to session sign-in/out, answer, decision,
end-call, cost-matrix save and field-review writes. `GET /session` must return `X-CSRF-Token` on both
authenticated and unauthenticated responses (including 401); successful responses may rotate it. For a
cross-origin API, expose `X-CSRF-Token` through CORS and allow `X-CSRF-Token`, `X-Client-Timestamp`,
`Idempotency-Key`, `X-System` and `Content-Type` request headers.

## 6. What the backend must never do

* Return a dispatch action on a `handoff` suggestion.
* Omit `reason_codes` on a hand-off.
* Claim `reviewed_by` when no clinician signed the rule.
* Return real caller data. Everything in this project is simulated; `privacy` in the plan is a hard
  requirement, and the UI has no place to put a real phone number.

## 7. Evaluation screen

`/console/evaluation` reads `GET /evaluation/summary` and `GET /evaluation/cases`. **No numbers until real results exist.** While any system comes back with
`available: false` (the mock does), the screen renders the empty state instead of a fake curve,
and metrics that a system cannot produce — citation validity for B0/B1 — are marked `n/a` rather than
zero. `GET /evaluation/risk-coverage?system=B3` returns the curve points; an empty array is the honest
answer until the split is scored.

## 8. Reviewer study specifics

* `GET /review/queue` returns 20–30 frozen items. Each item is the **B3** output plus the transcript;
  nothing is live, so two reviewers see the same thing.
* The UI records `accept | override` with an optional note and exports CSV columns
  `case_id, system, suggested_level, reviewer_level, decision, note, ms`. Add `reviewer_id` from the
  session if you run two reviewers on one machine — the export has a fixed column order, so change it in
  `api.exportReviewCsv` and here together.
* Override rate = `count(decision = override) / total`. That is the metric the plan asks for, and the
  UI shows it live while the study runs.

## 8b. What the frontend enforces

| Rule | Where |
| --- | --- |
| `handoff: true` locks Allow and any dispatch action on that suggestion | `ActiveCall.tsx` |
| Only `B3` renders the cost row and the probability bar | `SuggestionCard.tsx` |
| Only `published` rules are citable; a `draft` rule says "no, draft only" | `KnowledgeBase.tsx` |
| A rule with `reviewed_by: null` is labelled not clinically validated | `RuleSheet`, `KnowledgeBase` |
| Editing the matrix or `c` marks the evaluation as stale in copy | `Costs.tsx` |
| `ApiError.kind` separates network / timeout / http / parse, each with its own retry copy | `api.ts`, route error states |

## 8c. Dataset field map

The dataset workstream hands over one JSONL file per split (scenario ID, version, transcript, gold labels).

| JSONL field | API field |
| --- | --- |
| `scenario_id` | `Call.scenario_id` |
| `version` (`clean`, `noise_1..3`) | `AiSuggestion.channel`, `AiSuggestion.noise_level` (research views only) |
| `transcript[]` | `Call.transcript[]` (`id`, `speaker`, `text`, `at`) |
| `gold_level`, `gold_rule_id`, `red_flag`, `needs_human` | gold map, never sent to dispatcher routes |
| `split` (`dev`, `calibration`, `test`) | Evaluation filter |

Gold labels are read only by Evaluation and the study export. The `Call` type has no gold fields.

## 9. Running against a real backend

```bash
cp .env.example .env
# VITE_API_BASE=http://localhost:8000/api
# VITE_USE_MOCK=false
npm run dev
```

`src/lib/api.ts` picks it up on restart. If the backend is not up, the console degrades to designed
error states rather than blank panels — that is deliberate and tested in `scripts/interact.mjs`.

## 10. Live calls (audio in, transcript and suggestion out)

Route `/console/calls/live` (console) and `/bridge` (phone). One WebSocket per session:
`ws://<pc>:8000/ws/live?session=main&role=source|viewer|both` (override with `VITE_LIVE_WS`).

* **Console to backend:** binary frames, 16 kHz mono PCM16 little-endian, about 128 ms each. The console
  turns echo cancellation, noise suppression and gain control off so the backend sees the raw line.
* **Roles:** `source` sends audio (the phone bridge), `viewer` only receives (a console that is not
  capturing), `both` does both (a PC input, including a phone paired by Bluetooth). The backend fans
  every event out to all clients of a session.
* **Backend to console:** JSON text frames, each event has a monotonically increasing integer `seq` and
  matches `LiveEvent` in `src/lib/live.ts`:
  `transcript` (`line`: `{id, speaker, text, at}`, `final`; resend the same `id` to replace a partial line),
  `noise` (`reading`; overrides the browser estimate), `keywords` (`hits`: term, retrieved `rule_ids`,
  `red_flag`), `suggestion` (a full `AiSuggestion` plus `reasoning: string[]`), `state`
  (`source_connected`, `source_lost`).
* Reconnect with `after=<last-seq>` appended to the WebSocket URL. The backend replays events whose
  sequence is greater than that cursor; it may resend older frames, which the client ignores. The
  sequence cursor stays in memory for the signed-in session and resets on sign-out. Call state is
  memory-only and clears on End call and sign-out. The URL must contain only the session, role and
  sequence cursor, never transcript, caller number or location.
* Hand-off rules are unchanged: a red flag or failed citation sends `handoff: true`, and the console never
  lets an answer replace a hand-off (`applyEvent`).
* Dispatch and End call on a live call use `call_id = "LIVE"` until the backend assigns real IDs.
* A phone cannot reach `getUserMedia` over plain `http://<lan-ip>`. Serve the console over https
  (`HTTPS=1 npm run dev`) or tunnel it.

## 11. Session and deployment mode (frontend F1)

The browser never decides a role or a mode. `AuthProvider` calls `GET /session` on load; `SignIn` posts `POST /session`.

### Shared staff presence

The staff directory and presence state are server-owned. `GET /team/presence` returns
`{members: [{staff_id, display_name, role, status, revision}], current_status}`. The directory keeps
offline staff visible. Presence responses contain no call or transcript data.

While signed in, the console posts `/presence/heartbeat` every 30 seconds. Its JSON body contains
`active`; the normal write wrapper adds `client_ts` and `idempotency_key`, and sends matching
`X-Client-Timestamp`, `Idempotency-Key`, and `X-CSRF-Token` headers. `PUT /presence/me` accepts
`{status: "away" | "automatic"}` with the same write metadata. Manual Away takes precedence over
activity until the user returns to Automatic. The server marks a person Away after five minutes
without activity and Offline after sign-out or 90 seconds without a heartbeat. A person with multiple
active sessions remains Online while any session is active.

The authenticated `/ws/presence` socket sends an initial `presence_snapshot` and then
`presence_update` frames containing one member record. Reconnect by opening a new socket; the server
sends a fresh snapshot before updates. Clients apply only frames with a newer per-member `revision`.
Status lives in backend tables, not browser storage or URLs. Local development uses the in-process
event broker; deployments with multiple workers must configure a shared database and `REDIS_URL` for
cross-worker pub/sub. The roster can be provisioned from `backend/` with
`python -m scripts.import_staff staff.csv`; CSV columns are `staff_id,display_name,role`.
Prototype sign-in also adds unknown IDs automatically. That passwordless sign-in is not production
identity verification; production roster entries must be mapped to authenticated staff accounts.

```json
{
  "user": "DSP-014",
  "role": "dispatcher",
  "deployment_mode": "test",
  "region": "IN",
  "languages": ["en-IN"],
  "kb": { "version": "KB v1.0", "rules_total": 10, "rules_reviewed": 4 },
  "cad_enabled": false
}
```

* `deployment_mode`: `test`, `shadow`, `assist` or `live`. The top bar chip, the footer line, the validation banner and `/bridge` follow it (`src/lib/mode.ts`).
* The banner "Suggestions use rules that have not been clinically validated." shows in `assist` and `live` while `rules_reviewed < rules_total`, and cannot be dismissed.
* `/bridge` renders "Not available" unless the mode is `test`. The phone must be signed in (the server cookie), then open `/bridge`.
* Idle: 15 minutes without input and no open call opens a dialog; no answer in 60 s signs out (`src/lib/idle.ts`). An open call never signs anyone out.
* Mock mode keeps a `ta-mock-session` cookie (user and role only) in `src/lib/mocksession.ts` so a reload behaves like a server cookie. `VITE_MOCK_MODE` picks the mode the mock reports. A production build with the mock on fails in `vite.config.ts`.

## 12. Verification (frontend F8)

`npm run test` runs the unit and logic checks for session roles, deployment modes, idle handling,
bridge gating, test/live queue counts, redaction, audio failures, writes and reconnect cursors.
`node scripts/presence.mjs` checks the profile status dot, Team status roster, Away, and Set active
against the mock console; start Vite first and set `CHROMIUM_PATH` if Playwright's Chromium is not
installed.
`scripts/interact.mjs` covers ringing → answered → ended, mode-specific red-flag behavior, failure
controls, banner gating, visible-copy privacy, configured-origin network checks and a contained live
panel render fault. Set `VITE_MOCK_MODE` consistently for both the dev server and the script to run
the browser checks in `assist` or `shadow` mode.

`scripts/a11y.mjs` runs Axe in light and dark themes, including the live call, field review and
incoming-call banner. `scripts/acceptance-greps.mjs` scans dispatcher/reviewer UI source for hard-coded
caller samples and system IDs; it prints nothing when those checks pass.

## 13. Backend foundation status

An initial service scaffold now lives in `backend/`. It implements `GET/POST/DELETE /session`, the
CSRF response-header and cookie contract, signed prototype sessions, idempotency for sign-in/out,
CORS for the console, role-gated empty call/KB/review/field responses, unavailable evaluation results,
and a bounded in-memory sequenced event hub. SQLite migrations are in `backend/alembic/`.

The service deliberately returns no call or protocol records until their source data is supplied.
`GET /costs` reports that configuration is unconfirmed. Live audio connections close by default
because no approved telephony adapter or ASR pipeline is configured; `ALLOW_LIVE_TEST_CALLS` remains
false. CAD remains disabled. The passwordless role selector is a prototype session flow, not user
identity verification.

Start it from `backend/` after installing dependencies and applying migrations:

```powershell
python -m pip install -e ".[dev]"
python -m alembic -c alembic.ini upgrade head
python -m triage
```

No model files are required for the service scaffold or its tests. `faster-whisper`, a VAD model,
multilingual embeddings and a local LLM remain optional adapters for later live transcription and
inference work; keep model weights in local model caches or configured paths, outside version control.
