# Source acquisition plan (open these next, in this order)

The KB has 33 sourced rules and 15 candidate rules waiting on sources (`kb/pending_rules.jsonl`). Every missing piece is at levels A to C and in
abdominal pain, breathing, falls and allergy. What I read: NELS Paramedics manual pp.1-63 (chapters 1-4) and NAS 2026 pp.1-80. What I did not read: below.

1. **NELS Paramedics manual, chapter 5 Triage (starts p.64) and later chapters** (same PDF as SRC-IN-001). Likely gives the national single-patient triage method. Highest value: it may define urgency levels directly and unblock BR-C/B, UNC-B, SZ-B.
2. **NELS Provider Course Manual for Doctors and for Nurses (MoHFW)** (SRC-IN-003). The nurses' contents list shows an Acute Abdomen chapter. Unblocks ABD-C/B/A, ALG-A/D, FALL-C/A, CP-C, BLD-A.
3. **NAS 2026 Annexures 5-12.** Annexure 4 was the last one reached. Look for call-taker protocols, medicine lists and any triage form.
4. **Your state's 108 call-taker protocol** (ask the control room or the state health department). This is the genuine regional dispatch source; it may replace the draft level mapping and decide the second language.
5. **MoHFW Standard Treatment Guidelines and national programme guidelines** for chest pain, stroke and snake bite (check the Ministry site; I did not open them).
6. **NERS 112 guidelines** (SRC-IN-004, URL taken from NAS p.54) for call handling and location rules.
7. **NEMSIS XSD** one more look at the codes for Falls and Unconscious/Fainting.
8. **US/International guidance (AHA/ACC, ERC, WHO BEC)** only to corroborate a rule. They cannot be the primary source of a rule: the project fixes region IN.

For each document: log it in `kb/SOURCES.csv` (licence status, `verification: read`), then add rules with page-level `evidence`, run `python src/validate.py`, and move the matching entry out of `kb/pending_rules.jsonl`.
