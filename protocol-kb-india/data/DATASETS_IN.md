# Datasets for region IN: what exists on Kaggle and Hugging Face

**Finding (searches on 2026-11-10): I found no emergency or dispatch call recordings or call transcripts for India on Kaggle or Hugging Face.**
Not one of the datasets I found is labelled with a dispatch level or a protocol rule. So the testing dataset for this project has to be
**synthetic, region-grounded, and labelled by construction from the sourced KB.** Real Indian calls can only come from a control-room partner (live phase).
This is a web-search check, not a full hub crawl: have a teammate also run the Hugging Face and Kaggle search boxes with filters for Indian languages.

See `DATASETS_IN.csv` for each dataset, its region, licence and verdict. Summary:

| Need | Use | Do not use |
|---|---|---|
| Indian-accent speech to measure ASR error and shape noisy copies | Svarah (CC BY 4.0, gated). Lahaja and IndicVoices later for Hindi/Kannada | Any US or UK speech set as the only error source |
| Dialogue text | Our own scenario cards -> LLM generator (different model family from B0/B3) | US 911 sets, the Korean 119 set, MedNLP-CALL (restricted) |
| Phrasing style | Indian speakers on the team (the lexicon needs their check anyway) | Real-call transcripts of another region |
| Method | EMSDialog (US) and DispatchMAS for the generator design | their data |

## How the dataset is built (region IN, v1.0 = English with Indian phrasing)
1. `python src/scenario_cards.py` writes one card per planned dialogue: gold rule, level, NAS tier and category, caller type, invented setting, speech style, difficulty, noise profile. Gold labels come from the KB rule, never from the generator.
2. An LLM from a different family than the one B0 and B3 use writes each dialogue; a second pass checks that every `must_include` condition appears and nothing is copied from a protocol. Indian speakers on the team read a sample for realism.
3. Noisy copies: text-to-speech with the listed noise profiles, then Whisper. Report measured WER per level and compare with Whisper's WER on Svarah. If time is short, inject ASR-style errors matched to the Svarah error profile and say so.
4. Splits by scenario (dev 20 / calibration 30 / test 50) so a dialogue and its noisy copies never straddle splits.

## What the report must say
- **Level balance cannot meet the plan's 15 percent per level yet.** Only one sourced rule sits at level A and one at level B, so these levels are about 3 percent of cards each (`data/scenario_cards_report.json`). More dialogues from the same rule would only leak templates. Fix: open the sources in `docs/NEXT_SOURCES.md`, add rules at levels A to C.
- The KB is **not clinically validated** until a clinician signs it; every dataset record carries `kb_validated`.
- Results hold on synthetic data only. Live calls come later in a separate `field` set that never mixes with the synthetic splits.

## Live-call phase (later)
Needs a control-room partner (state 108 or 112), written approval, consent and de-identification before any audio or transcript reaches the project. Keep those recordings in a separate store and a separate evaluation table; never use them to tune the KB or thresholds.
