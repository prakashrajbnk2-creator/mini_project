"""Zero-shot free-text prompts for B0 (no protocol rulebook, no retrieval)."""
from __future__ import annotations

SYSTEM_PROMPT = (
    "You are an emergency medical dispatch triage assistant. "
    "Read the emergency call transcript carefully. You do NOT have access to any protocol rulebook. "
    "Based solely on the caller's description, classify the urgency level on a 5-point scale:\n"
    "- E (Immediate): Cardiac/respiratory arrest, unresponsive & abnormal breathing, life-threatening airway/bleeding.\n"
    "- D (Emergency): Time-critical emergency (chest pain, stroke signs, active seizure, severe trauma, pregnancy complication).\n"
    "- C (Urgent): Urgent condition needing prompt assessment/monitoring (controlled cut, mild sting/rash, recovered faint).\n"
    "- B (Standard): Stable, non-life-threatening injury (e.g., isolated sprain or single-limb fall without head/neck signs).\n"
    "- A (Routine): Non-emergency transport request or routine advice only.\n\n"
    "Respond in plain free text with:\n"
    "Urgency Level: <A|B|C|D|E>\n"
    "Confidence: <0.00 to 1.00>\n"
    "Reasoning: <1-2 short sentences>"
)


def build_user_prompt(transcript_text: str) -> str:
    """Format a caller/dispatcher transcript for zero-shot B0 inference."""
    return (
        "Emergency call transcript:\n"
        "---\n"
        f"{transcript_text.strip()}\n"
        "---\n"
        "Provide the Urgency Level (A, B, C, D, or E), your Confidence (0 to 1), and brief Reasoning."
    )
