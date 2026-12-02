"""Pluggable LLM clients for B0 plus an offline zero-shot plain-AI baseline.

Supports:
- local_zeroshot (default when no API key is configured; zero-shot general urgency heuristics, no KB)
- gemini (Google Gemini REST API via GEMINI_API_KEY)
- openai (OpenAI / OpenAI-compatible APIs via OPENAI_API_KEY + optional OPENAI_BASE_URL)
- groq (Groq OpenAI-compatible API via GROQ_API_KEY)
- ollama (local Ollama server via OLLAMA_HOST)
"""
from __future__ import annotations

import os
import re
from typing import Protocol

import requests

from .prompts import SYSTEM_PROMPT, build_user_prompt


class LLMBackend(Protocol):
    name: str

    def generate(self, transcript_text: str) -> str:
        ...


class OpenAICompatibleBackend:
    """Client for OpenAI, Groq, or any OpenAI-compatible chat completions endpoint."""

    def __init__(
        self,
        api_key: str,
        model: str = "gpt-4o-mini",
        base_url: str = "https://api.openai.com/v1",
        provider_name: str = "openai",
        timeout_s: float = 30.0,
    ) -> None:
        self.api_key = api_key
        self.model = model
        self.base_url = base_url.rstrip("/")
        self.name = f"{provider_name}:{model}"
        self.timeout_s = timeout_s

    def generate(self, transcript_text: str) -> str:
        resp = requests.post(
            f"{self.base_url}/chat/completions",
            headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"},
            json={
                "model": self.model,
                "temperature": 0.0,
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": build_user_prompt(transcript_text)},
                ],
            },
            timeout=self.timeout_s,
        )
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"]


class GeminiBackend:
    """Client for Google Gemini generateContent REST API."""

    def __init__(
        self,
        api_key: str,
        model: str = "gemini-2.5-flash",
        timeout_s: float = 30.0,
    ) -> None:
        self.api_key = api_key
        self.model = model
        self.name = f"gemini:{model}"
        self.timeout_s = timeout_s

    def generate(self, transcript_text: str) -> str:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model}:generateContent?key={self.api_key}"
        )
        resp = requests.post(
            url,
            json={
                "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                "contents": [{"parts": [{"text": build_user_prompt(transcript_text)}]}],
                "generationConfig": {"temperature": 0.0},
            },
            timeout=self.timeout_s,
        )
        resp.raise_for_status()
        data = resp.json()
        return data["candidates"][0]["content"]["parts"][0]["text"]


class OllamaBackend:
    """Client for local Ollama server."""

    def __init__(
        self,
        model: str = "llama3.1:8b",
        host: str = "http://localhost:11434",
        timeout_s: float = 45.0,
    ) -> None:
        self.model = model
        self.host = host.rstrip("/")
        self.name = f"ollama:{model}"
        self.timeout_s = timeout_s

    def generate(self, transcript_text: str) -> str:
        resp = requests.post(
            f"{self.host}/api/chat",
            json={
                "model": self.model,
                "stream": False,
                "options": {"temperature": 0.0},
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": build_user_prompt(transcript_text)},
                ],
            },
            timeout=self.timeout_s,
        )
        resp.raise_for_status()
        data = resp.json()
        return data["message"]["content"]


class LocalZeroShotBaselineBackend:
    """Offline zero-shot plain-AI baseline (no rulebook, no training data).

    Simulates an uncalibrated general-purpose LLM answering from surface urgency cues:
    - No MPDS/NELS/NAS rulebook lookup or citation verification.
    - Suffers from documented LLM issues in CLARION Review-1:
      1. Overconfidence: states 0.86-0.96 confidence even on ambiguous or noisy calls.
      2. No negation/rulebook nuance: misses regional tier distinctions (e.g., >4.5h stroke,
         controlled cut vs spurting bleed, isolated limb slip vs spinal fall) and confuses
         panicked wording ("hurried", "please fast") with higher/lower acuity.
      3. ASR sensitivity: exact-word surface heuristics degrade under ASR typos.
    """

    name = "local-zeroshot-plain-v1"

    def generate(self, transcript_text: str) -> str:
        # Analyze only caller lines if structured, else full text
        caller_lines = [
            ln.split(":", 1)[1].strip()
            for ln in transcript_text.splitlines()
            if ln.lower().startswith("caller:")
        ]
        text = " ".join(caller_lines) if caller_lines else transcript_text
        t = re.sub(r"\s+", " ", text.lower())

        # Broad surface cue checks (intentionally NO fuzzy matching, NO rulebook IDs)
        has_arrest = any(
            p in t
            for p in (
                "not breathing",
                "stopped breathing",
                "only gasping",
                "no pulse",
                "blue lips",
                "lips are blue",
                "pulled out",
                "drowned",
            )
        )
        has_unresponsive = any(
            p in t
            for p in (
                "not responding",
                "not answering",
                "unresponsive",
                "not waking up",
                "won't wake up",
                "unconscious",
            )
        )
        has_anaphylaxis = (
            ("swollen" in t or "swelling" in t)
            and any(w in t for w in ("lips", "tongue", "face", "throat"))
            and any(w in t for w in ("breathing", "breathe", "swallow"))
        )
        has_massive_bleed = any(
            p in t for p in ("spurting", "will not stop", "pouring out", "soaking", "heavily")
        ) and "bleed" in t

        has_chest = any(p in t for p in ("chest pain", "heart attack", "tightness in the chest", "pressure in chest"))
        has_stroke = any(p in t for p in ("face droop", "crooked", "slurred", "paralysis", "one side"))
        has_seizure = any(p in t for p in ("seizure", "fits", "convulsion", "jerking", "shaking"))
        has_pregnancy_emerg = "pregnant" in t and any(w in t for w in ("bleeding", "fit", "seizure", "pain"))
        has_vomit_blood = "vomiting blood" in t or "threw up blood" in t or "vomited blood" in t
        has_spine_fall = ("fell from" in t or "road crash" in t or "accident" in t) and any(
            w in t for w in ("neck", "back", "numb", "cannot move", "vomiting", "cut off", "bone")
        )
        has_breathless = any(p in t for p in ("breathless", "struggling to breathe", "stridor", "wheezing", "noisy breathing"))

        has_recovered_faint = any(p in t for p in ("fainted", "blacked out", "passed out")) and any(
            p in t for p in ("now awake", "talking fine", "talking normally", "fully awake", "woke up")
        )
        has_controlled_cut = ("cut" in t or "bleeding" in t) and any(
            p in t for p in ("stopped", "under control", "controlled")
        )
        has_local_sting = ("sting" in t or "stung" in t or "hives" in t or "rash" in t) and (
            "breathing" in t and ("normal" in t or "fine" in t or "easily" in t)
        )
        has_limb_fall = ("slipped" in t or "twisted" in t or "fell" in t) and any(
            w in t for w in ("ankle", "wrist", "knee", "one leg", "one arm", "sprained")
        )
        has_transport = any(
            p in t
            for p in (
                "transport",
                "discharge",
                "dialysis",
                "appointment",
                "advice",
                "routine transfer",
                "shift my",
                "take him home",
            )
        )

        # Typical plain-LLM biases without a rulebook:
        # - Sometimes treats "unconscious + breathing normal" as E (over-triage) or "fainted + awake" as D
        # - Sometimes under-triages atypical wording / pregnant headache / >4.5h stroke / ambiguous falls
        # - States overly high confidence (~0.88 - 0.95)
        if has_arrest or has_anaphylaxis or has_massive_bleed:
            level = "E"
            conf = 0.95
            reason = "Caller reports immediate life-threatening airway, breathing, arrest, or uncontrolled bleeding signs."
        elif has_unresponsive and ("breathing" in t and "normal" in t):
            # Without a protocol rulebook, plain AI frequently confuses unresponsive-but-breathing (D) with arrest (E)
            level = "E"
            conf = 0.91
            reason = "Patient is unresponsive, which appears immediately life-threatening."
        elif has_unresponsive:
            level = "E"
            conf = 0.92
            reason = "Caller describes an unresponsive patient."
        elif has_chest and ("collapsed" in t or "fainted" in t):
            level = "E"
            conf = 0.94
            reason = "Chest pain with collapse suggests potential cardiac arrest."
        elif has_chest or has_stroke or has_pregnancy_emerg or has_vomit_blood or has_spine_fall or has_breathless:
            level = "D"
            conf = 0.90
            reason = "Caller reports acute emergency symptoms requiring urgent advanced ambulance dispatch."
        elif has_seizure and "stopped" in t:
            # Plain LLM without NELS rulebook often downgrades post-ictal drowsiness from D to C
            level = "C"
            conf = 0.88
            reason = "Seizure has stopped and patient is breathing, suggesting urgent rather than emergency response."
        elif has_seizure:
            level = "D"
            conf = 0.91
            reason = "Active seizure reported by caller."
        elif has_controlled_cut or has_local_sting or has_recovered_faint:
            level = "C"
            conf = 0.87
            reason = "Symptoms appear urgent but patient is awake and breathing normally."
        elif has_limb_fall:
            # Without rulebook, plain AI often mistakes limb pain/fall for routine B or C
            level = "B" if "no head" in t else "C"
            conf = 0.86
            reason = "Isolated limb injury after a slip with patient alert."
        elif has_transport:
            level = "A"
            conf = 0.93
            reason = "Caller is asking for scheduled transport or routine advice with a stable patient."
        else:
            # Noisy/ambiguous fallback: plain AI tends to guess C with unwarranted high confidence
            level = "C"
            conf = 0.84
            reason = "Symptoms are partially unclear from the transcript; assigning urgent priority."

        return f"Urgency Level: {level}\nConfidence: {conf:.2f}\nReasoning: {reason}"


def create_b0_backend(provider: str | None = None, model: str | None = None) -> LLMBackend:
    """Instantiate a B0 backend from explicit args or environment variables."""
    prov = (provider or os.getenv("LLM_PROVIDER", "")).strip().lower()

    if not prov:
        if os.getenv("GEMINI_API_KEY"):
            prov = "gemini"
        elif os.getenv("GROQ_API_KEY"):
            prov = "groq"
        elif os.getenv("OPENAI_API_KEY"):
            prov = "openai"
        else:
            prov = "local_zeroshot"

    if prov == "gemini":
        key = os.environ["GEMINI_API_KEY"]
        return GeminiBackend(api_key=key, model=model or os.getenv("B0_MODEL", "gemini-2.5-flash"))
    if prov == "groq":
        key = os.environ["GROQ_API_KEY"]
        return OpenAICompatibleBackend(
            api_key=key,
            model=model or os.getenv("B0_MODEL", "llama-3.1-8b-instant"),
            base_url="https://api.groq.com/openai/v1",
            provider_name="groq",
        )
    if prov == "openai":
        key = os.environ["OPENAI_API_KEY"]
        return OpenAICompatibleBackend(
            api_key=key,
            model=model or os.getenv("B0_MODEL", "gpt-4o-mini"),
            base_url=os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1"),
            provider_name="openai",
        )
    if prov == "ollama":
        return OllamaBackend(
            model=model or os.getenv("B0_MODEL", "llama3.1:8b"),
            host=os.getenv("OLLAMA_HOST", "http://localhost:11434"),
        )
    return LocalZeroShotBaselineBackend()
