"""Interactive CLI to compare B0 (Zero-Shot LLM) and B1 (TF-IDF + SVM) on any transcript."""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from b0.model import B0ZeroShotSystem
from b1.model import B1TfidfSvmSystem

MODEL_PATH = ROOT / "artifacts" / "b1_tfidf_svm.joblib"


def main() -> None:
    ap = argparse.ArgumentParser(description="Run B0 & B1 triage prediction on a caller transcript.")
    ap.add_argument("text", nargs="?", help="Caller transcript text")
    ap.add_argument("--provider", default=None, help="Optional B0 LLM provider (local_zeroshot, gemini, openai, groq, ollama)")
    args = ap.parse_args()

    b0 = B0ZeroShotSystem(provider=args.provider)
    b1 = B1TfidfSvmSystem.load(MODEL_PATH)

    if args.text:
        samples = [args.text]
    else:
        samples = [
            "My father has severe chest pain and cold sweat, cannot finish a sentence.",
            "My dad fell on the floor, not answering and not breathing properly.",
            "We need a patient transport ambulance to take my grandmother home after discharge, she is awake and breathing normally.",
            "hart atack my dad on the flor not respondin only gasp ing",
        ]

    for txt in samples:
        s0 = b0.predict(txt)
        s1 = b1.predict(txt)
        print("=" * 72)
        print(f"INPUT: {txt}")
        print(json.dumps({
            "B0": {"level": s0.level, "confidence": s0.confidence, "costs": s0.costs, "reasoning": s0.reasoning},
            "B1": {"level": s1.level, "confidence": s1.confidence, "probs": s1.probs, "costs": s1.costs},
        }, indent=2))


if __name__ == "__main__":
    main()
