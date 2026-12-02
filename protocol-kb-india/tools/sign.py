"""Record a clinician sign-off: python tools/sign.py --rule CP-D-01 --reviewer "Dr X, EM physician" --on 2026-11-20
Edits kb/rules.jsonl in place and appends to kb/rule_reviews.jsonl. Only a person should run this."""
import argparse, json, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
ap = argparse.ArgumentParser(); ap.add_argument("--rule", required=True); ap.add_argument("--reviewer", required=True); ap.add_argument("--on", required=True); ap.add_argument("--note", default="")
a = ap.parse_args()
p = ROOT / "kb" / "rules.jsonl"
rows = [json.loads(l) for l in open(p)]
hit = [r for r in rows if r["rule_id"] == a.rule]
assert hit, "unknown rule"
hit[0].update(status="reviewed", reviewed_by=a.reviewer, reviewed_on=a.on)
p.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n")
with open(ROOT / "kb" / "rule_reviews.jsonl", "a") as f:
    f.write(json.dumps({"rule_id": a.rule, "reviewer": a.reviewer, "reviewed_on": a.on, "note": a.note}) + "\n")
print("signed", a.rule)
