"""Generate CLINICAL_REVIEW_QUEUE.md for a paramedic, nurse or doctor."""
import pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from validate import load_all

def main():
    d = load_all()
    L = ["# Clinical review queue (KB v1.0-draft, region IN)", "",
         "**Status: NOT CLINICALLY VALIDATED.** Nothing here may be used for real calls until a clinician signs it.", "",
         "How to review: for each rule tick the boxes, edit the YAML-free fields by telling the KB owner, then run",
         "`python tools/sign.py --rule <ID> --reviewer \"Name, role\" --on YYYY-MM-DD`. Levels are the most important item.", "",
         "## A. Decisions needed before any rule is signed", "",
         "1. **Level definitions** (kb/levels.yaml, kb/level_map.yaml): NAS has three call categories (p.53-54). We split them into five levels: E = arrest/imminent death, D = other time-critical, C = urgent needing monitoring and early transfer, B = tier 2 where the source says rarely life-threatening, A = non-emergency. Agree or change.",
         "2. **Conservative default:** where a source is silent, we take the higher level (e.g. stroke beyond 4.5 hours, seizure that has stopped). Confirm.",
         "3. **Lay-caller scripts:** the NELS manual is written for trained paramedics. Approve or rewrite every pre-arrival step (section C), especially CPR (compression-only or with breaths), helmet advice, and 'do not move the person'.",
         "4. **Aspirin and other drugs:** no caller instruction on aspirin is written. NELS p.38 gives crew-only steps (chewable aspirin 325 mg, atorvastatin 80 mg after tele-consultation if alert). Decide whether a caller script is allowed at all.",
         "5. **Infant compression depth conflict:** NELS p.19-20 says about 5 cm, p.27 says about 4 cm (rule ARR-E-02, PAI-CPR-CHILD).",
         "6. **Red flags always hand off** (project plan). Confirm the phrase lists in kb/red_flags.yaml, including the ones marked TODO_SOURCE.", ""]
    L += ["## B. Rules", ""]
    comp = {c["complaint_id"]: c["name"] for c in d["complaints"]}
    for cid in comp:
        rs = [r for r in d["rules"] if r["complaint_id"] == cid]
        if not rs:
            continue
        L += [f"### {cid}: {comp[cid]}", ""]
        for r in rs:
            L += [f"#### {r['rule_id']}: {r['title']}", "",
                  f"- **Draft level:** {r['level']} (NAS tier {r['level_tier']['nas_tier']}). Basis: {r['level_tier']['basis']}. Within-tier note: {r['level_within_tier']}.",
                  f"- **NAS category:** {r['nas_category']}",
                  f"- **Conditions ({r['conditions_logic']}):** " + "; ".join(r["conditions"]),
                  f"- **Key questions:** " + " / ".join(r["key_questions"]),
                  f"- **Response:** {r['response']}",
                  f"- **Pre-arrival:** {', '.join(r['pre_arrival_ids']) or 'none'}",
                  f"- **Escalates to:** {', '.join(r['escalate_to_rule_ids']) or 'none'}",
                  "- **Evidence (document, page, what it supports):**"]
            for e in r["evidence"]:
                L.append(f"  - {e['doc_id']} p.{e['page']} [{', '.join(e['supports'])}]: {e['summary']}")
            for t in r["todo"]:
                L.append(f"- **OPEN:** {t}")
            L += ["- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______", ""]
    L += ["## C. Pre-arrival instructions", ""]
    for p in d["pai"]:
        L += [f"### {p['pai_id']} ({p['status']})", f"- Applies when: {p['applies_when']}", f"- Source: {p['source']['doc_id']} p.{p['source']['page']}"]
        for i, s in enumerate(p["steps"], 1):
            L.append(f"  {i}. {s}")
        if not p["steps"]:
            L.append("  (no caller steps written: source does not support them)")
        for t in p.get("todo", []):
            L.append(f"- **OPEN:** {t}")
        L.append("")
    L += ["## D. Candidate rules waiting for a source (not in the KB)", "", "| ID | Title | Why pending | Open this to unblock |", "|---|---|---|---|"]
    for p in d["pending"]:
        L.append(f"| {p['rule_id']} | {p['title']} | {p['why_pending']} | {p['unblock_with']} |")
    (ROOT / "CLINICAL_REVIEW_QUEUE.md").write_text("\n".join(L) + "\n")
    print("wrote CLINICAL_REVIEW_QUEUE.md")

if __name__ == "__main__":
    main()
