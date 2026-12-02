"""Train the B1 TF-IDF + SVM model on dev + calibration splits (test strictly held out)."""
from __future__ import annotations

import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from b1.model import B1TfidfSvmSystem
from common.data_loader import SIMULATED_CALLS_PATH, load_simulated_calls

MODEL_PATH = ROOT / "artifacts" / "b1_tfidf_svm.joblib"
REPORT_PATH = ROOT / "artifacts" / "b1_training_report.json"


def main() -> None:
    if not SIMULATED_CALLS_PATH.exists():
        raise FileNotFoundError(
            f"Dataset not found at {SIMULATED_CALLS_PATH}. Run scripts/generate_dataset.py first."
        )

    calls = load_simulated_calls()
    train_calls = [c for c in calls if c["split"] in ("dev", "calibration")]
    test_calls = [c for c in calls if c["split"] == "test"]

    # Scenario-level leak guard
    train_scenarios = {c["scenario_id"] for c in train_calls}
    test_scenarios = {c["scenario_id"] for c in test_calls}
    overlap = train_scenarios & test_scenarios
    assert not overlap, f"Scenario leakage detected: {sorted(overlap)[:5]}"

    texts = [c["text_caller"] for c in train_calls]
    labels = [c["gold"]["level"] for c in train_calls]
    groups = [c["scenario_id"] for c in train_calls]

    model = B1TfidfSvmSystem()
    report = model.fit(texts, labels, groups)
    model.save(MODEL_PATH)

    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print("B1 Training Complete:")
    print(json.dumps({k: v for k, v in report.items() if k != "top_features_per_level"}, indent=2))
    print(f"Saved model to: {MODEL_PATH}")


if __name__ == "__main__":
    main()
