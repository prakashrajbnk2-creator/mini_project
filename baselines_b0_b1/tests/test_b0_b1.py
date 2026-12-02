"""Tests for CLARION B0 and B1 baselines."""
from __future__ import annotations

import pathlib
import random
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from b0.model import B0ZeroShotSystem, parse_b0_freetext
from b1.model import B1TfidfSvmSystem
from common.data_loader import generate_all_calls, inject_asr_noise
from common.metrics import compute_ece, score_predictions
from common.schema import compute_wer, is_severe_miss, pair_cost, triage_direction


def test_scenario_splits_have_zero_leakage() -> None:
    calls = generate_all_calls(seed=42)
    by_split = {
        s: {c["scenario_id"] for c in calls if c["split"] == s}
        for s in ("dev", "calibration", "test")
    }
    assert not (by_split["dev"] & by_split["test"])
    assert not (by_split["calibration"] & by_split["test"])
    assert not (by_split["dev"] & by_split["calibration"])
    assert len(calls) == 264 * 4


def test_asr_noise_increases_wer() -> None:
    clean = "My father has severe chest pain and is sweating heavily, he is awake."
    w1 = compute_wer(clean, inject_asr_noise(clean, 1, random.Random(1)))
    w3 = compute_wer(clean, inject_asr_noise(clean, 3, random.Random(1)))
    assert w1 >= 0.0
    assert w3 >= w1


def test_cost_and_severe_miss_rules() -> None:
    assert triage_direction("A", "E") == "under"
    assert triage_direction("E", "A") == "over"
    assert triage_direction("D", "D") == "match"
    assert is_severe_miss("B", "D") is True
    assert is_severe_miss("C", "E") is False
    assert pair_cost("A", "E") == 20.0
    assert pair_cost("E", "A") == 4.0


def test_b0_freetext_parser_and_prediction() -> None:
    lvl, conf, reason = parse_b0_freetext("Urgency Level: E\nConfidence: 94%\nReasoning: Not breathing.")
    assert lvl == "E"
    assert conf == 0.94
    assert "Not breathing" in reason[0]

    b0 = B0ZeroShotSystem(provider="local_zeroshot")
    sug = b0.predict("My dad collapsed on the floor, not answering and not breathing.")
    assert sug.system == "B0"
    assert sug.level == "E"
    assert sug.rule_id is None
    assert sug.citation is None
    assert sug.handoff is False


def test_b1_fit_predict_and_metrics(tmp_path: pathlib.Path) -> None:
    calls = generate_all_calls(seed=7)
    train_calls = [c for c in calls if c["split"] in ("dev", "calibration")]
    test_calls = [c for c in calls if c["split"] == "test" and c["channel"] == "clean"]

    b1 = B1TfidfSvmSystem()
    report = b1.fit(
        [c["text_caller"] for c in train_calls],
        [c["gold"]["level"] for c in train_calls],
        [c["scenario_id"] for c in train_calls],
    )
    assert report["train_accuracy"] > 0.7

    save_path = tmp_path / "b1.joblib"
    b1.save(save_path)
    loaded = B1TfidfSvmSystem.load(save_path)

    preds = []
    for c in test_calls[:20]:
        sug = loaded.predict(c["text_caller"])
        assert sug.system == "B1"
        assert sug.level in ("A", "B", "C", "D", "E")
        assert abs(sum(sug.probs.values()) - 1.0) < 0.02
        preds.append({
            "call_id": c["call_id"],
            "scenario_id": c["scenario_id"],
            "channel": c["channel"],
            "noise_level": c["noise_level"],
            "wer": c["wer"],
            "gold_level": c["gold"]["level"],
            "gold_needs_human": c["gold"]["needs_human"],
            "pred_level": sug.level,
            "confidence": sug.confidence,
            "handoff": sug.handoff,
            "latency_ms": sug.latency_ms,
            "text_caller": c["text_caller"],
        })

    m = score_predictions(preds)
    assert m["coverage"] == 1.0
    ece, _ = compute_ece([0.9, 0.9], [1, 0])
    assert abs(ece - 0.4) < 1e-4
