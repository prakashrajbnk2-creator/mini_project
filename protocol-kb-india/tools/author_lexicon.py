"""Authoring helper (part 3): writes kb/lexicon.csv and kb/extensions_in.yaml.

Priors are PROPOSALS (prior_basis=proposed) to be calibrated on the dev split.
Rows in hi-Latn / kn-Latn (romanised Hindi / Kannada) and Indian-English phrases are
flagged native_review_required=true and are OFF by default in the mapper until a
native speaker has checked them.
"""
import csv, json, yaml
from author_base import ROOT

# concept -> (candidates, needs_disambiguation, negation_sensitive, terms)
# terms: list of (term, language, register)
C = {}
def concept(cid, cands, disamb, neg, terms):
    C[cid] = (cands, disamb, neg, terms)

en, hi, kn = "en-IN", "hi-Latn", "kn-Latn"
concept("HEART_ATTACK_LAY", {"CP": .60, "ARR": .20, "BR": .08, "UNC": .07, "ABD": .05}, True, True, [
    ("heart attack", en, "lay"), ("heartattack", en, "lay"), ("cardiac attack", en, "lay"), ("massive attack", en, "lay"),
    ("heart problem", en, "lay"), ("dil ka daura", hi, "lay"), ("hrudayaghata", kn, "lay"),
    ("hart atack", en, "asr_variant"), ("hart attack", en, "asr_variant"), ("heart atack", en, "asr_variant"), ("heart a tack", en, "asr_variant")])
concept("CHEST_PAIN", {"CP": .85, "ABD": .05, "BR": .05, "ARR": .05}, False, True, [
    ("chest pain", en, "clinical"), ("pain in chest", en, "lay"), ("pain in the chest", en, "lay"), ("chest is paining", en, "lay"),
    ("chest hurts", en, "lay"), ("pressure in chest", en, "lay"), ("tightness in chest", en, "lay"), ("tight chest", en, "lay"),
    ("chest pian", en, "asr_variant"), ("chets pain", en, "asr_variant"), ("chest paine", en, "asr_variant"),
    ("seene mein dard", hi, "lay"), ("ede novu", kn, "lay")])
concept("CHEST_WORD", {"CP": .50, "BR": .20, "ABD": .10, "ARR": .10, "UNC": .10}, True, True, [("chest", en, "lay")])
concept("CHEST_ATYPICAL", {"CP": .50, "ABD": .15, "BR": .15, "UNC": .10, "ARR": .10}, True, True, [
    ("pain in left arm", en, "lay"), ("left hand pain", en, "lay"), ("jaw pain", en, "lay"), ("pain in jaw", en, "lay"),
    ("sweating a lot", en, "lay"), ("cold sweat", en, "lay"), ("feeling like vomiting", en, "lay")])
concept("HEARTBURN_GAS", {"ABD": .45, "CP": .45, "BR": .05, "UNC": .05}, True, True, [
    ("burning in chest", en, "lay"), ("heartburn", en, "lay"), ("gas problem", en, "lay"), ("acidity", en, "lay"), ("gas pain", en, "lay")])
concept("PANIC", {"CP": .35, "BR": .35, "UNC": .15, "ABD": .15}, True, True, [
    ("panic attack", en, "lay"), ("anxiety attack", en, "lay"), ("palpitations", en, "clinical"), ("heart is racing", en, "lay")])
concept("BREATHING_DIFFICULTY", {"BR": .80, "ARR": .08, "ALG": .06, "CP": .06}, False, True, [
    ("cannot breathe", en, "lay"), ("difficulty breathing", en, "clinical"), ("trouble breathing", en, "lay"), ("breathless", en, "lay"),
    ("short of breath", en, "lay"), ("breathing problem", en, "lay"), ("breathing issue", en, "lay"), ("wheezing", en, "clinical"),
    ("struggling to breathe", en, "lay"), ("brething problem", en, "asr_variant"), ("breething", en, "asr_variant"),
    ("saans lene mein takleef", hi, "lay"), ("saans phoolna", hi, "lay")])
concept("NOT_BREATHING", {"ARR": .85, "BR": .10, "UNC": .05}, False, True, [
    ("not breathing", en, "lay"), ("stopped breathing", en, "lay"), ("no breathing", en, "lay"), ("only gasping", en, "lay"),
    ("gasping", en, "lay"), ("not breathing properly", en, "lay"), ("not brething", en, "asr_variant")])
concept("NOT_RESPONDING", {"UNC": .45, "ARR": .35, "STR": .05, "SZ": .05, "CP": .10}, True, True, [
    ("not responding", en, "lay"), ("not answering", en, "lay"), ("unresponsive", en, "clinical"), ("will not wake up", en, "lay"),
    ("not waking up", en, "lay"), ("unconscious", en, "clinical"), ("unconcious", en, "asr_variant"), ("passed out", en, "lay"),
    ("gone senseless", en, "lay"), ("senseless", en, "lay"), ("collapsed", en, "lay"), ("gone limp", en, "lay"),
    ("lying on the floor", en, "lay"), ("on the floor", en, "lay"), ("not moving", en, "lay"), ("behosh", hi, "lay")])
concept("FAINT", {"UNC": .80, "CP": .05, "ABD": .05, "SZ": .05, "BR": .05}, False, True, [
    ("fainted", en, "lay"), ("fainting", en, "lay"), ("blacked out", en, "lay"), ("giddiness", en, "lay"), ("felt dizzy and fell", en, "lay"),
    ("chakkar", hi, "lay"), ("moorche", kn, "lay")])
concept("SEIZURE", {"SZ": .90, "UNC": .05, "STR": .05}, False, True, [
    ("seizure", en, "clinical"), ("siezure", en, "asr_variant"), ("fits", en, "lay"), ("convulsion", en, "clinical"), ("convulsing", en, "lay"),
    ("shaking all over", en, "lay"), ("jerking", en, "lay"), ("mirgi", hi, "lay"), ("apasmara", kn, "lay")])
concept("STROKE_LAY", {"STR": .85, "UNC": .05, "SZ": .05, "CP": .05}, False, True, [
    ("stroke", en, "lay"), ("strok", en, "asr_variant"), ("paralysis", en, "lay"), ("paralytic attack", en, "lay"), ("brain stroke", en, "lay"),
    ("face drooping", en, "lay"), ("face is drooping", en, "lay"), ("mouth is crooked", en, "lay"), ("slurred speech", en, "clinical"),
    ("cannot speak properly", en, "lay"), ("one side weak", en, "lay"), ("arm is weak", en, "lay"), ("lakwa", hi, "lay"), ("pakshavata", kn, "lay")])
concept("BLEEDING", {"BLD": .85, "FALL": .05, "ABD": .05, "ALG": .05}, False, True, [
    ("bleeding", en, "clinical"), ("lot of blood", en, "lay"), ("blood coming", en, "lay"), ("blood is not stopping", en, "lay"),
    ("deep cut", en, "lay"), ("blood everywhere", en, "lay"), ("khoon beh raha hai", hi, "lay")])
concept("ROAD_ACCIDENT", {"BLD": .55, "FALL": .30, "UNC": .10, "ARR": .05}, False, True, [
    ("road accident", en, "lay"), ("bike accident", en, "lay"), ("two wheeler accident", en, "lay"), ("hit by a vehicle", en, "lay"),
    ("hit by a bus", en, "lay"), ("hit by a car", en, "lay"), ("accident", en, "lay"), ("crash", en, "lay"), ("helmet", en, "lay")])
concept("FELL", {"FALL": .85, "BLD": .10, "UNC": .05}, False, True, [
    ("fell down", en, "lay"), ("slipped", en, "lay"), ("fell from", en, "lay"), ("fell off", en, "lay"), ("fell on the stairs", en, "lay"),
    ("fell from the terrace", en, "lay"), ("tripped", en, "lay"), ("gir gaya", hi, "lay")])
concept("ALLERGY", {"ALG": .80, "BR": .10, "UNC": .05, "ABD": .05}, False, True, [
    ("allergic reaction", en, "clinical"), ("allergy", en, "lay"), ("face is swollen", en, "lay"), ("lips are swollen", en, "lay"),
    ("swollen face", en, "lay"), ("swollen lips", en, "lay"), ("hives", en, "lay"), ("bee sting", en, "lay"), ("stung by", en, "lay"), ("wasp stung", en, "lay"), ("bee stung", en, "lay"), ("stung", en, "lay")])
concept("STOMACH_PAIN", {"ABD": .85, "UNC": .05, "BLD": .05, "CP": .05}, False, True, [
    ("stomach pain", en, "lay"), ("stomach ache", en, "lay"), ("abdominal pain", en, "clinical"), ("pain in stomach", en, "lay"),
    ("belly pain", en, "lay"), ("vomiting blood", en, "lay"), ("loose motions", en, "lay"), ("pet dard", hi, "lay")])
concept("DROWNING", {"ARR": .70, "BR": .30}, False, True, [
    ("drowned", en, "lay"), ("drowning", en, "lay"), ("fell in the water", en, "lay"), ("pulled from the water", en, "lay")])
# out of scope for v1.0 (kept so the mapper can hand off with a reason instead of guessing)
concept("OUT_SNAKEBITE", {"OUT_OF_SCOPE": 1.0}, False, True, [("snake bite", en, "lay"), ("snake bit", en, "lay"), ("snakebite", en, "lay"), ("saap ne kaata", hi, "lay")])
concept("OUT_LABOUR", {"OUT_OF_SCOPE": 1.0}, False, True, [("labour pain", en, "lay"), ("in labour", en, "lay"), ("delivery pain", en, "lay"), ("baby is coming", en, "lay"), ("water broke", en, "lay")])
concept("OUT_POISON", {"OUT_OF_SCOPE": 1.0}, False, True, [("drank poison", en, "lay"), ("swallowed poison", en, "lay"), ("poisoning", en, "clinical"), ("consumed pesticide", en, "lay")])

def main():
    n = 0
    with open(ROOT / "kb" / "lexicon.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["term", "language", "register", "concept_id", "candidate_complaints", "needs_disambiguation", "negation_sensitive",
                    "native_review_required", "checked_by", "phrase_origin", "prior_basis", "region", "source"])
        for cid, (cands, disamb, neg, terms) in C.items():
            cj = json.dumps([{"complaint_id": k, "prior": v} for k, v in cands.items()])
            for term, lang, reg in terms:
                origin = "hand_made_pending_svarah_error_profile" if reg == "asr_variant" else "assistant_draft_pending_indian_speaker_check"
                src = "proposed:assistant (priors to calibrate on dev)"
                if cid == "CHEST_ATYPICAL":
                    src = "TODO_SOURCE: replace with published caller descriptors"
                w.writerow([term, lang, reg, cid, cj, str(disamb).lower(), str(neg).lower(), "true", "", origin, "proposed", "IN", src])
                n += 1
    ext = {"note": "Region-relevant complaints NOT in the v1.0 freeze set (NAS reporting categories the 10 plan complaints do not cover).",
           "basis": "SRC-IN-002 p.61-62 case categories; SRC-IN-001 chapters named below",
           "candidates": [
             {"id": "EXT-OB", "nas_category": "obstetric", "name": "obstetric emergencies (labour, bleeding, eclampsia, imminent delivery)", "source_page": "SRC-IN-001 p.41-48 (read)", "nemsis_tag": "TODO_VERIFY",
              "note": "SZ-D-03 and ABD-D-02 already cover two time-critical cases; NAS p.53 names labour with bleeding or convulsions as time-critical"},
             {"id": "EXT-POISON", "nas_category": "poisoning", "name": "poisoning", "source_page": "SRC-IN-001 p.37-38 (read)", "nemsis_tag": "TODO_VERIFY"},
             {"id": "EXT-SNAKE", "nas_category": "snake bite", "name": "snake bite", "source_page": "SRC-IN-001 p.35, 38 (read)", "nemsis_tag": "TODO_VERIFY"},
             {"id": "EXT-BURN", "nas_category": "burns", "name": "burns", "source_page": "SRC-IN-001 chapter named on p.2; content not read", "nemsis_tag": "TODO_VERIFY"},
             {"id": "EXT-HEAT", "nas_category": "heat stroke", "name": "heat stroke", "source_page": "SRC-IN-001 chapter named on p.2; content not read", "nemsis_tag": "TODO_VERIFY"},
             {"id": "EXT-NEWBORN", "nas_category": "newborn", "name": "newborn emergencies", "source_page": "not read", "nemsis_tag": "TODO_VERIFY"}]}
    (ROOT / "kb" / "extensions_in.yaml").write_text(yaml.safe_dump(ext, sort_keys=False, allow_unicode=True))
    print(f"wrote {n} lexicon rows, extensions")

if __name__ == "__main__":
    main()
