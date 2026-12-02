"""Scenario cards for the dialogue generator: one card per planned dialogue, labelled BY CONSTRUCTION from a sourced KB rule.
The LLM generator (a different model family from B0/B3) turns each card into a dialogue; this script never writes dialogue.

python src/scenario_cards.py --per-rule 8 --seed 7
Writes data/scenario_cards.jsonl and data/scenario_cards_report.json (level shares and shortfall against the 15% plan target).
"""
import argparse, json, pathlib, random, sys
import yaml
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from validate import load_all

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--per-rule", type=int, default=8); ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()
    d = load_all(); prof = yaml.safe_load(open(ROOT / "data" / "region_profile_in.yaml"))
    rnd = random.Random(a.seed)
    split_of = {}
    cards, n = [], 0
    rules = sorted(d["rules"], key=lambda r: r["rule_id"])
    for r in rules:
        unresponsive = any("not responding" in c or "collapsed" in c or "unconscious" in c for c in r["conditions"])
        callers = [c for c in prof["caller_types"] if not (unresponsive and c.startswith("patient"))]
        for k in range(a.per_rule):
            n += 1
            diff = "clear" if k % 5 < 3 else "ambiguous" if k % 5 == 3 else "hard"
            sid = f"SCN-{n:04d}"
            cards.append({
                "scenario_id": sid, "region": "IN", "kb_version": "v1.0-draft", "language": prof["language_v1_0"],
                "gold": {"rule_id": r["rule_id"], "level": r["level"], "nas_tier": r["level_tier"]["nas_tier"], "complaint_id": r["complaint_id"],
                         "nas_category": r["nas_category"], "red_flag": bool(r["red_flags"]), "needs_human": bool(r["red_flags"]) or diff != "clear"},
                "difficulty": diff, "caller_type": rnd.choice(callers), "setting": rnd.choice(prof["settings"]), "speech_style": rnd.choice(prof["speech_style"]),
                "noisy_versions": [{"version": f"noise_{i+1}", "profile": rnd.choice(prof["noise_profiles"])} for i in range(2)],
                "must_include": r["conditions"], "must_ask_by_dispatcher": r["key_questions"][:2],
                "must_not_include": ["real names", "real phone numbers", "real place names", "text copied from any protocol or from real calls"],
                "kb_validated": bool(r["reviewed_by"])})
    # scenario-level split (a scenario and its noisy copies stay together): dev 20 / calibration 30 / test 50
    order = list(range(len(cards))); rnd.shuffle(order)
    for pos, i in enumerate(order):
        f = pos / len(cards)
        cards[i]["split"] = "dev" if f < 0.2 else "calibration" if f < 0.5 else "test"
    (ROOT / "data" / "scenario_cards.jsonl").write_text("\n".join(json.dumps(c, ensure_ascii=False) for c in cards) + "\n")
    share = {lv: sum(1 for c in cards if c["gold"]["level"] == lv) / len(cards) for lv in "ABCDE"}
    short = {lv: round(0.15 - s, 3) for lv, s in share.items() if s < 0.15}
    rep = {"cards": len(cards), "level_share": {k: round(v, 3) for k, v in share.items()}, "plan_target_per_level": 0.15,
           "levels_below_target": short, "rules_per_level": {lv: sum(1 for r in rules if r["level"] == lv) for lv in "ABCDE"},
           "message": "Levels below target cannot be fixed by generating more dialogues from the same rule (template leakage). They need more sourced rules at those levels (see kb/pending_rules.jsonl).",
           "kb_status": "NOT CLINICALLY VALIDATED" if any(not r["reviewed_by"] for r in rules) else "reviewed"}
    (ROOT / "data" / "scenario_cards_report.json").write_text(json.dumps(rep, indent=1))
    print(json.dumps(rep, indent=1))

if __name__ == "__main__":
    main()
