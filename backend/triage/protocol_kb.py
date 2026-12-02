"""Read-only access to the India draft protocol knowledge base."""

import csv
import json
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[2]
INDIA_KB_DIR = PROJECT_ROOT / "protocol-kb-india" / "kb"

COMPLAINT_NAMES = {
    "ARR": "cardiac or respiratory arrest",
    "CP": "chest pain",
    "BR": "breathing problems",
    "STR": "stroke",
    "UNC": "unconscious or fainting",
    "SZ": "seizure",
    "BLD": "bleeding or trauma",
    "ALG": "allergic reaction",
    "ABD": "abdominal pain",
    "FALL": "fall",
    "OTH": "non-emergency or transport request",
}


class ProtocolKnowledgeBaseError(ValueError):
    """Raised when the local draft KB is incomplete or malformed."""


def _read_jsonl(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    with path.open(encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ProtocolKnowledgeBaseError(
                    f"Invalid JSON in {path.name}:{line_number}"
                ) from exc
            if not isinstance(row, dict):
                raise ProtocolKnowledgeBaseError(f"Expected an object in {path.name}:{line_number}")
            rows.append(row)
    return rows


def _read_sources(path: Path) -> dict[str, dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as handle:
        return {row["doc_id"]: row for row in csv.DictReader(handle)}


def _source_record(reference: dict[str, Any], sources: dict[str, dict[str, str]]) -> dict[str, Any]:
    doc_id = reference.get("doc_id")
    metadata = sources.get(doc_id)
    if metadata is None:
        raise ProtocolKnowledgeBaseError(f"Unknown source document {doc_id!r}")
    if metadata.get("licence_status", "").startswith("BLOCKED"):
        raise ProtocolKnowledgeBaseError(f"Blocked source {doc_id!r} cannot be served")
    return {
        **reference,
        "title": metadata.get("title", ""),
        "publisher": metadata.get("publisher", ""),
        "url": reference.get("url") or metadata.get("url", ""),
        "region": metadata.get("region", ""),
        "language": metadata.get("language", ""),
        "origin": metadata.get("origin", ""),
        "licence_status": metadata.get("licence_status", "unchecked"),
        "licence_notes": metadata.get("licence_notes", ""),
        "verification": metadata.get("verification", "unchecked"),
        "verification_note": metadata.get("verification_note", ""),
        "usable_for": metadata.get("usable_for", ""),
        "notes": metadata.get("notes", ""),
    }


def load_india_draft_rules(kb_dir: Path | None = None) -> list[dict[str, Any]]:
    """Load only rule records, joining their source and pre-arrival provenance."""
    directory = kb_dir or INDIA_KB_DIR
    try:
        raw_rules = _read_jsonl(directory / "rules.jsonl")
        pre_arrival_rows = _read_jsonl(directory / "pre_arrival.jsonl")
        sources = _read_sources(directory / "SOURCES.csv")
    except (OSError, KeyError, csv.Error) as exc:
        raise ProtocolKnowledgeBaseError("India draft KB files could not be read") from exc

    pre_arrival = {row.get("pai_id"): row for row in pre_arrival_rows}
    result: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    for raw in raw_rules:
        rule_id = raw.get("rule_id")
        if not rule_id or rule_id in seen_ids:
            raise ProtocolKnowledgeBaseError("India draft KB has a missing or duplicate rule ID")
        if raw.get("region") != "IN" or raw.get("status") != "draft":
            raise ProtocolKnowledgeBaseError(f"{rule_id} is not an India draft rule")
        seen_ids.add(rule_id)

        complaint_id = raw.get("complaint_id")
        complaint = COMPLAINT_NAMES.get(complaint_id)
        if complaint is None:
            raise ProtocolKnowledgeBaseError(f"{rule_id} has unknown complaint {complaint_id!r}")

        primary_source = _source_record(raw.get("source", {}), sources)
        evidence = [
            {**entry, "source": _source_record(entry, sources)} for entry in raw.get("evidence", [])
        ]
        pai_records = []
        for pai_id in raw.get("pre_arrival_ids", []):
            pai = pre_arrival.get(pai_id)
            if pai is None:
                raise ProtocolKnowledgeBaseError(f"{rule_id} refers to missing {pai_id}")
            pai_records.append(
                {
                    **pai,
                    "todo": pai.get("todo", []),
                    "source": _source_record(pai.get("source", {}), sources),
                }
            )

        result.append(
            {
                "is_india_protocol": True,
                "rule_id": rule_id,
                "complaint_id": complaint_id,
                "complaint": complaint,
                "level": raw["level"],
                "title": raw["title"],
                "paraphrase": " · ".join(raw.get("conditions", [])),
                "conditions": raw.get("conditions", []),
                "conditions_logic": raw.get("conditions_logic", "all"),
                "key_questions": raw.get("key_questions", []),
                "red_flags": raw.get("red_flags", []),
                "response": raw.get("response", ""),
                "pre_arrival": " · ".join(
                    step for pai in pai_records for step in pai.get("steps", [])
                ),
                "pre_arrival_ids": raw.get("pre_arrival_ids", []),
                "pre_arrival_details": pai_records,
                "source": (
                    f"{primary_source['title']} · {primary_source.get('section', '')} "
                    f"p. {primary_source.get('page', '')}"
                ).strip(),
                "protocol_source": primary_source,
                "evidence": evidence,
                "reviewed_by": raw.get("reviewed_by"),
                "reviewed_on": raw.get("reviewed_on"),
                "review_status": raw.get("status", "draft"),
                "version": raw.get("kb_version", "v1.0-draft"),
                "state": "draft",
                "region": "IN",
                "nas_category": raw.get("nas_category", ""),
                "level_tier": raw.get("level_tier", {}),
                "level_within_tier": raw.get("level_within_tier", ""),
                "escalate_to_rule_ids": raw.get("escalate_to_rule_ids", []),
                "todo": raw.get("todo", []),
            }
        )

    return result


def get_india_draft_rule(rule_id: str, kb_dir: Path | None = None) -> dict[str, Any] | None:
    return next((row for row in load_india_draft_rules(kb_dir) if row["rule_id"] == rule_id), None)
