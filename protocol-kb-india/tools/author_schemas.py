"""Writes JSON Schemas into schemas/. Every record carries region."""
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
LV = {"type": "string", "enum": ["A", "B", "C", "D", "E"]}
SRC = {"type": "object", "required": ["doc_id", "section", "page", "url", "licence"],
       "properties": {k: {"type": "string", "minLength": 1} for k in ["doc_id", "section", "page", "url", "licence"]}}
EVID = {"type": "object", "required": ["doc_id", "page", "section", "supports", "summary"],
        "properties": {"doc_id": {"type": "string"}, "page": {"type": "string", "minLength": 1}, "section": {"type": "string"},
                       "supports": {"type": "array", "minItems": 1, "items": {"enum": ["conditions", "response", "pre_arrival", "level_tier", "red_flags"]}},
                       "summary": {"type": "string", "minLength": 10}}}
rule = {"$schema": "https://json-schema.org/draft/2020-12/schema", "title": "Rule", "type": "object",
  "required": ["rule_id", "complaint_id", "level", "region", "nas_category", "level_tier", "level_within_tier", "title", "conditions", "conditions_logic",
               "key_questions", "response", "pre_arrival_ids", "red_flags", "escalate_to_rule_ids", "keywords", "negative_context", "nemsis_tag",
               "source", "evidence", "status", "reviewed_by", "reviewed_on"],
  "properties": {
    "rule_id": {"type": "string", "pattern": "^[A-Z]+-[A-E]-\\d{2}$"}, "complaint_id": {"type": "string"}, "level": LV, "region": {"const": "IN"},
    "nas_category": {"type": "string"}, "nas_category_alt": {"type": ["string", "null"]},
    "level_tier": {"type": "object", "required": ["nas_tier", "basis"], "properties": {"nas_tier": {"enum": [1, 2, 3]}, "basis": {"type": "string", "minLength": 5}}},
    "level_within_tier": {"type": "string"},
    "title": {"type": "string", "minLength": 3}, "conditions": {"type": "array", "minItems": 1, "items": {"type": "string"}},
    "conditions_logic": {"enum": ["all", "any"]}, "key_questions": {"type": "array", "minItems": 1, "items": {"type": "string"}},
    "response": {"type": "string", "minLength": 3}, "pre_arrival_ids": {"type": "array", "items": {"type": "string"}},
    "red_flags": {"type": "array", "items": {"type": "string"}}, "escalate_to_rule_ids": {"type": "array", "items": {"type": "string"}},
    "keywords": {"type": "array", "items": {"type": "string"}}, "negative_context": {"type": "array", "items": {"type": "string"}},
    "nemsis_tag": {"type": "string"}, "source": SRC, "evidence": {"type": "array", "minItems": 2, "items": EVID},
    "todo": {"type": "array", "items": {"type": "string"}}, "kb_version": {"type": "string"},
    "status": {"enum": ["draft", "reviewed"]}, "reviewed_by": {"type": ["string", "null"]}, "reviewed_on": {"type": ["string", "null"]}}}
pai = {"$schema": "https://json-schema.org/draft/2020-12/schema", "title": "PreArrival", "type": "object",
  "required": ["pai_id", "applies_when", "steps", "screening_questions", "source", "status", "region"],
  "properties": {"pai_id": {"type": "string", "pattern": "^PAI-[A-Z-]+$"}, "applies_when": {"type": "string"}, "region": {"const": "IN"},
    "steps": {"type": "array", "items": {"type": "string"}}, "screening_questions": {"type": "array", "items": {"type": "string"}},
    "source": SRC, "todo": {"type": "array", "items": {"type": "string"}}, "status": {"enum": ["draft", "needs_source", "reviewed"]}}}
lex = {"$schema": "https://json-schema.org/draft/2020-12/schema", "title": "LexiconRow", "type": "object",
  "required": ["term", "language", "register", "concept_id", "candidate_complaints", "needs_disambiguation", "negation_sensitive",
               "native_review_required", "checked_by", "phrase_origin", "region", "source"],
  "properties": {"term": {"type": "string", "minLength": 2}, "language": {"enum": ["en-IN", "hi-Latn", "kn-Latn"]},
    "register": {"enum": ["lay", "clinical", "slang", "asr_variant"]}, "concept_id": {"type": "string"}, "region": {"const": "IN"},
    "candidate_complaints": {"type": "array", "minItems": 1, "items": {"type": "object", "required": ["complaint_id", "prior"],
        "properties": {"complaint_id": {"type": "string"}, "prior": {"type": "number", "minimum": 0, "maximum": 1}}}},
    "needs_disambiguation": {"type": "boolean"}, "negation_sensitive": {"type": "boolean"}, "native_review_required": {"type": "boolean"},
    "checked_by": {"type": "string"}, "phrase_origin": {"type": "string"}, "source": {"type": "string"}}}
comp = {"$schema": "https://json-schema.org/draft/2020-12/schema", "title": "Complaint", "type": "object",
  "required": ["complaint_id", "name", "prefix", "nemsis_tag", "in_scope_v1", "region"],
  "properties": {"complaint_id": {"type": "string"}, "name": {"type": "string"}, "prefix": {"type": "string"}, "region": {"const": "IN"},
    "nemsis_tag": {"type": "object", "required": ["element", "code", "label", "verified"]}, "in_scope_v1": {"type": "boolean"}}}
for n, s in [("rule", rule), ("pre_arrival", pai), ("lexicon_row", lex), ("complaint", comp)]:
    (ROOT / "schemas" / f"{n}.schema.json").write_text(json.dumps(s, indent=2))
print("schemas written")
