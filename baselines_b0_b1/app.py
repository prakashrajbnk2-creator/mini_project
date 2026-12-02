"""Streamlit Presentation & Interactive Demo for CLARION B0 & B1 Baselines."""
from __future__ import annotations

import json
import pathlib
import sys

import pandas as pd
import streamlit as st

ROOT = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from b0.model import B0ZeroShotSystem
from b1.model import B1TfidfSvmSystem
from common.data_loader import SIMULATED_CALLS_PATH, load_simulated_calls
from common.schema import DEFAULT_COST_MATRIX, LEVEL_META, LEVELS

ARTIFACTS = ROOT / "artifacts"
EVAL_PATH = ARTIFACTS / "evaluation_summary.json"
TRAIN_PATH = ARTIFACTS / "b1_training_report.json"
MODEL_PATH = ARTIFACTS / "b1_tfidf_svm.joblib"
CHARTS_DIR = ARTIFACTS / "charts"

st.set_page_config(page_title="CLARION B0 & B1 Presentation", layout="wide")


@st.cache_resource
def load_models(provider: str) -> tuple[B0ZeroShotSystem, B1TfidfSvmSystem]:
    b0 = B0ZeroShotSystem(provider=provider)
    try:
        b1 = B1TfidfSvmSystem.load(MODEL_PATH)
    except Exception:
        # Cross-version pickle fallback (e.g. cloud Python/scikit-learn version mismatch)
        all_calls = load_simulated_calls(SIMULATED_CALLS_PATH)
        train_calls = [c for c in all_calls if c["split"] in ("dev", "calibration")]
        b1 = B1TfidfSvmSystem()
        b1.fit(
            [c["text_caller"] for c in train_calls],
            [c["gold"]["level"] for c in train_calls],
            [c["scenario_id"] for c in train_calls],
        )
    return b0, b1


@st.cache_data
def load_artifacts() -> tuple[dict, dict, list[dict]]:
    eval_data = json.loads(EVAL_PATH.read_text(encoding="utf-8"))
    train_data = json.loads(TRAIN_PATH.read_text(encoding="utf-8"))
    calls = load_simulated_calls(SIMULATED_CALLS_PATH)
    return eval_data, train_data, calls


st.title("CLARION: B0 & B1 Triage Baselines — Training & Evaluation")
st.caption(
    "Research prototype on simulated en-IN emergency calls derived from protocol-kb-india (v1.0-draft, NOT CLINICALLY VALIDATED)."
)

if not EVAL_PATH.exists() or not SIMULATED_CALLS_PATH.exists():
    st.error("Dataset or evaluation artifacts missing. Run generate_dataset.py, train_b1.py, and evaluate.py first.")
    st.stop()

eval_data, train_data, calls = load_artifacts()
b0_m = eval_data["B0"]
b1_m = eval_data["B1"]

tab1, tab2, tab3, tab4, tab5 = st.tabs([
    "1. Frame & Cost Matrix",
    "2. Dataset & B1 Training",
    "3. B0 vs B1 Evaluation",
    "4. Error & Severe-Miss Audit",
    "5. Live Triage Playground",
])

with tab1:
    c1, c2 = st.columns(2)
    with c1:
        st.subheader("System Architecture Scope (Review-1 Frame)")
        st.markdown(
            """
            - **B0 — Zero-Shot LLM (No KB):** Plain AI classifies urgency (A–E) in free text with stated confidence. No rulebook lookup, no citation check, no human hand-off.
            - **B1 — TF-IDF + SVM (Trained):** Classical supervised baseline using word (1–2) + char_wb (3–5) TF-IDF features and Platt-calibrated `LinearSVC` (`class_weight='balanced'`).
            - **Why B0 & B1 are baselines for B3:** Neither cites checkable protocol rules nor gates high-risk/low-confidence calls to a human dispatcher.
            """
        )
        level_df = pd.DataFrame([
            {"Level": lv, "Meaning": LEVEL_META[lv]["word"], "Description": LEVEL_META[lv]["hint"]}
            for lv in LEVELS
        ])
        st.dataframe(level_df, hide_index=True, width="stretch")

    with c2:
        st.subheader("5×5 Asymmetric Triage Cost Matrix")
        st.caption("Rows = Gold Level, Columns = Predicted Level. Under-triage costs 5× more per rank step than over-triage.")
        cost_df = pd.DataFrame(DEFAULT_COST_MATRIX).T
        cost_df.index.name = "Gold \\ Pred"
        st.dataframe(cost_df, width="stretch")

with tab2:
    st.subheader("Simulated Dataset & Split Integrity (Scenario-Grouped)")
    df_calls = pd.DataFrame([
        {
            "Split": c["split"],
            "Channel": c["channel"],
            "Noise Level": c["noise_level"],
            "Level": c["gold"]["level"],
            "WER": c["wer"],
            "Scenario": c["scenario_id"],
        }
        for c in calls
    ])
    col_a, col_b, col_c = st.columns(3)
    col_a.metric("Total Calls", len(df_calls))
    col_b.metric("Unique Scenarios", df_calls["Scenario"].nunique())
    col_c.metric("Held-Out Test Calls", int((df_calls["Split"] == "test").sum()))

    st.markdown("**Split × Level Distribution (Zero Scenario Overlap Between Train and Test):**")
    st.dataframe(pd.crosstab(df_calls["Split"], df_calls["Level"], margins=True), width="stretch")

    st.divider()
    st.subheader("B1 (TF-IDF + LinearSVC) Training & Group-CV Tuning")
    t1, t2, t3, t4 = st.columns(4)
    t1.metric("Train Calls (dev+cal)", train_data["train_samples"])
    t2.metric("Best Regularization C", train_data["best_C"])
    t3.metric("Train Accuracy", f"{train_data['train_accuracy']*100:.1f}%")
    t4.metric("Train Scenarios", train_data["train_scenarios"])

    st.dataframe(pd.DataFrame(train_data["cv_results"]), hide_index=True, width="stretch")

    st.markdown("**Top Predictive Word N-Grams Learned per Urgency Level:**")
    cols = st.columns(5)
    for idx, lv in enumerate(LEVELS):
        with cols[idx]:
            st.markdown(f"**Level {lv}**")
            feats = train_data["top_features_per_level"].get(lv, [])[:8]
            st.dataframe(pd.DataFrame(feats), hide_index=True, width="stretch")

with tab3:
    st.subheader("Held-Out Test Evaluation (132 Scenarios × 4 Versions = 528 Calls)")
    rows = [
        ("Coverage", f"{b0_m['coverage']*100:.1f}%", f"{b1_m['coverage']*100:.1f}%"),
        ("Exact Accuracy", f"{b0_m['accuracy']*100:.1f}%", f"{b1_m['accuracy']*100:.1f}%"),
        ("Balanced Accuracy", f"{b0_m['balanced_accuracy']*100:.1f}%", f"{b1_m['balanced_accuracy']*100:.1f}%"),
        ("Macro F1", f"{b0_m['macro_f1']:.3f}", f"{b1_m['macro_f1']:.3f}"),
        ("Under-Triage Rate (lower better)", f"{b0_m['under_triage_rate']*100:.1f}%", f"{b1_m['under_triage_rate']*100:.1f}%"),
        ("Over-Triage Rate", f"{b0_m['over_triage_rate']*100:.1f}%", f"{b1_m['over_triage_rate']*100:.1f}%"),
        ("Severe Misses (D/E -> A/B)", str(b0_m["severe_miss_count"]), str(b1_m["severe_miss_count"])),
        ("Mean Expected Cost (5x5)", f"{b0_m['mean_expected_cost']:.3f}", f"{b1_m['mean_expected_cost']:.3f}"),
        ("Mean Confidence", f"{b0_m['mean_confidence']*100:.1f}%", f"{b1_m['mean_confidence']*100:.1f}%"),
        ("Confidence-Accuracy Gap", f"{b0_m['confidence_accuracy_gap']*100:+.1f} pts", f"{b1_m['confidence_accuracy_gap']*100:+.1f} pts"),
        ("ECE (lower better)", f"{b0_m['ece']:.4f}", f"{b1_m['ece']:.4f}"),
        ("Clean Accuracy", f"{b0_m['clean_accuracy']*100:.1f}%", f"{b1_m['clean_accuracy']*100:.1f}%"),
        ("Noisy Accuracy", f"{b0_m['noisy_accuracy']*100:.1f}%", f"{b1_m['noisy_accuracy']*100:.1f}%"),
        ("Noise Drop (Clean - Noisy)", f"{b0_m['noise_drop']*100:.1f} pts", f"{b1_m['noise_drop']*100:.1f} pts"),
        ("D/E High-Urgency Recall", f"{b0_m['high_urgency_de_recall']*100:.1f}%", f"{b1_m['high_urgency_de_recall']*100:.1f}%"),
        ("Citation Validity", "n/a", "n/a"),
    ]
    comp_df = pd.DataFrame(rows, columns=["Metric", "B0 (Zero-Shot LLM)", "B1 (TF-IDF + SVM)"])
    st.dataframe(comp_df, hide_index=True, width="stretch")

    c1, c2 = st.columns(2)
    with c1:
        st.image(str(CHARTS_DIR / "01_b0_vs_b1_metrics.png"), width="stretch")
        st.image(str(CHARTS_DIR / "03_calibration_reliability.png"), width="stretch")
    with c2:
        st.image(str(CHARTS_DIR / "02_clean_vs_noisy_robustness.png"), width="stretch")
        st.image(str(CHARTS_DIR / "04_confusion_matrices.png"), width="stretch")

with tab4:
    st.subheader("Severe Misses & Safety Failure Cases (Gold D/E Predicted A/B)")
    col_s1, col_s2 = st.columns(2)
    with col_s1:
        st.markdown(f"**B0 Severe Misses ({b0_m['severe_miss_count']}):**")
        if b0_m["severe_miss_cases"]:
            st.dataframe(pd.DataFrame(b0_m["severe_miss_cases"]), hide_index=True, width="stretch")
        else:
            st.success("No severe misses for B0 on test split.")
    with col_s2:
        st.markdown(f"**B1 Severe Misses ({b1_m['severe_miss_count']}):**")
        if b1_m["severe_miss_cases"]:
            st.dataframe(pd.DataFrame(b1_m["severe_miss_cases"]), hide_index=True, width="stretch")
        else:
            st.success("No severe misses for B1 on test split.")

with tab5:
    st.subheader("Interactive Side-by-Side Triage Comparison")
    provider = st.sidebar.selectbox("B0 LLM Provider", ["local_zeroshot", "gemini", "openai", "groq", "ollama"], index=0)
    b0_sys, b1_sys = load_models(provider)

    test_samples = [c for c in calls if c["split"] == "test"]
    sample_labels = [f"{c['call_id']} | Gold {c['gold']['level']} ({c['gold']['rule_id']}) | {c['channel']} N{c['noise_level']}" for c in test_samples]
    choice = st.selectbox("Pick a held-out test call (or edit text below):", sample_labels, index=0)
    picked = test_samples[sample_labels.index(choice)]

    user_text = st.text_area("Caller transcript:", value=picked["text_caller"], height=120)
    if st.button("Run B0 & B1", type="primary"):
        s0 = b0_sys.predict(user_text)
        s1 = b1_sys.predict(user_text)

        p1, p2 = st.columns(2)
        with p1:
            st.markdown("### B0 — Zero-Shot LLM (No KB)")
            st.metric("Predicted Level", f"{s0.level} ({LEVEL_META[s0.level]['word']})", f"Stated Conf: {s0.confidence:.2f}")
            st.caption(f"Reasoning: {s0.reasoning[0] if s0.reasoning else '-'}")
            st.json({"probs": s0.probs, "costs": s0.costs, "citation": s0.citation, "handoff": s0.handoff})
        with p2:
            st.markdown("### B1 — TF-IDF + SVM (Trained)")
            st.metric("Predicted Level", f"{s1.level} ({LEVEL_META[s1.level]['word']})", f"Calibrated Prob: {s1.confidence:.2f}")
            st.bar_chart(pd.Series(s1.probs))
            st.json({"probs": s1.probs, "costs": s1.costs, "citation": s1.citation, "handoff": s1.handoff})
