"""Build build/kb_v1.0-draft.sqlite and build/kb_export.json from kb/. Draft only: freezing needs `validate.py --freeze` to pass."""
import hashlib, json, pathlib, sqlite3, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from validate import load_all, validate

SCHEMA = """
CREATE TABLE sources(doc_id TEXT PRIMARY KEY, title, publisher, url, region, language, origin, licence_status, licence_notes, verification, verification_note, usable_for, notes);
CREATE TABLE kb_versions(version TEXT PRIMARY KEY, status TEXT, region TEXT, content_sha256 TEXT, rules_total INT, rules_reviewed INT, pending_rules INT, label TEXT);
CREATE TABLE complaints(complaint_id TEXT PRIMARY KEY, name, prefix, nemsis_code, nemsis_label, nemsis_verified INT, in_scope_v1 INT, region);
CREATE TABLE rules(rule_id TEXT, kb_version TEXT, complaint_id TEXT, level TEXT, nas_tier INT, level_basis TEXT, level_within_tier TEXT, nas_category TEXT, title TEXT,
  conditions TEXT, conditions_logic TEXT, key_questions TEXT, response TEXT, pre_arrival_ids TEXT, red_flags TEXT, escalate_to TEXT, keywords TEXT, negative_context TEXT,
  nemsis_code TEXT, source_doc_id TEXT, source_section TEXT, source_page TEXT, evidence TEXT, todo TEXT, status TEXT, reviewed_by TEXT, reviewed_on TEXT, PRIMARY KEY(rule_id, kb_version));
CREATE TABLE pending_rules(rule_id TEXT PRIMARY KEY, title, why_pending, unblock_with);
CREATE TABLE pre_arrival(pai_id TEXT PRIMARY KEY, applies_when, steps TEXT, screening_questions TEXT, source_doc_id, source_page, todo TEXT, status);
CREATE TABLE red_flags(scope TEXT, phrase TEXT, source TEXT);
CREATE TABLE lexicon(term, language, register, concept_id, candidate_complaints TEXT, needs_disambiguation INT, negation_sensitive INT, native_review_required INT, checked_by TEXT, phrase_origin TEXT, region);
CREATE TABLE rule_reviews(rule_id TEXT, kb_version TEXT, reviewer TEXT, reviewed_on TEXT, note TEXT);
"""

def main():
    d = load_all()
    errs, _ = validate(d)
    if errs:
        print("validation errors; not building"); sys.exit(1)
    canon = json.dumps({k: d[k] for k in ("rules", "pai", "complaints", "red_flags", "sources", "pending")}, sort_keys=True, ensure_ascii=False)
    sha = hashlib.sha256(canon.encode()).hexdigest()
    out = ROOT / "build"; out.mkdir(exist_ok=True)
    db = out / "kb_v1.0-draft.sqlite"
    if db.exists():
        db.unlink()
    c = sqlite3.connect(db); c.executescript(SCHEMA)
    reviewed = sum(1 for r in d["rules"] if r["reviewed_by"])
    label = "NOT CLINICALLY VALIDATED" if reviewed < len(d["rules"]) else "clinician reviewed"
    c.execute("INSERT INTO kb_versions VALUES(?,?,?,?,?,?,?,?)", ("v1.0-draft", "draft", "IN", sha, len(d["rules"]), reviewed, len(d["pending"]), label))
    for s in d["sources"].values():
        c.execute("INSERT INTO sources VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)", tuple(s[k] for k in ("doc_id", "title", "publisher", "url", "region", "language", "origin", "licence_status", "licence_notes", "verification", "verification_note", "usable_for", "notes")))
    for x in d["complaints"]:
        t = x["nemsis_tag"]
        c.execute("INSERT INTO complaints VALUES(?,?,?,?,?,?,?,?)", (x["complaint_id"], x["name"], x["prefix"], t["code"], t["label"], int(t["verified"]), int(x["in_scope_v1"]), "IN"))
    J = lambda v: json.dumps(v, ensure_ascii=False)
    for r in d["rules"]:
        c.execute("INSERT INTO rules VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", (
            r["rule_id"], "v1.0-draft", r["complaint_id"], r["level"], r["level_tier"]["nas_tier"], r["level_tier"]["basis"], r["level_within_tier"], r["nas_category"], r["title"],
            J(r["conditions"]), r["conditions_logic"], J(r["key_questions"]), r["response"], J(r["pre_arrival_ids"]), J(r["red_flags"]), J(r["escalate_to_rule_ids"]),
            J(r["keywords"]), J(r["negative_context"]), r["nemsis_tag"], r["source"]["doc_id"], r["source"]["section"], r["source"]["page"], J(r["evidence"]), J(r["todo"]),
            r["status"], r["reviewed_by"], r["reviewed_on"]))
    for p in d["pending"]:
        c.execute("INSERT INTO pending_rules VALUES(?,?,?,?)", (p["rule_id"], p["title"], p["why_pending"], p["unblock_with"]))
    for p in d["pai"]:
        c.execute("INSERT INTO pre_arrival VALUES(?,?,?,?,?,?,?,?)", (p["pai_id"], p["applies_when"], J(p["steps"]), J(p["screening_questions"]), p["source"]["doc_id"], p["source"]["page"], J(p.get("todo", [])), p["status"]))
    for x in d["red_flags"]["global"]:
        c.execute("INSERT INTO red_flags VALUES('global',?,?)", (x["phrase"], x["source"]))
    for k, v in d["red_flags"]["by_complaint"].items():
        for x in v:
            c.execute("INSERT INTO red_flags VALUES(?,?,?)", (k, x["phrase"], x["source"]))
    for r in d["lexicon"]:
        c.execute("INSERT INTO lexicon VALUES(?,?,?,?,?,?,?,?,?,?,?)", (r["term"], r["language"], r["register"], r["concept_id"], J(r["candidate_complaints"]), int(r["needs_disambiguation"]), int(r["negation_sensitive"]), int(r["native_review_required"]), r["checked_by"], r["phrase_origin"], "IN"))
    c.commit(); c.close()
    (out / "kb_export.json").write_text(json.dumps({"version": "v1.0-draft", "status": "draft", "region": "IN", "label": label, "content_sha256": sha,
        "rules": d["rules"], "pending_rules": d["pending"], "pre_arrival": d["pai"], "complaints": d["complaints"], "red_flags": d["red_flags"]}, indent=1, ensure_ascii=False))
    print(f"built {db.name}: {len(d['rules'])} rules ({reviewed} reviewed), label: {label}, sha256 {sha[:12]}")

if __name__ == "__main__":
    main()
