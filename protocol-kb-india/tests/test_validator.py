import copy, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "src"))
import validate as V

D = V.load_all()

def errs(d, **kw):
    return V.validate(d, **kw)[0]

def test_kb_validates():
    assert errs(D) == []

def mod(fn):
    d = copy.deepcopy(D); fn(d); return errs(d)

def test_missing_response_evidence():
    def f(d):
        for e in d["rules"][0]["evidence"]:
            e["supports"] = [s for s in e["supports"] if s != "response"]
    assert any("no evidence for 'response'" in e for e in mod(f))

def test_level_letter_must_match_id():
    assert any("does not match the letter" in e for e in mod(lambda d: d["rules"][0].update(level="D")))

def test_level_must_match_nas_tier():
    assert any("NAS tier" in e for e in mod(lambda d: d["rules"][0]["level_tier"].update(nas_tier=3)))

def test_blocked_source_rejected():
    def f(d):
        d["rules"][0]["evidence"][0]["doc_id"] = "SRC-BLOCKED-001"
    assert any("BLOCKED" in e for e in mod(f))

def test_primary_source_must_be_national():
    def f(d):
        d["rules"][0]["source"]["doc_id"] = "SRC-INT-001"
    assert any("national" in e for e in mod(f))

def test_unread_source_rejected():
    def f(d):
        d["rules"][0]["evidence"][0]["doc_id"] = "SRC-IN-003"
    assert any("verification" in e for e in mod(f))

def test_mpds_style_code_rejected():
    def f(d):
        d["rules"][0]["key_questions"][0] = "Use determinant 10D1 now"
    assert any("MPDS" in e for e in mod(f))

def test_todo_source_needs_note():
    def f(d):
        d["rules"][0]["response"] += " TODO_SOURCE"; d["rules"][0]["todo"] = []
    assert any("TODO_SOURCE without" in e for e in mod(f))

def test_escalation_target_must_be_sourced_rule():
    def f(d):
        d["rules"][0]["escalate_to_rule_ids"] = ["CP-C-01"]   # pending, not a sourced rule
    assert any("not a sourced rule" in e for e in mod(f))

def test_complaint_needs_red_flags():
    def f(d):
        d["red_flags"]["by_complaint"]["CP"] = []
    assert any("no red flags" in e for e in mod(f))

def test_reviewer_without_status_rejected():
    assert any("reviewer set" in e for e in mod(lambda d: d["rules"][0].update(reviewed_by="X")))

def test_freeze_blocked_until_licence_ok_and_reviewed():
    e = errs(D, freeze=True)
    assert any("freeze" in x for x in e)

def test_pending_rules_not_in_rules():
    ids = {r["rule_id"] for r in D["rules"]}
    assert not ids & {p["rule_id"] for p in D["pending"]}

def test_paraphrase_overlap_detector():
    src = "the quick brown fox jumps over the lazy dog and keeps running far away from here today"
    assert V.longest_shared_run("a quick brown fox jumps over the lazy dog and keeps running far away", src) >= 10
    assert V.longest_shared_run("a fast red fox leaps over a sleepy dog", src) < 5

def test_every_rule_has_region_and_levels_covered():
    assert all(r["region"] == "IN" for r in D["rules"])
    assert {r["level"] for r in D["rules"]} == set("ABCDE")
