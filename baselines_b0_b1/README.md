# CLARION Baselines: B0 (Zero-Shot LLM) & B1 (TF-IDF + SVM)

Self-contained implementation, training pipeline, evaluation suite, charts, and interactive presentation dashboard for **B0** and **B1** built on top of the CLARION Review-1 frame and `protocol-kb-india` (v1.0-draft).

> **Research prototype only.** Uses simulated `en-IN` emergency calls from unvalidated draft rules (`NOT CLINICALLY VALIDATED`). Never use for real emergency dispatch.

## Folder Layout

- `common/` — Canonical schemas (`AiSuggestion`, 5×5 asymmetric cost matrix), simulated `en-IN` call & ASR noise generator, and safety/calibration metrics.
- `b0/` — **B0 Zero-Shot LLM** (no rulebook, no retrieval, no citation check, no hand-off). Includes pluggable backends (`gemini`, `openai`, `groq`, `ollama`, and default offline `local_zeroshot`).
- `b1/` — **B1 TF-IDF + SVM** (`FeatureUnion` of word 1–2 n-grams + `char_wb` 3–5 n-grams + `LinearSVC` with `class_weight="balanced"`, scenario-grouped CV tuning, and Platt scaling calibration).
- `scripts/`
  - `generate_dataset.py` — Generates 1,056 simulated calls (clean + noise levels 1–3) across the 264 scenario cards with strict `dev` / `calibration` / `test` scenario separation.
  - `train_b1.py` — Trains B1 on `dev + calibration`, verifies zero scenario overlap with `test`, and saves `artifacts/b1_tfidf_svm.joblib`.
  - `evaluate.py` — Runs B0 and B1 on the held-out `test` split (528 calls) and produces `artifacts/evaluation_summary.json` + 4 evaluation charts in `artifacts/charts/`.
  - `predict_cli.py` — Quick CLI comparison of B0 and B1 on custom or sample transcripts.
- `app.py` — Interactive Streamlit presentation & live demo dashboard.
- `tests/` — Pytest suite checking split isolation, ASR noise, cost rules, B0 parsing, and B1 training/inference.

## Quickstart

```powershell
# 1. Generate simulated clean + ASR-noisy dataset
python baselines_b0_b1\scripts\generate_dataset.py

# 2. Train B1 (TF-IDF + SVM) on dev + calibration
python baselines_b0_b1\scripts\train_b1.py

# 3. Evaluate B0 vs B1 on held-out test split & generate charts
python baselines_b0_b1\scripts\evaluate.py

# 4. Run tests
pytest baselines_b0_b1\tests

# 5. Launch interactive presentation dashboard
streamlit run baselines_b0_b1\app.py
```

## Using a Live LLM API for B0

By default, B0 runs with `local_zeroshot` so everything works offline with zero API keys. To run B0 against a real LLM endpoint (without changing any code):

```powershell
$env:LLM_PROVIDER = "gemini"     # or: openai | groq | ollama
$env:GEMINI_API_KEY = "your-key" # or OPENAI_API_KEY / GROQ_API_KEY
python baselines_b0_b1\scripts\evaluate.py --provider gemini
```
