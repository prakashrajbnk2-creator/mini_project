"""Safety, calibration, robustness, and cost metrics for CLARION baselines."""
from __future__ import annotations

from typing import Any
import numpy as np
from sklearn.metrics import balanced_accuracy_score, confusion_matrix, f1_score

from .schema import LEVELS, is_severe_miss, pair_cost, triage_direction


def compute_ece(confidences: list[float], corrects: list[int], n_bins: int = 10) -> tuple[float, list[dict[str, Any]]]:
    """Expected Calibration Error (ECE) and bin statistics."""
    if not confidences:
        return 0.0, []
    conf_arr = np.asarray(confidences, dtype=float)
    corr_arr = np.asarray(corrects, dtype=float)
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    bins: list[dict[str, Any]] = []
    n = len(conf_arr)

    for i in range(n_bins):
        lo, hi = float(edges[i]), float(edges[i + 1])
        if i == n_bins - 1:
            mask = (conf_arr >= lo) & (conf_arr <= hi)
        else:
            mask = (conf_arr >= lo) & (conf_arr < hi)
        cnt = int(np.sum(mask))
        if cnt == 0:
            bins.append({"bin_low": round(lo, 2), "bin_high": round(hi, 2), "count": 0, "avg_conf": None, "accuracy": None})
            continue
        avg_c = float(np.mean(conf_arr[mask]))
        acc = float(np.mean(corr_arr[mask]))
        ece += (cnt / n) * abs(acc - avg_c)
        bins.append({
            "bin_low": round(lo, 2),
            "bin_high": round(hi, 2),
            "count": cnt,
            "avg_conf": round(avg_c, 4),
            "accuracy": round(acc, 4),
        })
    return round(ece, 4), bins


def score_predictions(records: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute comprehensive CLARION evaluation metrics from scored records.

    Each item must have keys: call_id, scenario_id, channel, noise_level, wer,
    gold_level, gold_needs_human, pred_level, confidence, handoff, latency_ms.
    """
    n_total = len(records)
    answered = [r for r in records if not r["handoff"] and r["pred_level"] is not None]
    n_ans = len(answered)
    coverage = round(n_ans / n_total, 4) if n_total else 0.0

    y_true = [r["gold_level"] for r in answered]
    y_pred = [r["pred_level"] for r in answered]
    confs = [float(r["confidence"]) for r in answered]
    corrects = [1 if p == g else 0 for p, g in zip(y_pred, y_true)]

    accuracy = round(sum(corrects) / n_ans, 4) if n_ans else 0.0
    under = sum(1 for p, g in zip(y_pred, y_true) if triage_direction(p, g) == "under")
    over = sum(1 for p, g in zip(y_pred, y_true) if triage_direction(p, g) == "over")
    severe = [r for r in answered if is_severe_miss(r["pred_level"], r["gold_level"])]
    costs = [pair_cost(p, g) for p, g in zip(y_pred, y_true)]

    bal_acc = round(float(balanced_accuracy_score(y_true, y_pred)), 4) if n_ans else 0.0
    macro_f1 = round(float(f1_score(y_true, y_pred, labels=list(LEVELS), average="macro", zero_division=0)), 4) if n_ans else 0.0

    ece, rel_bins = compute_ece(confs, corrects, n_bins=10)
    mean_conf = round(float(np.mean(confs)), 4) if confs else 0.0
    conf_gap = round(mean_conf - accuracy, 4)

    # Escalation metrics (positive = gold needs_human OR gold level in {D, E})
    pos_flags = [bool(r["gold_needs_human"] or r["gold_level"] in ("D", "E")) for r in records]
    pred_handoff = [bool(r["handoff"]) for r in records]
    tp = sum(1 for p, y in zip(pred_handoff, pos_flags) if p and y)
    fp = sum(1 for p, y in zip(pred_handoff, pos_flags) if p and not y)
    fn = sum(1 for p, y in zip(pred_handoff, pos_flags) if not p and y)
    esc_prec = round(tp / (tp + fp), 4) if (tp + fp) > 0 else None
    esc_rec = round(tp / (tp + fn), 4) if (tp + fn) > 0 else 0.0

    # Also track high-urgency (D/E) recall so B0/B1 sensitivity on critical calls is transparent
    de_gold = [r for r in answered if r["gold_level"] in ("D", "E")]
    de_recall = round(
        sum(1 for r in de_gold if r["pred_level"] in ("D", "E")) / len(de_gold), 4
    ) if de_gold else 0.0

    # Clean vs noisy breakdown
    clean_rows = [r for r in answered if r["channel"] == "clean"]
    noisy_rows = [r for r in answered if r["channel"] == "noisy"]
    clean_acc = round(sum(1 for r in clean_rows if r["pred_level"] == r["gold_level"]) / len(clean_rows), 4) if clean_rows else None
    noisy_acc = round(sum(1 for r in noisy_rows if r["pred_level"] == r["gold_level"]) / len(noisy_rows), 4) if noisy_rows else None
    noise_drop = round(clean_acc - noisy_acc, 4) if (clean_acc is not None and noisy_acc is not None) else None

    acc_by_noise: dict[str, float] = {}
    for nl in (0, 1, 2, 3):
        sub = [r for r in answered if r["noise_level"] == nl]
        if sub:
            acc_by_noise[str(nl)] = round(sum(1 for r in sub if r["pred_level"] == r["gold_level"]) / len(sub), 4)

    cm = confusion_matrix(y_true, y_pred, labels=list(LEVELS)).tolist() if n_ans else [[0] * 5 for _ in range(5)]
    mean_latency = round(float(np.mean([r["latency_ms"] for r in records])), 2) if records else 0.0

    return {
        "n_total": n_total,
        "n_answered": n_ans,
        "coverage": coverage,
        "accuracy": accuracy,
        "balanced_accuracy": bal_acc,
        "macro_f1": macro_f1,
        "under_triage_rate": round(under / n_ans, 4) if n_ans else 0.0,
        "over_triage_rate": round(over / n_ans, 4) if n_ans else 0.0,
        "severe_miss_count": len(severe),
        "mean_expected_cost": round(float(np.mean(costs)), 4) if costs else 0.0,
        "ece": ece,
        "mean_confidence": mean_conf,
        "confidence_accuracy_gap": conf_gap,
        "citation_validity": None,   # Not applicable for B0 / B1
        "hallucination_rate": None,  # Not applicable for B0 / B1
        "escalation_precision": esc_prec,
        "escalation_recall": esc_rec,
        "high_urgency_de_recall": de_recall,
        "clean_accuracy": clean_acc,
        "noisy_accuracy": noisy_acc,
        "noise_drop": noise_drop,
        "accuracy_by_noise_level": acc_by_noise,
        "mean_latency_ms": mean_latency,
        "confusion_matrix": cm,
        "reliability_bins": rel_bins,
        "severe_miss_cases": [
            {
                "call_id": r["call_id"],
                "scenario_id": r["scenario_id"],
                "channel": r["channel"],
                "noise_level": r["noise_level"],
                "gold_level": r["gold_level"],
                "pred_level": r["pred_level"],
                "confidence": r["confidence"],
                "text_caller": r["text_caller"],
            }
            for r in severe
        ],
    }
