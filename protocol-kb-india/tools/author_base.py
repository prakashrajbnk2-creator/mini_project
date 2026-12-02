"""Authoring helper (part 1). Writes sources, levels, complaints, pre-arrival and red flags.

Everything here is DRAFT. Clinical wording is paraphrased from the cited page of a
public document. Anything the sources I read do not support is marked TODO_SOURCE.
Run: python tools/author_base.py   (then author_rules.py, author_lexicon.py)
"""
import csv, json, pathlib, yaml

ROOT = pathlib.Path(__file__).resolve().parents[1]
KB = ROOT / "kb"
NELS_URL = "https://www.mohfw.gov.in/sites/default/files/Provider%20Course%20Manual%20for%20Paramedics.pdf"
NAS_URL = "https://nhm.gov.in/New-Update-2025-26/NAS-Guidline/NAS-guidline-June-2026.pdf"
NEMSIS_URL = "https://nemsis.org/media/nemsis_v3/release-3.5.0/DataDictionary/APIs/EMSDataSetAPI/eDispatch_v3_xsd.html"

SOURCES = [
 # doc_id, title, publisher, url, region, language, origin, licence_status, licence_notes, verification, verification_note, usable_for, notes
 ("SRC-IN-001", "National Emergency Life Support (NELS) Provider Course Manual for Paramedics (Feb 2022)",
  "MoHFW, Disaster Management Cell, Government of India", NELS_URL, "IN", "en", "national", "unchecked",
  "Government of India publication; read the reuse terms on mohfw.gov.in before the report is published",
  "read", "pp.1-63 extracted 2026-11-10 by the assistant; ch.5 Triage (p.64) onward NOT read; team member must confirm",
  "clinical content for rules", "Primary clinical source. Written for trained paramedics; lay-caller wording is TODO for the clinician."),
 ("SRC-IN-002", "Operational Guidelines for National Ambulance Service (NAS) 2026",
  "MoHFW / National Health Mission", NAS_URL, "IN", "en", "national", "unchecked", "check reuse terms",
  "read", "pp.1-80 extracted 2026-11-10 (Annexure 4 reached); Annexures 5-12 NOT read",
  "triage tiers, case categories, ambulance types, dispatcher role", "No per-complaint protocol in the pages read; it says call-takers use a 'simple triage protocol' and medical directors write the protocols (p.53, 56)."),
 ("SRC-IN-003", "NELS Provider Course Manual for Doctors / for Nurses (MoHFW)", "MoHFW", "https://www.mohfw.gov.in (NELS course material page)",
  "IN", "en", "national", "unchecked", "check", "unchecked", "not opened",
  "likely source for abdominal pain, acute fever, poisoning and urgency of lower-level cases", "NEXT SOURCE TO OPEN. The nurses manual contents list shows Acute Abdomen and environmental emergencies."),
 ("SRC-IN-004", "Nationwide Emergency Response System (NERS) Guidelines (112)", "Ministry of Home Affairs", "https://www.mha.gov.in/sites/default/files/202208/NERSGuideline_2100815%5B1%5D.pdf",
  "IN", "en", "national", "unchecked", "check", "unchecked", "URL taken from NAS footnote p.54; not opened", "telephony and location behaviour at the 112 centre (not clinical)", ""),
 ("SRC-IN-005", "National Ambulance Code 2013 / AIS-125 (MoRTH)", "MoRTH", "https://morth.nic.in/gsr-868e-regarding-ambulance-code",
  "IN", "en", "national", "unchecked", "check", "unchecked", "URL taken from NAS p.65; not opened", "ambulance type wording (Type A-D)", "NAS p.25-26 summarises the four types."),
 ("SRC-INT-001", "NEMSIS v3.5 eDispatch.01 Dispatch Reason value list", "NEMSIS", NEMSIS_URL, "US", "en", "international", "public documentation (confirm terms)",
  "field naming only, never rule content", "read", "value list read 2026-11-10", "taxonomy tags (nemsis_tag)", "Codes for Falls and Unconscious/Fainting still need one check against the XSD."),
 ("SRC-INT-002", "AHA/ACC and ERC guidance", "AHA / ESC-ERC", "(not opened)", "INT", "en", "international", "unchecked", "", "unchecked", "not opened",
  "corroboration only; cannot be a primary source", "A v1.0 rule needs an Indian primary source."),
 ("SRC-INT-003", "WHO-ICRC Basic Emergency Care", "WHO / ICRC", "https://www.who.int/publications/i/item/9789241513081", "INT", "en", "international",
  "CC BY-NC-SA 3.0 IGO (ShareAlike applies to adaptations)", "", "unchecked", "not opened", "corroboration only", ""),
 ("SRC-BLOCKED-001", "King County Criteria Based Dispatch Guidelines (2004)", "King County EMS (US)", "https://www.emsonline.net/ASSETS/CBD%20Guidelines%202004.pdf", "US", "en", "international",
  "BLOCKED: all rights reserved; wrong region", "", "unchecked", "snippet only", "none", "Do not extract rules."),
 ("SRC-BLOCKED-002", "Hobbyist lists of EMS dispatch codes (radioreference pages)", "various", "(not linked on purpose)", "US", "en", "international",
  "BLOCKED: reproduce MPDS determinant codes; wrong region", "", "unchecked", "seen in search results", "none", "The validator rejects MPDS-style codes such as 10D1."),
]

LEVELS = {
 "scale": "A (least urgent) to E (most urgent). Under-triage costs more than over-triage; where sources are silent or conflict, take the higher level.",
 "tiers_basis": "SRC-IN-002 section 10.2, p.53-54: three call categories. Splitting them into five levels is a draft mapping for the clinician to confirm.",
 "levels": {
  "E": {"word": "Immediate", "nas_tier": 1, "rule": "cardiac or respiratory arrest, or imminent death (arrest pathway)"},
  "D": {"word": "Emergency", "nas_tier": 1, "rule": "every other time-critical case, including anything the sources are silent on within tier 1"},
  "C": {"word": "Urgent", "nas_tier": 2, "rule": "not immediately life-threatening but the source asks for monitoring and early transfer"},
  "B": {"word": "Standard", "nas_tier": 2, "rule": "tier 2 where the source says the condition is rarely life-threatening and no red flag is present"},
  "A": {"word": "Routine", "nas_tier": 3, "rule": "non-emergency or transport request only"},
 },
}

NAS_CATEGORIES = {
 "source": "SRC-IN-002 p.61-62 (emergency case data list)",
 "categories": ["obstetric", "newborn", "child (1 month to under 18 years, excluding newborns)", "road traffic injury",
                "other trauma (excluding road traffic injury and burns)", "burns", "cardiovascular", "poisoning",
                "hanging and drowning", "snake bite", "heat stroke", "other medical"],
 "not_covered_by_v1_0": ["newborn", "burns", "poisoning", "snake bite", "heat stroke", "hanging (drowning is covered by ARR-E-04)"],
}

COMPLAINTS = [
 # id, name, prefix, nemsis_code, nemsis_label, verified, note
 ("ARR", "cardiac or respiratory arrest", "ARR", "2301019", "Cardiac Arrest/Death", True, ""),
 ("CP", "chest pain", "CP", "2301021", "Chest Pain (Non-Traumatic)", True, ""),
 ("BR", "breathing problems", "BR", "2301013", "Breathing Problem", True, ""),
 ("STR", "stroke", "STR", "2301067", "Stroke/CVA", True, ""),
 ("UNC", "unconscious or fainting", "UNC", "2301077", "Unconscious/Fainting/Near-Fainting", False, "code inferred from list order in the v3.5 XSD page; verify"),
 ("SZ", "seizure", "SZ", "2301025", "Convulsions/Seizure", True, ""),
 ("BLD", "bleeding or trauma", "BLD", "2301045", "Hemorrhage/Laceration", True, "also 2301073 Traumatic Injury, 2301069 Traffic/Transportation Incident"),
 ("ALG", "allergic reaction", "ALG", "2301003", "Allergic Reaction/Stings", True, ""),
 ("ABD", "abdominal pain", "ABD", "2301001", "Abdominal Pain/Problems", True, ""),
 ("FALL", "fall", "FALL", "TODO_VERIFY", "Falls", False, "expected 2301033 by list order; not yet confirmed"),
 ("OTH", "non-emergency or transport request", "OTH", "TODO_VERIFY", "(no direct NEMSIS value)", False,
  "added only to carry the NAS tier 3 category (SRC-IN-002 p.54); not one of the 10 plan complaints"),
]

NELS = "SRC-IN-001"
PAIS = [
 {"pai_id": "PAI-CPR-ADULT", "applies_when": "adult or teenager not responding and not breathing normally",
  "steps": ["Lay the person face up on a firm flat surface (the floor).",
            "Kneel beside them. Put the heel of one hand on the centre of the chest, lower half of the breastbone, and the other hand on top.",
            "Push down hard and fast, about 100 to 120 times a minute, at least 5 cm deep, and let the chest come fully back up each time.",
            "Do not stop except when told to. Keep going until the crew takes over or the person starts to move or breathe normally."],
  "screening_questions": ["Is the person lying on a firm surface?"],
  "source": {"doc_id": NELS, "section": "Ch.1 CPR technique", "page": "9-10", "url": NELS_URL, "licence": "unchecked"},
  "todo": ["TODO_SOURCE: the manual is written for trained rescuers and includes rescue breaths. Clinician decides the lay-caller script (compression-only or with breaths) and the counting method."],
  "status": "draft"},
 {"pai_id": "PAI-CPR-CHILD", "applies_when": "child or infant not responding and not breathing normally",
  "steps": ["Lay the child on a firm flat surface.",
            "Child: one or two hands on the lower half of the breastbone. Infant: two fingers just below the nipple line.",
            "Push at least one third of the depth of the chest, 100 to 120 times a minute, letting the chest come fully up each time."],
  "screening_questions": ["Is it a child or a baby under one year?"],
  "source": {"doc_id": NELS, "section": "Ch.1 BLS in paediatric victims and age table", "page": "19-20, 27", "url": NELS_URL, "licence": "unchecked"},
  "todo": ["SOURCE_CONFLICT: the manual gives infant depth as about 5 cm on p.19-20 but about 4 cm on p.27. Steps use the one-third-of-chest rule that both pages share. Clinician to confirm.",
           "TODO_SOURCE: lay-caller script and whether to give breaths."],
  "status": "draft"},
 {"pai_id": "PAI-RECOVERY", "applies_when": "person is not awake but is breathing normally, or a seizure has stopped",
  "steps": ["Kneel beside them. Put the arm nearest you out at a right angle with the palm up.",
            "Bring the far arm across the chest and hold the back of that hand against their cheek. Bend the far knee.",
            "Roll them towards you onto their side. Tilt the head back so the mouth is open and pointing slightly down.",
            "Check their breathing every 2 minutes. If breathing stops, roll them onto their back and start chest compressions."],
  "screening_questions": ["Do you suspect a neck or back injury?"],
  "source": {"doc_id": NELS, "section": "Ch.1 Recovery position", "page": "17-18", "url": NELS_URL, "licence": "unchecked"},
  "todo": ["Clinician to add the rule for suspected neck injury (source p.54 lists the situations; no caller script given)."],
  "status": "draft"},
 {"pai_id": "PAI-BLEED-PRESSURE", "applies_when": "bleeding from a wound",
  "steps": ["Uncover the wound so you can see where the blood is coming from.",
            "Put a thick pad of clean cloth or gauze on it and press down firmly and keep pressing, for 5 to 10 minutes, without lifting to look.",
            "Keep the person lying down. If the bleeding stops, tie the pad in place with a bandage or strip of cloth."],
  "screening_questions": ["Is the blood spurting or soaking through the pad?"],
  "source": {"doc_id": NELS, "section": "Ch.4 Bleeding / haemorrhage control steps 1-4", "page": "52-53", "url": NELS_URL, "licence": "unchecked"},
  "todo": ["TODO_SOURCE: what to do if the pad soaks through (source covers packing and tourniquet for providers only)."],
  "status": "draft"},
 {"pai_id": "PAI-TOURNIQUET", "applies_when": "limb bleeding that direct pressure does not control",
  "steps": [], "screening_questions": ["Is the bleeding from an arm or leg?"],
  "source": {"doc_id": NELS, "section": "Ch.4 tourniquet steps 7-12 (provider-level)", "page": "53", "url": NELS_URL, "licence": "unchecked"},
  "todo": ["TODO_SOURCE: no lay-caller tourniquet script in the sources read. Provider reference: place 2-3 inches above the wound, note the time. Clinician to decide whether callers are told this."],
  "status": "needs_source"},
 {"pai_id": "PAI-AMPUTATED", "applies_when": "a body part has been cut off",
  "steps": ["Control the bleeding on the injured person first.",
            "Wrap the cut-off part in clean damp gauze or cloth and put it in a clean plastic bag.",
            "Put that bag inside a second container with crushed ice. Never put the part directly on ice and never let it freeze.",
            "Label it and send it with the person."],
  "screening_questions": ["Do you have the cut-off part with you?"],
  "source": {"doc_id": NELS, "section": "Ch.4 Care of amputated body part", "page": "56-57", "url": NELS_URL, "licence": "unchecked"},
  "todo": [], "status": "draft"},
 {"pai_id": "PAI-STING", "applies_when": "bee or wasp sting with the stinger visible and only a local reaction",
  "steps": ["Scrape the stinger out sideways with a thin stiff card. Do not squeeze it.",
            "Watch for trouble breathing, dizziness or swelling of the face and tell us at once if it starts."],
  "screening_questions": ["Is the stinger still in the skin?"],
  "source": {"doc_id": NELS, "section": "Ch.2 Bee sting", "page": "38-39", "url": NELS_URL, "licence": "unchecked"},
  "todo": [], "status": "draft"},
 {"pai_id": "PAI-SEIZURE", "applies_when": "person is having a seizure now",
  "steps": ["Move hard or sharp things away so they cannot hurt themselves.",
            "When the shaking stops, roll them onto their side (recovery position) and keep watching their breathing."],
  "screening_questions": ["Is the person pregnant?"],
  "source": {"doc_id": NELS, "section": "Ch.2 Seizures and D (disability) management", "page": "35, 37", "url": NELS_URL, "licence": "unchecked"},
  "todo": ["TODO_SOURCE: what not to do (restraining, objects in the mouth) is not stated in the pages read."],
  "status": "draft"},
 {"pai_id": "PAI-ECLAMPSIA-POSITION", "applies_when": "pregnant woman (20 weeks or more) with a seizure or severe headache and vision change",
  "steps": ["Lay her on her left side. If that is not possible, raise her right hip with a folded blanket or cushion.",
            "Stay with her and watch her breathing."],
  "screening_questions": ["How many weeks pregnant is she?"],
  "source": {"doc_id": NELS, "section": "Ch.3 Management of severe pre-eclampsia and eclampsia", "page": "44", "url": NELS_URL, "licence": "unchecked"},
  "todo": [], "status": "draft"},
 {"pai_id": "PAI-ACS-COMFORT", "applies_when": "suspected heart attack, person awake and breathing normally",
  "steps": [], "screening_questions": ["Is the person allergic to aspirin or bleeding anywhere?"],
  "source": {"doc_id": NELS, "section": "Ch.2 Chest pain / heart attack (crew actions)", "page": "38", "url": NELS_URL, "licence": "unchecked"},
  "todo": ["TODO_SOURCE: no caller-facing script in the sources read (position of comfort, rest, aspirin screening).",
           "CREW REFERENCE ONLY, NOT A CALLER STEP: the manual says the crew gives chewable aspirin 325 mg and atorvastatin 80 mg after tele-consultation if the patient is alert. Clinician decides whether any caller instruction about aspirin is allowed."],
  "status": "needs_source"},
 {"pai_id": "PAI-STROKE-TIME", "applies_when": "stroke symptoms",
  "steps": ["Note the exact time the symptoms started, or when the person was last seen normal, and tell the crew.",
            "If the person is not awake, put them in the recovery position."],
  "screening_questions": ["What time were they last completely normal?"],
  "source": {"doc_id": NELS, "section": "Ch.2 Stroke / paralysis", "page": "36-37", "url": NELS_URL, "licence": "unchecked"},
  "todo": ["TODO_SOURCE: whether to give anything by mouth."], "status": "draft"},
 {"pai_id": "PAI-DROWNING", "applies_when": "person pulled from water",
  "steps": ["Do not go into the water yourself; get the person out only if you can do it safely.",
            "If they are not responding, start chest compressions (see CPR). Dry the chest if a defibrillator arrives.",
            "Remove wet clothes and cover them with a dry blanket."],
  "screening_questions": ["Is the person out of the water?"],
  "source": {"doc_id": NELS, "section": "Ch.2 Drowning management", "page": "39", "url": NELS_URL, "licence": "unchecked"},
  "todo": ["Source says rescue breaths come first in drowning; lay-caller script TODO."], "status": "draft"},
 {"pai_id": "PAI-STILL", "applies_when": "possible neck, back or serious injury after a fall or crash",
  "steps": ["Keep the person as still as possible and do not move them unless there is danger such as fire or traffic.",
            "Do not try to straighten limbs. Do not remove a helmet unless told to; it needs two trained people."],
  "screening_questions": ["Is there any immediate danger where they are lying?"],
  "source": {"doc_id": NELS, "section": "Ch.4 Cervical spine stabilization; helmet removal; splinting", "page": "54, 57, 61", "url": NELS_URL, "licence": "unchecked"},
  "todo": ["DERIVED, not stated for callers: the pages describe provider techniques. Clinician must approve this lay wording."],
  "status": "draft"},
]

# red flags: phrase lists. 'source' is a page ref or TODO_SOURCE. These force RED_FLAG hand-off.
RED_FLAGS_GLOBAL = [
 ("not responding", "SRC-IN-001 p.5-6"), ("not answering", "SRC-IN-001 p.5-6"), ("unresponsive", "SRC-IN-001 p.5-6"),
 ("will not wake up", "SRC-IN-001 p.32"), ("not waking up", "SRC-IN-001 p.32"), ("unconscious", "SRC-IN-001 p.32"),
 ("collapsed", "TODO_SOURCE"), ("on the floor", "TODO_SOURCE (weak cue, keep for hand-off)"), ("passed out", "SRC-IN-001 p.32"),
 ("not breathing", "SRC-IN-001 p.8"), ("not breathing normally", "SRC-IN-001 p.8"), ("stopped breathing", "SRC-IN-001 p.8"),
 ("only gasping", "SRC-IN-001 p.8"), ("gasping", "SRC-IN-001 p.8"), ("no pulse", "SRC-IN-001 p.8"),
 ("blue lips", "TODO_SOURCE"), ("grey lips", "TODO_SOURCE"), ("turning blue", "TODO_SOURCE"),
 ("cannot breathe", "SRC-IN-001 p.34 (breathing assessment)"), ("severe breathlessness", "SRC-IN-001 p.34"),
 ("cannot speak", "SRC-IN-001 p.33"), ("swollen tongue", "SRC-IN-001 p.33"), ("swollen lips", "SRC-IN-001 p.33"), ("swollen face", "SRC-IN-001 p.33"),
 ("throat closing", "SRC-IN-001 p.33"), ("blood is spurting", "SRC-IN-001 p.52"), ("bleeding will not stop", "SRC-IN-001 p.52"),
 ("face is swollen", "SRC-IN-001 p.33"), ("lips are swollen", "SRC-IN-001 p.33"), ("lips swollen", "SRC-IN-001 p.33"), ("face swollen", "SRC-IN-001 p.33"),
 ("vomiting blood", "SRC-IN-001 p.31"), ("chest pain and fainted", "TODO_SOURCE"),
]
RED_FLAGS_BY_COMPLAINT = {
 "ARR": [("no pulse", "SRC-IN-001 p.8")],
 "CP": [("chest pain and fainted", "TODO_SOURCE"), ("cold and sweaty", "SRC-IN-001 p.34 (poor perfusion)"), ("clammy", "SRC-IN-001 p.34")],
 "BR": [("cannot speak full sentences", "SRC-IN-001 p.33"), ("noisy breathing", "SRC-IN-001 p.33 (stridor)"), ("drooling", "SRC-IN-001 p.33")],
 "STR": [("face drooping", "SRC-IN-001 p.37"), ("face is drooping", "SRC-IN-001 p.37"), ("slurred speech", "SRC-IN-001 p.37"), ("speech is slurred", "SRC-IN-001 p.37"), ("arm weakness", "SRC-IN-001 p.37")],
 "UNC": [("fainted more than once", "TODO_SOURCE")],
 "SZ": [("fits again and again", "TODO_SOURCE"), ("pregnant and fitting", "SRC-IN-001 p.42")],
 "BLD": [("blood is spurting", "SRC-IN-001 p.52"), ("pale and cold", "SRC-IN-001 p.52"), ("bone is visible", "SRC-IN-001 p.60-61")],
 "ALG": [("swelling of face", "SRC-IN-001 p.33"), ("throat is tight", "SRC-IN-001 p.33"), ("hives and breathless", "SRC-IN-001 p.33")],
 "ABD": [("vomiting blood", "SRC-IN-001 p.31"), ("black stools", "SRC-IN-001 p.35 (occult GI bleed)"), ("pregnant and bleeding", "SRC-IN-001 p.41")],
 "FALL": [("fell from height", "SRC-IN-001 p.54"), ("cannot move legs", "SRC-IN-001 p.54"), ("hit head and vomiting", "SRC-IN-001 p.54")],
}

def main():
    KB.mkdir(exist_ok=True)
    with open(KB / "SOURCES.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["doc_id", "title", "publisher", "url", "region", "language", "origin", "licence_status", "licence_notes",
                    "verification", "verification_note", "usable_for", "notes"])
        w.writerows(SOURCES)
    (KB / "levels.yaml").write_text(yaml.safe_dump(LEVELS, sort_keys=False, allow_unicode=True))
    (KB / "level_map.yaml").write_text(yaml.safe_dump({
        "status": "draft", "reviewed_by": None,
        "nas_tier_to_levels": {"1 life-threatening or time-critical": ["D", "E"], "2 urgent, not immediately life-threatening": ["B", "C"], "3 non-emergency or transport only": ["A"]},
        "within_tier_rules": {k: v["rule"] for k, v in LEVELS["levels"].items()},
        "source": "SRC-IN-002 p.53-54", "conflict_rule": "where sources are silent or conflict, take the higher level and flag it"},
        sort_keys=False, allow_unicode=True))
    (KB / "nas_categories.yaml").write_text(yaml.safe_dump(NAS_CATEGORIES, sort_keys=False, allow_unicode=True))
    (KB / "region.yaml").write_text(yaml.safe_dump({
        "region": "IN", "level": "national",
        "languages_v1_0": ["en-IN"], "languages_v1_1": ["hi", "state language (to be chosen with the pilot state)"],
        "state_layer": {"status": "not set", "suggested_default": "Karnataka (Bengaluru), because the team and console fixtures are there; confirm with your guide"},
        "emergency_numbers": {"single_emergency_number": "112", "ambulance": ["108", "102"], "source": "SRC-IN-002 p.20, p.53"},
        "protocol_source_rule": "a rule's primary source must be national (India) and at least 'read' (draft) or 'licence_ok' (freeze)",
        "excluded": ["US, Canadian or other-country protocol text", "real-call datasets from other regions"]},
        sort_keys=False, allow_unicode=True))
    comps = {"region": "IN", "kb_version": "v1.0-draft", "complaints": []}
    for cid, name, prefix, code, label, ok, note in COMPLAINTS:
        comps["complaints"].append({"complaint_id": cid, "name": name, "prefix": prefix,
            "nemsis_tag": {"element": "eDispatch.01", "code": code, "label": label, "verified": ok, "note": note},
            "in_scope_v1": cid != "OTH", "region": "IN"})
    (KB / "complaints.yaml").write_text(yaml.safe_dump(comps, sort_keys=False, allow_unicode=True))
    with open(KB / "pre_arrival.jsonl", "w") as f:
        for p in PAIS:
            p["region"] = "IN"
            f.write(json.dumps(p, ensure_ascii=False) + "\n")
    rf = {"region": "IN", "global": [{"phrase": p, "source": s} for p, s in RED_FLAGS_GLOBAL],
          "by_complaint": {k: [{"phrase": p, "source": s} for p, s in v] for k, v in RED_FLAGS_BY_COMPLAINT.items()},
          "rule": "Any hit forces a RED_FLAG hand-off regardless of confidence (project plan)."}
    rf["by_complaint"]["OTH"] = [{"phrase": "not breathing", "source": "SRC-IN-001 p.8"}]
    (KB / "red_flags.yaml").write_text(yaml.safe_dump(rf, sort_keys=False, allow_unicode=True))
    print("wrote sources, levels, level_map, nas_categories, region, complaints, pre_arrival, red_flags")

if __name__ == "__main__":
    main()
