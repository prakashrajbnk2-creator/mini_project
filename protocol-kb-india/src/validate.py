"""KB validator. Exit code 1 on any error.
Usage: python src/validate.py [--freeze]

What it enforces (project plan, Protocol KB Build Prompt, region draft):
 - JSON Schema for every record; region is IN everywhere
 - every rule has page-level evidence for its conditions, its response and its level tier
 - the primary source of a rule is national (India) and at least 'read'; BLOCKED sources are rejected
 - level letter matches the rule ID and the NAS tier (E and D = tier 1, C and B = tier 2, A = tier 3)
 - valid escalate_to targets, non-empty key questions, red flags for every complaint, every level A-E present
 - MPDS-style determinant codes or words are rejected; TODO_SOURCE needs a todo note
 - rules the sources cannot support live in pending_rules.jsonl, never in rules.jsonl
 - optional paraphrase check against local copies in kb/sources_private/*.txt
--freeze additionally demands licence_ok sources and clinician-reviewed rules.
"""
import csv, json, pathlib, re, sys
import yaml
from jsonschema import Draft202012Validator

ROOT = pathlib.Path(__file__).resolve().parents[1]
KB = ROOT / "kb"
SCH = ROOT / "schemas"
MPDS_CODE = re.compile(r"\b\d{1,2}\s?-?\s?[A-E]\s?-?\s?\d{1,2}\b")
MPDS_WORDS = re.compile(r"\b(alpha|bravo|charlie|delta|echo|omega)\b", re.I)
ID_RE = re.compile(r"^([A-Z]+)-([A-E])-(\d{2})$")
TIER_OF_LEVEL = {"E": 1, "D": 1, "C": 2, "B": 2, "A": 3}
READ_OK = {"read", "licence_ok", "rule_verified"}

def load_jsonl(p):
    return [json.loads(l) for l in open(p, encoding="utf-8") if l.strip()]

def load_all(kb=KB):
    d = {}
    d["rules"] = load_jsonl(kb / "rules.jsonl")
    d["pending"] = load_jsonl(kb / "pending_rules.jsonl") if (kb / "pending_rules.jsonl").exists() else []
    d["pai"] = load_jsonl(kb / "pre_arrival.jsonl")
    d["complaints"] = yaml.safe_load(open(kb / "complaints.yaml", encoding="utf-8"))["complaints"]
    d["red_flags"] = yaml.safe_load(open(kb / "red_flags.yaml", encoding="utf-8"))
    d["levels"] = yaml.safe_load(open(kb / "levels.yaml", encoding="utf-8"))
    d["nas_categories"] = yaml.safe_load(open(kb / "nas_categories.yaml", encoding="utf-8"))
    with open(kb / "SOURCES.csv", newline="", encoding="utf-8") as f:
        d["sources"] = {r["doc_id"]: r for r in csv.DictReader(f)}
    with open(kb / "lexicon.csv", newline="", encoding="utf-8") as f:
        rows = []
        for r in csv.DictReader(f):
            r["candidate_complaints"] = json.loads(r["candidate_complaints"])
            for k in ("needs_disambiguation", "negation_sensitive", "native_review_required"):
                r[k] = r[k].strip().lower() == "true"
            rows.append(r)
        d["lexicon"] = rows
    return d

def strings(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from strings(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from strings(v)

def longest_shared_run(a, b):
    wa, wb = re.findall(r"\w+", a.lower()), re.findall(r"\w+", b.lower())
    idx = {}
    for i in range(len(wb)):
        idx.setdefault(wb[i], []).append(i)
    best = 0
    for i in range(len(wa)):
        for j in idx.get(wa[i], []):
            k = 0
            while i + k < len(wa) and j + k < len(wb) and wa[i + k] == wb[j + k]:
                k += 1
            best = max(best, k)
    return best

def validate(d, kb=KB, freeze=False):
    errs, warns = [], []
    sc = {n: Draft202012Validator(json.load(open(SCH / f"{n}.schema.json"))) for n in ("rule", "pre_arrival", "lexicon_row", "complaint")}
    comp_ids = {c["complaint_id"] for c in d["complaints"]}
    for c in d["complaints"]:
        for e in sc["complaint"].iter_errors(c):
            errs.append(f"complaint {c.get('complaint_id')}: {e.message}")
    rule_ids = [r["rule_id"] for r in d["rules"]]
    if len(rule_ids) != len(set(rule_ids)):
        errs.append("duplicate rule_id")
    pai_ids = {p["pai_id"] for p in d["pai"]}
    for p in d["pai"]:
        for e in sc["pre_arrival"].iter_errors(p):
            errs.append(f"{p.get('pai_id')}: {e.message}")
        if not p["steps"] and (p["status"] != "needs_source" or not p.get("todo")):
            errs.append(f"{p['pai_id']}: empty steps require status needs_source and a todo")
        row = d["sources"].get(p["source"]["doc_id"])
        if not row:
            errs.append(f"{p['pai_id']}: unknown doc_id {p['source']['doc_id']}")
        elif row["origin"] != "national":
            errs.append(f"{p['pai_id']}: primary source must be national")
        if MPDS_CODE.search(" ".join(p["steps"])) or MPDS_WORDS.search(" ".join(p["steps"])):
            errs.append(f"{p['pai_id']}: MPDS-style code or word")
    per_c, levels = {}, {}
    for r in d["rules"]:
        rid = r.get("rule_id", "?")
        for e in sc["rule"].iter_errors(r):
            errs.append(f"{rid}: {e.message}")
        m = ID_RE.match(rid)
        if not m:
            continue
        if m.group(1) != r["complaint_id"]:
            errs.append(f"{rid}: ID prefix does not match complaint_id {r['complaint_id']}")
        if m.group(2) != r["level"]:
            errs.append(f"{rid}: level {r['level']} does not match the letter in the ID")
        if r["complaint_id"] not in comp_ids:
            errs.append(f"{rid}: unknown complaint")
        if r.get("level_tier", {}).get("nas_tier") != TIER_OF_LEVEL.get(r["level"]):
            errs.append(f"{rid}: level {r['level']} does not match NAS tier {r.get('level_tier', {}).get('nas_tier')} (see kb/level_map.yaml)")
        if r.get("nas_category") not in d["nas_categories"]["categories"]:
            errs.append(f"{rid}: nas_category '{r.get('nas_category')}' is not one of the NAS reporting categories")
        per_c[r["complaint_id"]] = per_c.get(r["complaint_id"], 0) + 1
        levels[r["level"]] = levels.get(r["level"], 0) + 1
        for t in r["escalate_to_rule_ids"]:
            if t not in rule_ids:
                errs.append(f"{rid}: escalate_to target {t} is not a sourced rule")
            if t == rid:
                errs.append(f"{rid}: escalates to itself")
        for p in r["pre_arrival_ids"]:
            if p not in pai_ids:
                errs.append(f"{rid}: unknown pre-arrival id {p}")
        # evidence coverage
        covered = set()
        for ev in r.get("evidence", []):
            row = d["sources"].get(ev["doc_id"])
            if not row:
                errs.append(f"{rid}: evidence source {ev['doc_id']} not in SOURCES.csv")
                continue
            if row["licence_status"].startswith("BLOCKED"):
                errs.append(f"{rid}: evidence source {ev['doc_id']} is BLOCKED")
            if row["verification"] not in READ_OK:
                errs.append(f"{rid}: evidence source {ev['doc_id']} verification is '{row['verification']}', must be read or higher")
            if re.search(r"TODO", ev["page"]):
                errs.append(f"{rid}: evidence page is TODO")
            covered.update(ev["supports"])
        for need in ("conditions", "response", "level_tier"):
            if need not in covered:
                errs.append(f"{rid}: no evidence for '{need}'")
        prow = d["sources"].get(r["source"]["doc_id"])
        if not prow or prow["origin"] != "national":
            errs.append(f"{rid}: primary source must be a national (India) document")
        txt = " ".join(strings({k: r[k] for k in ("title", "conditions", "key_questions", "response", "keywords")}))
        if MPDS_CODE.search(txt) or MPDS_WORDS.search(txt):
            errs.append(f"{rid}: contains an MPDS-style code or determinant word")
        body = {k: v for k, v in r.items() if k not in ("todo", "evidence", "level_tier", "level_within_tier")}
        if "TODO_SOURCE" in " ".join(strings(body)) and not r.get("todo"):
            errs.append(f"{rid}: TODO_SOURCE without a todo note")
        if r["status"] == "reviewed" and not (r["reviewed_by"] and r["reviewed_on"]):
            errs.append(f"{rid}: reviewed status needs reviewer and date")
        if r["status"] != "reviewed" and r["reviewed_by"]:
            errs.append(f"{rid}: reviewer set but status is not reviewed")
    for pr in d["pending"]:
        if pr["rule_id"] in rule_ids:
            errs.append(f"pending {pr['rule_id']} duplicates a sourced rule")
        if not pr.get("unblock_with"):
            errs.append(f"pending {pr['rule_id']}: needs unblock_with")
    for c in d["complaints"]:
        n = per_c.get(c["complaint_id"], 0)
        npend = sum(1 for p in d["pending"] if p["rule_id"].startswith(c["complaint_id"] + "-"))
        if n == 0:
            errs.append(f"complaint {c['complaint_id']}: no sourced rule")
        elif c["in_scope_v1"] and not 4 <= n <= 6:
            warns.append(f"complaint {c['complaint_id']}: {n} sourced rules (plan target 4-6); {npend} more are pending a source")
        if not d["red_flags"]["by_complaint"].get(c["complaint_id"]):
            errs.append(f"complaint {c['complaint_id']}: no red flags")
    if not d["red_flags"]["global"]:
        errs.append("no global red flags")
    for lv in "ABCDE":
        if lv not in levels:
            errs.append(f"level {lv} does not appear in any sourced rule")
        elif levels[lv] < 3:
            warns.append(f"level {lv} has only {levels[lv]} sourced rule(s): the dataset needs at least 15% of cases per level, so more sources are required")
    total = len(d["rules"])
    if total < 40:
        warns.append(f"{total} sourced rules; plan target is 40-60. {len(d['pending'])} candidate rules are pending a source (kb/pending_rules.jsonl)")
    for row in d["lexicon"]:
        for e in sc["lexicon_row"].iter_errors(row):
            errs.append(f"lexicon '{row.get('term')}': {e.message}")
        if row["language"] != "en-IN" and not row["native_review_required"]:
            errs.append(f"lexicon '{row['term']}': non-English row must set native_review_required")
        if sum(c["prior"] for c in row["candidate_complaints"]) > 1.001:
            errs.append(f"lexicon '{row['term']}': priors sum above 1")
        for c in row["candidate_complaints"]:
            if c["complaint_id"] not in comp_ids | {"OUT_OF_SCOPE"}:
                errs.append(f"lexicon '{row['term']}': unknown complaint {c['complaint_id']}")
    unchecked = sum(1 for r in d["lexicon"] if not r["checked_by"])
    if unchecked:
        warns.append(f"{unchecked} of {len(d['lexicon'])} lexicon rows have no checked_by (an Indian speaker must check them; the production mapper skips them)")
    priv = kb / "sources_private"
    if priv.exists():
        for f in priv.glob("*.txt"):
            src = f.read_text(errors="ignore")
            for r in d["rules"]:
                for field in ("title", "response"):
                    run = longest_shared_run(r[field], src)
                    if run >= 10:
                        errs.append(f"{r['rule_id']}.{field}: shares a {run}-word run with {f.name} (paraphrase it)")
                for q in r["key_questions"] + r["conditions"]:
                    run = longest_shared_run(q, src)
                    if run >= 10:
                        errs.append(f"{r['rule_id']}: shares a {run}-word run with {f.name}")
    unreviewed = sum(1 for r in d["rules"] if not r["reviewed_by"])
    if unreviewed:
        warns.append(f"{unreviewed} of {total} rules NOT clinically validated")
    if freeze:
        for did, row in d["sources"].items():
            used = any(e["doc_id"] == did for r in d["rules"] for e in r["evidence"])
            if used and row["verification"] not in {"licence_ok", "rule_verified"}:
                errs.append(f"freeze: source {did} verification is '{row['verification']}', needs licence_ok")
        if unreviewed:
            errs.append(f"freeze: {unreviewed} rules have no clinical reviewer (freeze may proceed only with the 'not clinically validated' label recorded)")
    return errs, warns

def main():
    d = load_all()
    errs, warns = validate(d, freeze="--freeze" in sys.argv)
    for w in warns:
        print("WARN ", w)
    for e in errs:
        print("ERROR", e)
    print(f"{len(d['rules'])} sourced rules, {len(d['pending'])} pending, {len(d['pai'])} pre-arrival, {len(d['lexicon'])} lexicon rows: {len(errs)} errors, {len(warns)} warnings")
    sys.exit(1 if errs else 0)

if __name__ == "__main__":
    main()
