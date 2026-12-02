# Backend next steps

This document separates the information and decisions the project needs from the backend work to
implement. The current working assumption is a staged, test-only project. The attached prompts are
design references; any clinical or deployment claim below remains unapproved until the relevant
person confirms it.

## Current backend status

The backend foundation currently provides:

- FastAPI with `GET`, `POST`, and `DELETE /api/session`.
- Signed, passwordless prototype sessions; CSRF protection; idempotency for sign-in and sign-out.
- SQLite and an initial Alembic migration for sessions and idempotency records.
- CORS, role checks, empty responses where source data has not been supplied, and evaluation responses
  marked unavailable rather than containing invented metrics.
- A bounded, in-memory event hub with sequence numbers, replay cursors, and reconnect-safe subscription.
- A provisioned staff roster, persistent per-session heartbeats, automatic/manual presence states, and
  an authenticated presence API/WebSocket. Local development uses in-process fan-out; production
  requires a shared database and Redis pub/sub when running multiple workers.

The India protocol draft is available to researchers for read-only review; it is not published or
used in call handling. Calls, transcript data, model inference, and evaluation results are not implemented.
The live WebSocket closes by default because no test-call adapter or audio pipeline is configured.
CAD is disabled. The role-selecting session is suitable only for a research prototype, not real user
identity verification.

## What you need to provide or confirm

These inputs can arrive in stages. Protocol material and transcript datasets are not needed to keep
building the general API foundation, but they are required before the corresponding clinical and
evaluation features can be populated.

### 1. Protocol sources and clinical review

- The source documents and relevant sections/pages for the initial complaint set, including each
  source's title, publisher, URL, region, language, licence or permission status, and retrieval date.
- Confirmation that a person has read each cited section and that its licence permits the intended
  paraphrase and attribution. A source must not be marked reviewed just because it was listed or
  fetched.
- The protocol database when ready. The draft format calls for complaint and region, rule ID and
  level, title, conditions, key questions, response, pre-arrival wording, red flags, and a source
  citation. Include a separate regional category/level mapping if it is part of the approved source
  material.
- A clinician who can review and sign each rule, including their name/role and review date. Until
  signed, rules must remain labelled not clinically validated.
- Confirmation of the proposed initial scope: ten complaints for v1.0, with any additional complaints
  deferred to a later version unless the guide approves changing the scope.
- The regional draft says the NAS document was reviewed only through Annexure 4 and that the NELS
  manual still needs a person to confirm its relevant sections. Treat both as unverified until that
  review is completed.

### 2. Transcript and evaluation data

- Synthetic dialogues derived from the approved rules, written for the chosen region and language,
  using invented names and locations. Do not use real emergency-call transcripts in evaluation
  splits, and do not copy dialogue text from other regions.
- Separate `dev`, `calibration`, and frozen `test` splits, grouped by scenario to prevent leakage.
  The draft proposes scenario ID, complaint, region, split, clean/noisy version, and transcript turns
  with line ID, speaker, text, and time.
- Gold labels for each scenario: level, rule ID, red-flag status, and whether a human hand-off is
  required. Gold data must stay out of dispatcher and reviewer responses.
- A manifest describing data provenance, generation method, split membership, language, audio/noise
  generation, and relevant tool/model versions. Include licensed audio and reference transcripts if
  you want measured ASR word error rate.
- License/access information for any speech-recognition test material, such as the Svarah material
  proposed in the regional draft. Hindi or a state language can be added in a later version after
  suitable data and native-speaker review are available.

### 3. Clinical and evaluation decisions

The following are proposals in the attached drafts, not confirmed clinical policy. Have your guide
and clinician review them before using them for predictions or deployment:

- Whether the scale is A–E with E most urgent, and how regional triage categories map to those levels.
- The 5×5 cost matrix and abstention threshold. The current API intentionally leaves `/costs`
  unconfigured until these are confirmed.
- Whether a red flag or failed citation always forces hand-off, and the agreed red-flag test set and
  recall gate.
- The B1 training-data approach and the B3 calibration method, including how probabilities are
  distributed over levels.
- The criteria for `MISSING_INFO` and `CONFLICTING_ANSWERS`, and how they will be evaluated.
- Target ASR error rates by language and noise level, plus latency targets. The v2 draft proposes a
  first partial transcript within 1.5 seconds, final utterance within 3 seconds, red-flag alert within
  0.5 seconds of recognition, and a suggestion within 8 seconds. Treat these as proposed targets to
  measure and review, not guarantees.
- Which results and minimum sample counts are needed before the reviewer study or evaluation metrics
  are reported.

### 4. Hardware and test-call infrastructure

- No model download is needed for the current backend foundation. Before selecting local model sizes,
  provide the intended machine's CPU, RAM, GPU, and VRAM, plus whether it can download model weights.
- The initial staged path can use a fake telephony adapter and replayed/synthetic data. For phone-based
  test calls later, provide the dedicated test number or SIP extension, telephony adapter details,
  expected audio format, and how the caller and dispatcher audio legs will be obtained.
- Keep test-call use separate from real emergency lines. The service defaults to
  `ALLOW_LIVE_TEST_CALLS=false`, `STORE_AUDIO=false`, and `CAD_ENABLED=false`.

## Engineering sequence

1. **Complete API and persistence:** implement the remaining call, replay, answer, decision, end-call,
   cost, review, and field-review routes; persist their records; apply CSRF, idempotency, validation,
   and role rules to every write. Add contract tests against the console's public types.
2. **Build the protocol KB workflow:** add source/rule validation, versioning, clinician sign-off,
   freeze hashes, and frozen-version immutability. Do not populate clinical rules until source content
   and review are supplied.
3. **Build data loading and retrieval:** validate manifests and splits, detect scenario leakage, add
   BM25 and multilingual embedding retrieval, and reject indexes that do not match the active KB hash.
4. **Add model systems:** implement offline stubs first, then B0–B3, citation checks, calibration,
   expected-cost selection, and hand-off behavior. No model outputs or quality metrics should be
   fabricated when a system is unavailable.
5. **Add test-call processing:** implement the fake adapter, audio framing, VAD/noise estimates,
   local transcription, speaker/language metadata, keyword and negation handling, and live event
   publication with sequence resume. Keep raw-audio storage off by default.
6. **Add evaluation and reviewer workflows:** implement the metric functions and test-split guard,
   construct a blinded review set from approved data, and provide role-safe exports and field-review
   storage. Show results only after a real run has produced them.
7. **Finish console integration:** test the real API path for sign-in, empty/unavailable states,
   replay, writes, hand-offs, role restrictions, and review exports. Keep the mock path available for
   frontend work while backend features arrive incrementally.

## Deployment boundary

For now, use replay and team-placed test calls only. Keep real-call `shadow`, `assist`, and `live`
operation disabled. The regional draft proposes those modes, while the v2 backend prompt initially
limits live processing to test calls; this plan follows the staged test-only scope.

Before considering real calls, obtain the control-room partner and medical director's written
approval; identify the telephony/CTI integration; agree speaker notice, consent, data retention,
deletion, and redaction policies; obtain legal review; complete the shadow period; and agree the
clinical and operational launch thresholds. Real-call data must remain separate from `dev`,
`calibration`, and `test` evaluation splits. Do not enable real-call operation or CAD from this
document alone.

## Model downloads

No model files need to be downloaded or placed in the repository for the current backend or its
tests. The v2 draft proposes faster-whisper `small` as a CPU starting point, with VAD, multilingual
embeddings, and a local LLM as later components. Choose exact models only after hardware and quality
targets are known; keep weights in the selected tools' local caches or configured paths, outside Git.

## Defaults currently in use

- Region: `IN`; initial language: `en-IN`.
- Deployment mode: `test`; live test calls, audio storage, and CAD: disabled.
- Database: SQLite for local development, with Alembic migrations.
- Protocol rules, transcripts, calls, cost configuration, and metrics: absent until supplied or
  computed from approved inputs.

The region/language and clinical defaults above come from the attached drafts. Confirm them with the
project guide before freezing a KB or evaluating model performance.
