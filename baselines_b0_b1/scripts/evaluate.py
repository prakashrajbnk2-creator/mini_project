"""Evaluate B0 (Zero-Shot LLM) and B1 (TF-IDF + SVM) on the held-out test split and generate charts."""
from __future__ import annotations

import argparse
import json
import pathlib
import sys
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import seaborn as sns

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from b0.model import B0ZeroShotSystem
from b1.model import B1TfidfSvmSystem
from common.data_loader import SIMULATED_CALLS_PATH, load_simulated_calls
from common.metrics import score_predictions
from common.schema import LEVELS

MODEL_PATH = ROOT / "artifacts" / "b1_tfidf_svm.joblib"
ARTIFACTS_DIR = ROOT / "artifacts"
CHARTS_DIR = ARTIFACTS_DIR / "charts"


def run_system_on_calls(system: Any, calls: list[dict[str, Any]], use_full_text: bool) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for call in calls:
        inp = call["text_full"] if use_full_text else call["text_caller"]
        sug = system.predict(
            inp,
            channel=call["channel"],
            noise_level=call["noise_level"],
            wer=call["wer"],
        )
        rows.append({
            "call_id": call["call_id"],
            "scenario_id": call["scenario_id"],
            "split": call["split"],
            "channel": call["channel"],
            "noise_level": call["noise_level"],
            "wer": call["wer"],
            "difficulty": call["difficulty"],
            "gold_level": call["gold"]["level"],
            "gold_rule_id": call["gold"]["rule_id"],
            "gold_needs_human": call["gold"]["needs_human"],
            "pred_level": sug.level,
            "confidence": sug.confidence,
            "probs": sug.probs,
            "handoff": sug.handoff,
            "latency_ms": sug.latency_ms,
            "text_caller": call["text_caller"],
            "reasoning": sug.reasoning,
        })
    return rows


def generate_charts(b0_metrics: dict[str, Any], b1_metrics: dict[str, Any], wer_by_noise: dict[str, float]) -> None:
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)
    sns.set_theme(style="whitegrid")

    # 1. Headline & Safety Metrics Comparison
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.8))
    metric_keys = [
        ("accuracy", "Accuracy"),
        ("balanced_accuracy", "Balanced Acc"),
        ("under_triage_rate", "Under-Triage"),
        ("over_triage_rate", "Over-Triage"),
        ("high_urgency_de_recall", "D/E Recall"),
    ]
    labels = [lbl for _, lbl in metric_keys]
    b0_vals = [b0_metrics[k] * 100 for k, _ in metric_keys]
    b1_vals = [b1_metrics[k] * 100 for k, _ in metric_keys]

    x = np.arange(len(labels))
    w = 0.35
    axes[0].bar(x - w / 2, b0_vals, w, label="B0 (Zero-Shot LLM)", color="#D97706")
    axes[0].bar(x + w / 2, b1_vals, w, label="B1 (TF-IDF + SVM)", color="#2563EB")
    axes[0].set_xticks(x)
    axes[0].set_xticklabels(labels, rotation=15, ha="right")
    axes[0].set_ylabel("Percentage (%)")
    axes[0].set_ylim(0, 122)
    axes[0].set_title("B0 vs B1: Accuracy & Triage Direction (Test Split)")
    axes[0].legend(loc="upper left", ncol=2)
    for i, (v0, v1) in enumerate(zip(b0_vals, b1_vals)):
        axes[0].text(i - w / 2, v0 + 1.5, f"{v0:.1f}%", ha="center", fontsize=8)
        axes[0].text(i + w / 2, v1 + 1.5, f"{v1:.1f}%", ha="center", fontsize=8)

    # Cost & Severe Misses subplot
    cost_labels = ["Mean Expected Cost\n(5x5 Asymmetric)", "Severe Misses\n(D/E -> A/B)", "ECE (x10)"]
    b0_c = [b0_metrics["mean_expected_cost"], b0_metrics["severe_miss_count"], b0_metrics["ece"] * 10]
    b1_c = [b1_metrics["mean_expected_cost"], b1_metrics["severe_miss_count"], b1_metrics["ece"] * 10]
    x2 = np.arange(len(cost_labels))
    axes[1].bar(x2 - w / 2, b0_c, w, label="B0 (Zero-Shot LLM)", color="#D97706")
    axes[1].bar(x2 + w / 2, b1_c, w, label="B1 (TF-IDF + SVM)", color="#2563EB")
    axes[1].set_xticks(x2)
    axes[1].set_xticklabels(cost_labels)
    axes[1].set_title("B0 vs B1: Risk, Severe Misses & Calibration Error (Lower = Better)")
    axes[1].legend()
    for i, (v0, v1) in enumerate(zip(b0_c, b1_c)):
        axes[1].text(i - w / 2, v0 + 0.12, f"{v0:.2f}", ha="center", fontsize=8)
        axes[1].text(i + w / 2, v1 + 0.12, f"{v1:.2f}", ha="center", fontsize=8)

    plt.tight_layout()
    plt.savefig(CHARTS_DIR / "01_b0_vs_b1_metrics.png", dpi=180)
    plt.close(fig)

    # 2. Clean vs Noisy ASR Robustness
    fig, ax = plt.subplots(figsize=(7.5, 4.5))
    noise_levels = ["0", "1", "2", "3"]
    x_labels = [
        "Clean\n(0% WER)",
        f"Noise 1\n({wer_by_noise['1']*100:.1f}% WER)",
        f"Noise 2\n({wer_by_noise['2']*100:.1f}% WER)",
        f"Noise 3\n({wer_by_noise['3']*100:.1f}% WER)",
    ]
    b0_n = [b0_metrics["accuracy_by_noise_level"].get(nl, 0) * 100 for nl in noise_levels]
    b1_n = [b1_metrics["accuracy_by_noise_level"].get(nl, 0) * 100 for nl in noise_levels]
    ax.plot(x_labels, b0_n, marker="o", linewidth=2.4, color="#D97706", label="B0 (Zero-Shot LLM)")
    ax.plot(x_labels, b1_n, marker="s", linewidth=2.4, color="#2563EB", label="B1 (TF-IDF + SVM)")
    for i, (v0, v1) in enumerate(zip(b0_n, b1_n)):
        ax.annotate(f"{v0:.1f}%", (i, v0), textcoords="offset points", xytext=(0, -14), ha="center", fontsize=8.5, color="#B45309")
        ax.annotate(f"{v1:.1f}%", (i, v1), textcoords="offset points", xytext=(0, 8), ha="center", fontsize=8.5, color="#1D4ED8")
    ax.set_ylim(25, 105)
    ax.set_ylabel("Exact Level Accuracy (%)")
    ax.set_title("Speech-to-Text (ASR) Noise Robustness: Clean vs Noisy Test Calls")
    ax.legend()
    plt.tight_layout()
    plt.savefig(CHARTS_DIR / "02_clean_vs_noisy_robustness.png", dpi=180)
    plt.close(fig)

    # 3. Calibration / Overconfidence Gap
    fig, axes = plt.subplots(1, 2, figsize=(11.5, 4.5))
    axes[0].plot([0, 1], [0, 1], "--", color="gray", label="Perfect calibration")
    for name, m, color, marker in [
        ("B0 (Zero-Shot)", b0_metrics, "#D97706", "o"),
        ("B1 (TF-IDF+SVM)", b1_metrics, "#2563EB", "s"),
    ]:
        pts = [b for b in m["reliability_bins"] if b["count"] > 0]
        axes[0].plot(
            [p["avg_conf"] for p in pts],
            [p["accuracy"] for p in pts],
            marker=marker,
            linewidth=2,
            color=color,
            label=f"{name} (ECE={m['ece']:.3f})",
        )
    axes[0].set_xlim(0.3, 1.02)
    axes[0].set_ylim(0.0, 1.05)
    axes[0].set_xlabel("Mean Stated / Predicted Confidence")
    axes[0].set_ylabel("Empirical Accuracy")
    axes[0].set_title("Reliability Diagram (Confidence vs Real Accuracy)")
    axes[0].legend()

    cats = ["Mean Confidence", "Actual Accuracy", "Overconfidence Gap"]
    b0_gap = [b0_metrics["mean_confidence"] * 100, b0_metrics["accuracy"] * 100, b0_metrics["confidence_accuracy_gap"] * 100]
    b1_gap = [b1_metrics["mean_confidence"] * 100, b1_metrics["accuracy"] * 100, b1_metrics["confidence_accuracy_gap"] * 100]
    xg = np.arange(len(cats))
    axes[1].bar(xg - 0.18, b0_gap, 0.35, label="B0 (Zero-Shot LLM)", color="#D97706")
    axes[1].bar(xg + 0.18, b1_gap, 0.35, label="B1 (TF-IDF + SVM)", color="#2563EB")
    axes[1].axhline(0, color="black", linewidth=0.8)
    axes[1].set_xticks(xg)
    axes[1].set_xticklabels(cats)
    axes[1].set_ylim(-14, 118)
    axes[1].set_ylabel("Percentage Points (%)")
    axes[1].set_title("Confidence-Accuracy Gap (B0 Overconfidence)")
    axes[1].legend(loc="upper right")
    for i, (v0, v1) in enumerate(zip(b0_gap, b1_gap)):
        axes[1].text(i - 0.18, v0 + (1.5 if v0 >= 0 else -4), f"{v0:.1f}%", ha="center", fontsize=8)
        axes[1].text(i + 0.18, v1 + (1.5 if v1 >= 0 else -4), f"{v1:.1f}%", ha="center", fontsize=8)

    plt.tight_layout()
    plt.savefig(CHARTS_DIR / "03_calibration_reliability.png", dpi=180)
    plt.close(fig)

    # 4. Confusion Matrices
    fig, axes = plt.subplots(1, 2, figsize=(11.5, 4.6))
    for ax, title, cm in [
        (axes[0], "B0 (Zero-Shot LLM)", np.array(b0_metrics["confusion_matrix"])),
        (axes[1], "B1 (TF-IDF + SVM)", np.array(b1_metrics["confusion_matrix"])),
    ]:
        sns.heatmap(
            cm,
            annot=True,
            fmt="d",
            cmap="Blues",
            xticklabels=list(LEVELS),
            yticklabels=list(LEVELS),
            ax=ax,
            cbar=False,
        )
        ax.set_xlabel("Predicted Level")
        ax.set_ylabel("Gold Level")
        ax.set_title(f"{title} Confusion Matrix (Test Split)")
    plt.tight_layout()
    plt.savefig(CHARTS_DIR / "04_confusion_matrices.png", dpi=180)
    plt.close(fig)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--provider", default=None, help="B0 LLM provider (local_zeroshot, gemini, openai, groq, ollama)")
    ap.add_argument("--model", default=None, help="B0 LLM model override")
    args = ap.parse_args()

    if not SIMULATED_CALLS_PATH.exists():
        raise FileNotFoundError("Run scripts/generate_dataset.py first.")
    if not MODEL_PATH.exists():
        raise FileNotFoundError("Run scripts/train_b1.py first.")

    calls = load_simulated_calls()
    test_calls = [c for c in calls if c["split"] == "test"]

    b0 = B0ZeroShotSystem(provider=args.provider, model=args.model)
    b1 = B1TfidfSvmSystem.load(MODEL_PATH)

    b0_preds = run_system_on_calls(b0, test_calls, use_full_text=True)
    b1_preds = run_system_on_calls(b1, test_calls, use_full_text=False)

    b0_metrics = score_predictions(b0_preds)
    b1_metrics = score_predictions(b1_preds)

    wer_by_noise: dict[str, float] = {}
    for nl in (1, 2, 3):
        vals = [c["wer"] for c in test_calls if c["noise_level"] == nl]
        wer_by_noise[str(nl)] = round(float(np.mean(vals)), 4) if vals else 0.0

    summary = {
        "split": "test",
        "test_calls": len(test_calls),
        "test_scenarios": len({c["scenario_id"] for c in test_calls}),
        "wer_by_noise": wer_by_noise,
        "B0": b0_metrics,
        "B1": b1_metrics,
    }

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    (ARTIFACTS_DIR / "evaluation_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    with (ARTIFACTS_DIR / "predictions_b0.jsonl").open("w", encoding="utf-8") as fh:
        for r in b0_preds:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    with (ARTIFACTS_DIR / "predictions_b1.jsonl").open("w", encoding="utf-8") as fh:
        for r in b1_preds:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")

    generate_charts(b0_metrics, b1_metrics, wer_by_noise)

    compact = {
        "test_calls": summary["test_calls"],
        "wer_by_noise": wer_by_noise,
        "B0": {k: b0_metrics[k] for k in ("accuracy", "balanced_accuracy", "under_triage_rate", "over_triage_rate", "severe_miss_count", "mean_expected_cost", "ece", "confidence_accuracy_gap", "clean_accuracy", "noisy_accuracy", "noise_drop")},
        "B1": {k: b1_metrics[k] for k in ("accuracy", "balanced_accuracy", "under_triage_rate", "over_triage_rate", "severe_miss_count", "mean_expected_cost", "ece", "confidence_accuracy_gap", "clean_accuracy", "noisy_accuracy", "noise_drop")},
    }
    print(json.dumps(compact, indent=2))


if __name__ == "__main__":
    main()
