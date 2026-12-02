# Protocol KB for the MPDS-style Triage Assistant: region India (draft v1.0)

**Status: NOT CLINICALLY VALIDATED. Draft. Do not use for real calls.**

## Region
India, national level. v1.0 language: English with Indian phrasing (`en-IN`). Hindi and a state language come in v1.1 after a native speaker checks the lexicon.
State layer (e.g. Karnataka) is not set yet: confirm with your guide (`kb/region.yaml`). Rule: a rule's primary source must be an Indian national document.
US, Canadian or other-country protocol text is excluded; so are real-call datasets from other regions.

## What is in here
| Path | What |
|---|---|
| `kb/SOURCES.csv` | Every source: region, origin, licence status, and what was actually read. Two sources are BLOCKED (wrong region or MPDS content) |
| `kb/rules.jsonl` | **33 sourced rules.** Each has `evidence`: document, page, and what that page supports (conditions, response, pre-arrival, level tier) |
| `kb/pending_rules.jsonl` | 15 candidate rules the sources do not yet support, with the document that would unblock each. Not indexed, not used for data |
| `kb/pre_arrival.jsonl` | 13 caller instruction sets; 2 have no steps because no source supports a caller script |
| `kb/levels.yaml`, `kb/level_map.yaml`, `kb/nas_categories.yaml` | Level scale tied to the NAS three call categories (p.53-54) and the NAS case categories (p.61-62) |
| `kb/red_flags.yaml` | Phrases that always hand off, each with a source page or `TODO_SOURCE` |
| `kb/lexicon.csv` | 168 lay-term rows. **All unchecked** by an Indian speaker, so the production mapper skips them |
| `kb/extensions_in.yaml` | Indian case categories outside the 10 plan complaints (snake bite, obstetric, poisoning, burns, heat stroke, newborn) for v1.1 |
| `schemas/` | JSON Schemas. `src/validate.py` checks evidence, level/tier consistency, region, blocked sources, MPDS-style codes |
| `src/mapper.py` | Keyword-to-protocol mapper (case entry, negation, red flags, BM25). Never decides the level |
| `src/build_db.py` | Builds `build/kb_v1.0-draft.sqlite` and `build/kb_export.json` (label: NOT CLINICALLY VALIDATED) |
| `CLINICAL_REVIEW_QUEUE.md` | What the clinician must check, rule by rule, plus six decisions needed first |
| `data/` | Region profile, scenario cards (264, labelled from the KB), datasets audit (`DATASETS_IN.md`) |
| `docs/NEXT_SOURCES.md` | The documents to open next, in order |

Run: `pip install -r requirements.txt && make all` (validate, 97 tests, build DB, review queue, scenario cards).

## Honest limits
- **33 rules, not 40 to 60.** Only the NELS Paramedics manual (pp.1-63) and NAS 2026 (pp.1-80) were read. Levels A and B have one rule each, so the dataset cannot reach 15 percent per level (report in `data/scenario_cards_report.json`).
- **Levels are drafts.** NAS gives three tiers; the five-level split, and "take the higher level when the source is silent", are proposals the clinician must confirm.
- **NELS is written for trained paramedics.** Every caller instruction is a draft; CPR, helmet and "do not move" wording need approval. No aspirin caller script is written.
- **The mapper's test scores are not performance.** The 67 test utterances and the lexicon were written by the same author; results (all pass) show the code works, not that it generalises. One unseen probe still fails ("one side of her face is falling"): lexicon gaps need Indian speakers. 7 further probes found and fixed two real bugs (`conscious` matching `unconscious`; an unresponsive caller with no red-flag word).
- **ASR-variant rows are hand-made guesses** until rebuilt from the Svarah error profile.
- **Red flags always hand off**, so most stroke, chest-pain-with-collapse and arrest calls are hand-offs by design.
- Licences are `unchecked` for NELS and NAS. Read the reuse terms before publishing. I am not a lawyer.
- NEMSIS codes for Falls and Unconscious are not yet verified.

## Workflow
1. Open a source, log it in `SOURCES.csv`. 2. Add or edit rules with page-level evidence. 3. `make validate test`. 4. Clinician reviews `CLINICAL_REVIEW_QUEUE.md` and signs with `python tools/sign.py`.
5. When every used source is `licence_ok` run `python src/validate.py --freeze`, tag `kb-v1.0`, then generate dialogues from `data/scenario_cards.jsonl`.
`tools/author_*.py` produced the first draft; once any rule is signed they refuse to overwrite it. Edit `kb/rules.jsonl` directly after that.
