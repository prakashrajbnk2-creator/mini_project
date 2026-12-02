"""Common schemas, cost matrix, and evaluation helpers for CLARION B0 & B1."""
from __future__ import annotations

import re
from dataclasses import dataclass, field, asdict
from typing import Any, Literal

Level = Literal["A", "B", "C", "D", "E"]
LEVELS: tuple[Level, ...] = ("A", "B", "C", "D", "E")
LEVEL_RANK: dict[str, int] = {lv: i for i, lv in enumerate(LEVELS)}

LEVEL_META: dict[str, dict[str, str]] = {
    "A": {"word": "Routine", "hint": "Non-emergency / transport or advice only"},
    "B": {"word": "Standard", "hint": "Stable, standard response, rarely life-threatening"},
    "C": {"word": "Urgent", "hint": "Urgent, needs monitoring and early transfer"},
    "D": {"word": "Emergency", "hint": "Time-critical emergency, ALS crew"},
    "E": {"word": "Immediate", "hint": "Cardiac/respiratory arrest or imminent death"},
}

# Asymmetric 5x5 cost matrix from CLARION Review-1 & src/lib/types.ts.
# Rows = true gold level, Columns = predicted level.
# Under-triage (predicting lower urgency than gold) costs 5x per rank step.
DEFAULT_COST_MATRIX: dict[str, dict[str, float]] = {
    "A": {"A": 0.0, "B": 1.0, "C": 2.0, "D": 3.0, "E": 4.0},
    "B": {"A": 5.0, "B": 0.0, "C": 1.0, "D": 2.0, "E": 3.0},
    "C": {"A": 10.0, "B": 5.0, "C": 0.0, "D": 1.0, "E": 2.0},
    "D": {"A": 15.0, "B": 10.0, "C": 5.0, "D": 0.0, "E": 1.0},
    "E": {"A": 20.0, "B": 15.0, "C": 10.0, "D": 5.0, "E": 0.0},
}


def triage_direction(predicted: str, gold: str) -> Literal["match", "under", "over"]:
    """Compare predicted level with gold level."""
    p = LEVEL_RANK[predicted]
    g = LEVEL_RANK[gold]
    if p == g:
        return "match"
    return "under" if p < g else "over"


def is_severe_miss(predicted: str, gold: str) -> bool:
    """True when gold is D or E (high urgency) and predicted is A or B (low urgency)."""
    return LEVEL_RANK[gold] >= LEVEL_RANK["D"] and LEVEL_RANK[predicted] <= LEVEL_RANK["B"]


def pair_cost(predicted: str, gold: str, matrix: dict[str, dict[str, float]] = DEFAULT_COST_MATRIX) -> float:
    """Cost of predicting `predicted` when true level is `gold`."""
    return float(matrix[gold][predicted])


def expected_costs(
    probs: dict[str, float],
    matrix: dict[str, dict[str, float]] = DEFAULT_COST_MATRIX,
) -> dict[str, float]:
    """Expected cost of answering each level k given probability distribution over true levels j."""
    out: dict[str, float] = {}
    for k in LEVELS:
        total = sum(float(probs.get(j, 0.0)) * matrix[j][k] for j in LEVELS)
        out[k] = round(total, 3)
    return out


def compute_wer(reference: str, hypothesis: str) -> float:
    """Compute Word Error Rate on punctuation-normalized lowercased words."""
    clean_ref = re.sub(r"[^a-z0-9\s]", " ", reference.lower())
    clean_hyp = re.sub(r"[^a-z0-9\s]", " ", hypothesis.lower())
    ref_words = clean_ref.split()
    hyp_words = clean_hyp.split()
    if not ref_words:
        return 0.0 if not hyp_words else 1.0
    n, m = len(ref_words), len(hyp_words)
    dp = list(range(m + 1))
    for i in range(1, n + 1):
        prev = dp[0]
        dp[0] = i
        for j in range(1, m + 1):
            cur = dp[j]
            if ref_words[i - 1] == hyp_words[j - 1]:
                dp[j] = prev
            else:
                dp[j] = 1 + min(prev, dp[j], dp[j - 1])
            prev = cur
    return round(dp[m] / n, 4)


@dataclass
class AiSuggestion:
    """Canonical suggestion payload matching src/lib/types.ts & INTEGRATION.md."""

    system: Literal["B0", "B1", "B2", "B3"]
    model_version: str
    latency_ms: float
    level: str | None
    rule_id: str | None
    confidence: float
    probs: dict[str, float]
    channel: Literal["clean", "noisy"]
    noise_level: int
    wer: float | None
    handoff: bool
    reason_codes: list[str] = field(default_factory=list)
    red_flag_phrases: list[str] = field(default_factory=list)
    citation: dict[str, Any] | None = None
    costs: dict[str, float] | None = None
    abstain_threshold: float = 1.5
    note: str | None = None
    reasoning: list[str] = field(default_factory=list)
    raw_output: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
