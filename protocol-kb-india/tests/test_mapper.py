import sys, pathlib, pytest
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import eval_mapper as E
from mapper import Mapper

ROWS = E.run()
UNIT = [r for r in ROWS if r["u"]["split"] != "probe"]
PROBE = [r for r in ROWS if r["u"]["split"] == "probe"]

def test_red_flag_recall_is_100_percent_on_unit_set():
    """Week-3 freeze gate from the KB build prompt: any miss is listed and fixed before KB v1.0."""
    missed = [r["u"]["id"] + " " + r["u"]["text"] for r in UNIT if r["u"]["expect_red_flag"] is True and not r["out"]["red_flags"]]
    assert missed == []

@pytest.mark.parametrize("row", UNIT, ids=lambda r: r["u"]["id"])
def test_unit_utterance(row):
    assert row["fails"] == [], row["u"]["text"]

@pytest.mark.parametrize("row", PROBE, ids=lambda r: r["u"]["id"])
def test_unseen_probe(row):
    if row["u"]["known_gap"] and row["fails"]:
        pytest.xfail("known gap, needs an Indian-speaker lexicon row: " + "; ".join(row["fails"]))
    assert row["fails"] == []

def test_mapper_never_decides_the_level():
    assert all(r["out"]["suggestion"] is None for r in ROWS)

def test_every_candidate_rule_exists_in_kb():
    m = Mapper(allow_unchecked=True)
    for r in ROWS:
        for c in r["out"]["candidates"]:
            assert all(x in m.rules for x in c["rule_ids"])

def test_unreviewed_rules_mean_not_validated():
    assert all(r["out"]["validated"] is False for r in ROWS)

def test_production_mode_skips_unchecked_lexicon_but_red_flags_still_work():
    m = Mapper(allow_unchecked=False)          # no lexicon row has checked_by yet
    assert m.rows == []
    out = m.map("He is not breathing and not answering")
    assert out["handoff"]["reason"] == "RED_FLAG"

def test_indian_language_rows_excluded_by_default():
    m = Mapper(allow_unchecked=True)           # default languages = en-IN only
    assert all(r["language"] == "en-IN" for r in m.rows)
    out = m.map("Papa ko dil ka daura aaya hai")
    assert out["matched"] == []

def test_conscious_is_not_unconscious():
    m = Mapper(allow_unchecked=True)
    out = m.map("My father has chest pain and sweating, he is conscious")
    assert not out["red_flags"] and out["candidates"][0]["complaint"] == "CP"
