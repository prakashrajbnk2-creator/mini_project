"""Metrics for the mapper on tests/utterances.jsonl. Used by the tests and by `python src/eval_mapper.py`."""
import json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from mapper import Mapper  # noqa: E402

def load(path=ROOT / "tests" / "utterances.jsonl"):
    return [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]

def run(allow_unchecked=True):
    m = Mapper(allow_unchecked=allow_unchecked, include_languages=("en-IN", "hi-Latn", "kn-Latn"))
    rows = []
    for u in load():
        out = m.map(u["text"])
        cands = [c["complaint"] for c in out["candidates"]]
        rules = [r for c in out["candidates"] for r in c["rule_ids"]]
        ctx = {t for x in out["matched"] for t in x["context"]}
        fails = []
        if u["expect_top1"] and (not cands or cands[0] != u["expect_top1"]):
            fails.append(f"top1 {cands[:1]} != {u['expect_top1']}")
        if u["expect_top3"] and not set(u["expect_top3"]) & set(cands[:3]):
            fails.append(f"top3 {cands} lacks any of {u['expect_top3']}")
        if u["expect_not_top1"] and cands and cands[0] == u["expect_not_top1"]:
            fails.append(f"top1 is {cands[0]}, must not be")
        if u["expect_rules_any"] and not set(u["expect_rules_any"]) & set(rules):
            fails.append(f"rules {rules} lack any of {u['expect_rules_any']}")
        if u["expect_red_flag"] is True and not out["red_flags"]:
            fails.append("RED FLAG MISSED")
        if u["expect_red_flag"] is False and out["red_flags"]:
            fails.append(f"false escalation {out['red_flags']}")
        if u["expect_context"] and u["expect_context"] not in ctx:
            fails.append(f"context {u['expect_context']} not applied (got {sorted(ctx)})")
        if u["expect_handoff"] and (not out["handoff"] or out["handoff"]["reason"] != u["expect_handoff"]):
            fails.append(f"handoff {out['handoff']} != {u['expect_handoff']}")
        rows.append({"u": u, "out": out, "fails": fails})
    return rows

def metrics(rows):
    def rec(filter_fn):
        sub = [r for r in rows if filter_fn(r["u"])]
        t1 = [r for r in sub if r["u"]["expect_top1"]]
        t3 = [r for r in sub if r["u"]["expect_top1"] or r["u"]["expect_top3"]]
        rr = [r for r in sub if r["u"]["expect_rules_any"]]
        rf = [r for r in sub if r["u"]["expect_red_flag"] is True]
        fe = [r for r in sub if r["u"]["expect_red_flag"] is False]
        def ok(r, k):
            c = [x["complaint"] for x in r["out"]["candidates"]][:k]
            want = [r["u"]["expect_top1"]] if r["u"]["expect_top1"] else r["u"]["expect_top3"]
            return bool(set(want) & set(c))
        return {"n": len(sub),
                "complaint_recall@1": round(sum(1 for r in t1 if ok(r, 1)) / len(t1), 3) if t1 else None,
                "complaint_recall@3": round(sum(1 for r in t3 if ok(r, 3)) / len(t3), 3) if t3 else None,
                "rule_recall@3": round(sum(1 for r in rr if set(r["u"]["expect_rules_any"]) & {x for c in r["out"]["candidates"] for x in c["rule_ids"]}) / len(rr), 3) if rr else None,
                "red_flag_recall": round(sum(1 for r in rf if r["out"]["red_flags"]) / len(rf), 3) if rf else None,
                "red_flag_n": len(rf),
                "false_escalation_rate": round(sum(1 for r in fe if r["out"]["red_flags"]) / len(fe), 3) if fe else None}
    return {"all": rec(lambda u: True), "clean": rec(lambda u: not u["noisy"]), "noisy": rec(lambda u: u["noisy"]),
            "dev": rec(lambda u: u["split"] == "dev"), "heldout": rec(lambda u: u["split"] == "heldout")}

if __name__ == "__main__":
    rows = run()
    print(json.dumps(metrics(rows), indent=1))
    bad = [r for r in rows if r["fails"]]
    print(f"\n{len(bad)} of {len(rows)} utterances have a failed expectation:")
    for r in bad:
        print(r["u"]["id"], r["u"]["category"], "|", r["u"]["text"][:80], "|", "; ".join(r["fails"]))
