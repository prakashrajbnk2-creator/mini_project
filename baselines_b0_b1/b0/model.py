"""B0 Zero-Shot LLM Triage System (no knowledge base, no citation check, no hand-off)."""
from __future__ import annotations

import re
import time

from common.schema import LEVELS, AiSuggestion, expected_costs
from .llm_clients import LLMBackend, create_b0_backend

LEVEL_RE = re.compile(r"(?:urgency\s*level|level)\s*[:\-]\s*([A-E])\b", re.IGNORECASE)
STANDALONE_LEVEL_RE = re.compile(r"\b([A-E])\b")
CONF_RE = re.compile(r"confidence\s*[:\-]\s*(0?\.\d+|1(?:\.0+)?|\d{1,3}\s*%)", re.IGNORECASE)
REASON_RE = re.compile(r"reasoning\s*[:\-]\s*(.+)", re.IGNORECASE | re.DOTALL)


def parse_b0_freetext(raw: str) -> tuple[str, float, list[str]]:
    """Parse free-text LLM output into (level, stated_confidence, reasoning_lines)."""
    m_lvl = LEVEL_RE.search(raw)
    if m_lvl:
        level = m_lvl.group(1).upper()
    else:
        m_any = STANDALONE_LEVEL_RE.search(raw)
        level = m_any.group(1).upper() if m_any else "C"

    conf = 0.85
    m_conf = CONF_RE.search(raw)
    if m_conf:
        val = m_conf.group(1).strip()
        if val.endswith("%"):
            conf = float(val[:-1].strip()) / 100.0
        else:
            conf = float(val)
    conf = max(0.05, min(0.99, round(conf, 4)))

    m_reason = REASON_RE.search(raw)
    reasoning = [m_reason.group(1).strip().splitlines()[0]] if m_reason else [raw.strip().splitlines()[0][:180]]
    return level, conf, reasoning


def _pseudo_probs_from_stated(level: str, confidence: float) -> dict[str, float]:
    """Spread remaining probability mass over adjacent levels (uncalibrated)."""
    idx = LEVELS.index(level)
    raw = {}
    rem = max(0.0, 1.0 - confidence)
    for i, lv in enumerate(LEVELS):
        raw[lv] = confidence if i == idx else rem / (2 ** abs(i - idx))
    total = sum(raw.values()) or 1.0
    return {lv: round(raw[lv] / total, 4) for lv in LEVELS}


class B0ZeroShotSystem:
    """B0: Zero-shot LLM with no protocol KB, no citation check, and no abstention."""

    model_version = "b0-zeroshot-1.2"

    def __init__(self, backend: LLMBackend | None = None, provider: str | None = None, model: str | None = None) -> None:
        self.backend = backend or create_b0_backend(provider=provider, model=model)

    def predict(
        self,
        transcript_text: str,
        *,
        channel: str = "clean",
        noise_level: int = 0,
        wer: float | None = None,
    ) -> AiSuggestion:
        t0 = time.perf_counter()
        raw = self.backend.generate(transcript_text)
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        level, conf, reasoning = parse_b0_freetext(raw)
        probs = _pseudo_probs_from_stated(level, conf)
        costs = expected_costs(probs)

        return AiSuggestion(
            system="B0",
            model_version=f"{self.model_version} ({self.backend.name})",
            latency_ms=latency_ms,
            level=level,
            rule_id=None,
            confidence=conf,
            probs=probs,
            channel="noisy" if channel == "noisy" else "clean",
            noise_level=noise_level,
            wer=wer,
            handoff=False,
            reason_codes=[],
            red_flag_phrases=[],
            citation=None,
            costs=costs,
            abstain_threshold=1.5,
            note="Zero-shot plain AI (no rulebook, no citation verification, uncalibrated confidence).",
            reasoning=reasoning,
            raw_output=raw,
        )
