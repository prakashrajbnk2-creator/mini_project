"""Generate simulated en-IN clean and ASR-noisy calls from protocol-kb-india scenario cards."""
from __future__ import annotations

import collections
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from common.data_loader import SIMULATED_CALLS_PATH, generate_all_calls


def main() -> None:
    records = generate_all_calls(seed=42)
    SIMULATED_CALLS_PATH.parent.mkdir(parents=True, exist_ok=True)
    with SIMULATED_CALLS_PATH.open("w", encoding="utf-8") as fh:
        for row in records:
            fh.write(json.dumps(row, ensure_ascii=False) + "\n")

    by_split = collections.Counter(r["split"] for r in records)
    by_channel = collections.Counter((r["split"], r["channel"]) for r in records)
    wer_by_noise: dict[int, list[float]] = {1: [], 2: [], 3: []}
    for r in records:
        if r["noise_level"] in wer_by_noise:
            wer_by_noise[r["noise_level"]].append(r["wer"])

    avg_wer = {nl: round(sum(vals) / len(vals), 4) for nl, vals in wer_by_noise.items()}
    summary = {
        "total_calls": len(records),
        "scenarios": len({r["scenario_id"] for r in records}),
        "by_split": dict(by_split),
        "by_split_channel": {f"{s}_{c}": n for (s, c), n in by_channel.items()},
        "mean_wer_by_noise_level": avg_wer,
        "output_path": str(SIMULATED_CALLS_PATH),
    }
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
