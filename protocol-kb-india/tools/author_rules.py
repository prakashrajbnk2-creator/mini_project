"""Authoring helper (part 2): writes kb/rules.jsonl (sourced rules) and kb/pending_rules.jsonl.

A rule is in rules.jsonl ONLY if every part of it points to a page of an Indian source I actually read:
  SRC-IN-001 NELS Paramedics manual pp.1-63   SRC-IN-002 NAS 2026 pp.1-80
Each rule carries an `evidence` list: which page supports which part (conditions, response, pre_arrival, level_tier).
Rules the sources cannot support go to pending_rules.jsonl with what document would unblock them.
Levels are DRAFT and map from the NAS tiers (see kb/level_map.yaml); a clinician signs them.
"""
import json, pathlib
from author_base import ROOT, NELS_URL, NAS_URL, COMPLAINTS

NEMS = {c[0]: c[3] for c in COMPLAINTS}
N, A = "SRC-IN-001", "SRC-IN-002"
URL = {N: NELS_URL, A: NAS_URL}

def ev(doc, page, section, supports, summary):
    return {"doc_id": doc, "page": str(page), "section": section, "supports": supports, "summary": summary}

def n(page, section, supports, summary):
    return ev(N, page, section, supports, summary)

def a(page, section, supports, summary):
    return ev(A, page, section, supports, summary)

NAS_T1 = lambda why: a("53", "10.2 Core functions of the call centre: triage calls", ["level_tier"], why)
NAS_T2 = lambda why: a("54", "10.2 triage categories: urgent but not immediately life-threatening", ["level_tier", "response"], why)
NAS_ALS = a("26", "3.1 Road ambulances: Type D (ALS) and Type C (BLS)", ["response"], "Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.")
NAS_PAI = a("55", "10.5 Ambulance dispatch and coordination", ["pre_arrival"], "Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.")

RULES = []
def R(rid, title, tier, tier_basis, within, nas_cat, cond, logic, qs, resp, pai, flags, esc, kw, neg, evidence, todo=None, nas_cat_alt=None):
    cid, level = rid.split("-")[0], rid.split("-")[1]
    prim = next(e for e in evidence if "conditions" in e["supports"])
    RULES.append({
        "rule_id": rid, "complaint_id": cid, "level": level, "region": "IN", "nas_category": nas_cat, "nas_category_alt": nas_cat_alt,
        "level_tier": {"nas_tier": tier, "basis": tier_basis}, "level_within_tier": within,
        "title": title, "conditions": cond, "conditions_logic": logic, "key_questions": qs, "response": resp,
        "pre_arrival_ids": pai, "red_flags": flags, "escalate_to_rule_ids": esc, "keywords": kw, "negative_context": neg,
        "nemsis_tag": NEMS[cid],
        "source": {"doc_id": prim["doc_id"], "section": prim["section"], "page": prim["page"], "url": URL[prim["doc_id"]], "licence": "unchecked"},
        "evidence": evidence, "todo": todo or [], "kb_version": "v1.0-draft", "status": "draft", "reviewed_by": None, "reviewed_on": None})

ARR_E = "arrest pathway: level E is reserved for arrest or imminent death (draft)"
D_CONS = "tier 1 but the sources do not separate D from E here; D is the conservative default (draft)"
TOP = "Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line."
OT = "other trauma (excluding road traffic injury and burns)"

# ---------------- ARR ----------------
R("ARR-E-01", "Adult not responding and not breathing normally", 1, "NAS p.53 lists 'unconscious' as time-critical; NELS p.8-9 defines the arrest signs", ARR_E, "cardiovascular",
  ["adult or teenager", "not responding when spoken to or tapped", "not breathing, or only gasping"], "all",
  ["Is he awake and answering you?", "Is he breathing normally, or only gasping?", "Is anyone with you who can help?"],
  TOP + " Guide chest compressions. Ask someone to bring a defibrillator (AED).", ["PAI-CPR-ADULT"], ["unresponsive", "not breathing", "gasping"], [],
  ["collapsed", "not answering", "not breathing", "gasping", "on the floor", "unconscious", "no pulse"], ["breathing normally", "is awake", "responding"],
  [n("5-6", "Ch.1 Approach: assess responsiveness", ["conditions"], "A person who does not answer or move purposefully may be in cardiac arrest; call for help."),
   n("8-9", "Ch.1 Assess breathing; three clinical situations", ["conditions"], "No breathing or only gasping means arrest; if breathing or pulse cannot be judged, assume arrest."),
   n("10", "Ch.1 Technique of chest compression", ["pre_arrival"], "Firm surface; centre of chest; rate 100-120 per minute; at least 5 cm; let the chest recoil."),
   NAS_T1("Unconscious patients are listed as time-critical."), NAS_ALS, NAS_PAI])
R("ARR-E-02", "Child or infant not responding and not breathing normally", 1, "NAS p.53 (unconscious) and NELS p.19 (children)", ARR_E, "child (1 month to under 18 years, excluding newborns)",
  ["child or infant", "not responding", "not breathing, or only gasping"], "all",
  ["How old is the child?", "Is the child breathing normally, or only gasping?"],
  TOP + " Guide chest compressions for a child or infant.", ["PAI-CPR-CHILD"], ["unresponsive", "not breathing"], [],
  ["baby", "infant", "child", "not breathing", "limp", "blue"], ["breathing normally", "crying"],
  [n("19", "Ch.1 BLS in paediatric victims", ["conditions"], "Gasping in a child is not normal breathing and signals arrest; start compressions."),
   n("27", "Ch.1 adult / child / infant comparison table", ["conditions", "pre_arrival"], "Compression site, depth and rate differ by age; rate 100-120 per minute."),
   NAS_T1("Unconscious patients are listed as time-critical."), NAS_ALS, NAS_PAI],
  todo=["SOURCE_CONFLICT: infant compression depth is about 5 cm on p.19-20 and about 4 cm on p.27 of the manual. NELS also says a lone rescuer starts CPR before calling for a child; dispatcher scripts differ. Clinician to settle. Newborn (under 1 month) is a separate NAS category and is not covered."])
R("ARR-E-03", "Not responding and caller cannot tell if breathing is normal", 1, "NAS p.53 (unconscious); NELS p.8 caution", ARR_E, "cardiovascular",
  ["not responding", "caller unsure whether the person is breathing normally"], "all",
  ["Can you see the chest or belly rising and falling?", "Can you watch for 10 seconds and tell me if there is a breath?"],
  TOP + " Treat as arrest until the caller confirms normal breathing.", ["PAI-CPR-ADULT"], ["unresponsive"], ["ARR-E-01"],
  ["not sure", "cannot tell", "maybe breathing", "not answering"], ["breathing normally"],
  [n("8", "Ch.1 Assess breathing (caution)", ["conditions", "level_tier"], "If breathing or pulse cannot be determined, assume the person is in cardiopulmonary arrest."),
   n("8", "Ch.1 How to assess the time", ["conditions"], "Breathing is judged over no more than 10 seconds."),
   NAS_T1("Unconscious patients are listed as time-critical."), NAS_ALS, NAS_PAI])
R("ARR-E-04", "Person pulled from water and not responding", 1, "NAS p.53 (unconscious); NELS p.39 drowning", ARR_E, "hanging and drowning",
  ["pulled from water or was under water", "not responding"], "all",
  ["Is the person out of the water?", "Are they breathing normally?"],
  TOP + " Tell the caller not to enter the water.", ["PAI-DROWNING", "PAI-CPR-ADULT"], ["unresponsive"], ["ARR-E-01"],
  ["drowned", "drowning", "fell in water", "pool", "well", "pond", "river", "sea"], ["swimming fine"],
  [n("39", "Ch.2 Drowning management", ["conditions", "pre_arrival"], "Scene safety first; if unconscious start CPR; ventilation matters most; dry the chest before AED pads; remove wet clothes."),
   NAS_T1("Unconscious patients are listed as time-critical."), NAS_ALS, NAS_PAI])

# ---------------- CP ----------------
R("CP-E-01", "Chest pain or 'heart attack' with collapse", 1, "NAS p.53 lists chest pain and unconscious as time-critical", ARR_E, "cardiovascular",
  ["chest pain or 'heart attack' reported", "collapsed, or not responding"], "all",
  ["Is he awake and answering you?", "Is he breathing normally?"], TOP + " Follow the arrest rule if he is not breathing normally.", ["PAI-CPR-ADULT"], ["collapsed", "unresponsive"], ["ARR-E-01"],
  ["heart attack", "chest pain", "collapsed", "fell down"], ["last year", "on tv"],
  [n("8-9", "Ch.1 Assess breathing; three clinical situations", ["conditions"], "A collapsed, unresponsive person with abnormal breathing is treated as arrest."),
   n("38", "Ch.2 Chest pain / heart attack", ["conditions"], "Heart attack is managed with early ECG and transfer to a heart-care centre."),
   NAS_T1("Chest pain and unconscious are listed as time-critical."), NAS_ALS, NAS_PAI])
R("CP-D-01", "Chest pain now, awake and breathing normally", 1, "NAS p.53 lists chest pain as time-critical", D_CONS, "cardiovascular",
  ["chest pain or 'heart attack' reported now", "awake and answering", "breathing normally"], "all",
  ["Is the pain there right now?", "Is he awake and answering you?", "Can he speak in full sentences?"],
  "High-priority ambulance with ECG capability (advanced life support if available). The crew arranges tele-ECG and the destination.", ["PAI-ACS-COMFORT"], [], ["CP-D-02", "CP-E-01"],
  ["chest pain", "heart attack", "pressure in chest", "tight chest"], ["not a heart attack", "last year", "on tv"],
  [n("38", "Ch.2 Chest pain / heart attack", ["conditions", "response"], "Get an ECG and a tele-opinion; take the patient to the nearest heart-care centre; keep an AED ready on the way."),
   n("1, 40", "Introduction and Ch.2 summary", ["level_tier"], "Heart attack is named as a time-sensitive emergency."),
   NAS_T1("Chest pain is listed as time-critical."),
   a("78", "Annexure 3 EMT terms of reference", ["response"], "ECGs and defibrillators are used in advanced life-support settings."), NAS_PAI],
  todo=["TODO_SOURCE: typical features (pressure, spread to arm or jaw, sweating) are not listed in the pages read. NELS p.38 gives crew-only drug steps; no caller script.",
        "Clinician: confirm D vs E for awake, breathing, pain-now cases."])
R("CP-D-02", "Chest pain with breathlessness, cold sweaty skin, near-fainting or trouble speaking", 1, "NAS p.53 (chest pain); NELS p.34 poor perfusion signs", D_CONS, "cardiovascular",
  ["chest pain or 'heart attack' reported", "cannot speak full sentences, or severe breathlessness, or cold clammy skin, or feels faint"], "all",
  ["Can he speak in full sentences?", "Is his skin cold and sweaty?", "Did he faint or nearly faint?"],
  "High-priority ambulance, advanced life support if available.", ["PAI-ACS-COMFORT"], ["cold and sweaty", "chest pain and fainted"], ["CP-E-01"],
  ["sweating", "clammy", "breathless", "faint", "giddy"], ["not a heart attack"],
  [n("34", "Ch.2 Circulation assessment", ["conditions"], "Cool moist extremities, delayed refill, low blood pressure and fast breathing signal poor perfusion."),
   n("36", "Ch.2 Breathless patient", ["conditions"], "Breathlessness calls for ECG and tele-ECG opinion."),
   NAS_T1("Chest pain is listed as time-critical."), NAS_ALS, NAS_PAI],
  todo=["The lay wording 'cold sweaty skin' is derived from the provider terms on p.34; clinician to approve."])

# ---------------- BR ----------------
R("BR-E-01", "Breathing too slow, too shallow or stopping", 1, "NELS p.32-34 ABCDE treats breathing failure as an immediate threat; NAS p.53 examples do not name breathing problems", ARR_E, "other medical",
  ["breathing very slow, very shallow, or stopping and starting", "drowsy or hard to wake"], "any",
  ["Is he awake and answering you?", "Is the chest moving?"], TOP, ["PAI-RECOVERY"], ["not breathing normally"], ["ARR-E-01"],
  ["stopped breathing", "breathing slowly", "barely breathing", "gasping"], ["breathing normally"],
  [n("34", "Ch.2 Breathing assessment and management", ["conditions", "level_tier"], "Breathing that is too slow or shallow needs ventilation support at once."),
   NAS_ALS, NAS_PAI],
  todo=["Tier is derived from NELS, not named in the NAS examples; clinician to confirm."])
R("BR-D-01", "Severe breathlessness or noisy breathing", 1, "NELS p.33-34 airway and breathing red flags; NAS p.53 examples do not name breathing problems", D_CONS, "other medical",
  ["cannot speak full sentences", "blue or grey lips", "high-pitched noisy breathing (stridor)", "swollen face, lips or tongue", "drooling or cannot swallow saliva"], "any",
  ["Can he say a full sentence without stopping for breath?", "Is there swelling of the face or lips?"],
  "High-priority ambulance, advanced life support if available.", [], ["cannot speak full sentences", "noisy breathing", "drooling"], ["ALG-E-01", "BR-E-01"],
  ["cannot breathe", "breathless", "wheezing", "choking", "stridor", "struggling to breathe"], ["breathing fine"],
  [n("33", "Ch.2 Airway assessment", ["conditions", "level_tier"], "Inability to talk normally, stridor, hoarseness, drooling or abnormal swelling signal a threatened airway."),
   n("34", "Ch.2 Breathing assessment", ["conditions"], "Accessory muscle use, chest indrawing and nasal flaring show increased work of breathing."),
   NAS_ALS, NAS_PAI],
  todo=["TODO_SOURCE: 'blue or grey lips' is not stated in the pages read; kept as a red flag only.", "Tier derived from NELS; clinician to confirm."])

# ---------------- STR ----------------
R("STR-E-01", "Stroke signs with no response or abnormal breathing", 1, "NAS p.53 (unconscious); NELS p.36 recovery position", ARR_E, "other medical",
  ["stroke signs", "not responding, or not breathing normally"], "all",
  ["Is he awake and answering you?", "Is he breathing normally?"], TOP, ["PAI-RECOVERY", "PAI-STROKE-TIME"], ["unresponsive"], ["ARR-E-01", "UNC-D-01"],
  ["stroke", "paralysis", "not responding"], ["last year"],
  [n("36-37", "Ch.2 Stroke / paralysis", ["conditions"], "Note onset time; place an unconscious patient in the recovery position."),
   n("8-9", "Ch.1 Assess breathing", ["conditions"], "Abnormal breathing in an unresponsive person is arrest."),
   NAS_T1("Unconscious patients are listed as time-critical."), NAS_ALS, NAS_PAI])
R("STR-D-01", "New stroke symptoms within about 4.5 hours", 1, "NELS p.1 and p.37 name stroke as time-sensitive; NAS p.29 lists stroke among key emergencies", D_CONS, "other medical",
  ["sudden face droop, arm or leg weakness, slurred or absent speech, trouble walking, double or lost vision, or sudden terrible headache with dizziness or vomiting", "started within about 4.5 hours, or time unknown"], "all",
  ["What time did it start, or when was he last normal?", "Can he smile, lift both arms and speak clearly?"],
  "High-priority ambulance. Tell the crew the exact start time. The crew picks a stroke-capable hospital with CT.", ["PAI-STROKE-TIME"], ["face drooping", "slurred speech", "arm weakness"], ["STR-E-01"],
  ["stroke", "paralysis", "face drooping", "mouth crooked", "slurred speech", "one side weak", "arm weak"], ["last year", "years ago"],
  [n("37", "Ch.2 Stroke symptoms ('New FAST') and 4.5 hour window", ["conditions", "response"], "Nausea/vomiting, eye signs, walking trouble, facial droop, arm weakness, speech change, terrible headache; within 4.5 hours go to a centre with CT."),
   n("36", "Ch.2 Stroke / paralysis", ["conditions", "pre_arrival"], "Note the time of onset."),
   n("1, 40", "Introduction and Ch.2 summary", ["level_tier"], "Stroke is named as a time-sensitive emergency."), NAS_ALS, NAS_PAI])
R("STR-D-02", "Stroke symptoms that started more than 4.5 hours ago or are improving", 1, "no source lowers the urgency; NELS p.37 gives only the 4.5 hour treatment window", D_CONS, "other medical",
  ["stroke symptoms present earlier", "started more than 4.5 hours ago, or improving"], "any",
  ["When exactly did it start?", "Is he better or the same now?"], "High-priority ambulance, advanced life support if available (conservative default).", ["PAI-STROKE-TIME"], [], ["STR-D-01"],
  ["stroke", "weakness", "speech was slurred", "got better"], ["last year"],
  [n("37", "Ch.2 Stroke 4.5 hour window", ["conditions"], "The manual states only the 4.5 hour window for treatment."),
   n("1, 40", "Introduction and Ch.2 summary", ["level_tier"], "Stroke is named as time-sensitive."), NAS_ALS],
  todo=["Clinician: whether stroke beyond 4.5 hours may be tier 2. Until then, higher level applies (KB rule 5)."])

# ---------------- UNC ----------------
R("UNC-E-01", "Not responding and not breathing normally", 1, "NAS p.53 (unconscious); NELS p.8-9", ARR_E, "other medical",
  ["not responding", "not breathing normally"], "all", ["Is he breathing normally, or only gasping?"], TOP + " Guide chest compressions.", ["PAI-CPR-ADULT"], ["unresponsive", "not breathing"], ["ARR-E-01"],
  ["unconscious", "collapsed", "not breathing"], ["breathing normally"],
  [n("8-9", "Ch.1 Check pulse and breathing", ["conditions"], "Abnormal or absent breathing in an unresponsive person is arrest."), NAS_T1("Unconscious patients are listed as time-critical."), NAS_ALS, NAS_PAI])
R("UNC-D-01", "Not responding but breathing normally", 1, "NAS p.53 lists unconscious as time-critical", D_CONS, "other medical",
  ["not responding", "breathing normally"], "all", ["Is he breathing normally?", "Is there vomit in the mouth?"],
  "High-priority ambulance. Check breathing every 2 minutes.", ["PAI-RECOVERY"], ["unresponsive"], ["UNC-E-01"],
  ["unconscious", "passed out", "not waking", "senseless"], [],
  [n("9", "Ch.1 Victim breathing normally with a pulse", ["conditions", "pre_arrival"], "Monitor, reassess every 2 minutes, recovery position, early transfer."),
   n("32-33", "Ch.2 AVPU and unconscious patient", ["conditions"], "Open and protect the airway in an unresponsive patient."),
   n("17-18", "Ch.1 Recovery position", ["pre_arrival"], "Steps for placing a breathing, unresponsive person on their side."),
   NAS_T1("Unconscious patients are listed as time-critical."), NAS_ALS, NAS_PAI],
  todo=["Clinician: recovery position changes if a neck injury is possible."])
R("UNC-D-02", "Awake but confused, drowsy, or only responding to voice or pain", 1, "NAS p.53 unconscious category; NELS p.32 AVPU", D_CONS, "other medical",
  ["awake but confused or drowsy", "responds only when spoken to loudly or hurt"], "any",
  ["Does he know where he is and who you are?", "Does he have diabetes or take sugar medicines?"],
  "High-priority ambulance.", ["PAI-RECOVERY"], [], ["UNC-D-01"],
  ["confused", "drowsy", "not making sense", "sugar low"], [],
  [n("32", "Ch.2 AVPU scale", ["conditions"], "Consciousness ranges from alert through responds to voice or pain to unresponsive."),
   n("35", "Ch.2 Disability assessment and management", ["conditions", "response"], "Altered mental status: protect the airway; check blood glucose; give glucose if low."),
   NAS_T1("Unconscious patients are listed as time-critical."), NAS_ALS, NAS_PAI],
  todo=["Clinician: confirm D for altered but responsive patients."])
R("UNC-C-01", "Collapsed or fainted, now responding and breathing normally", 2, "NELS p.6 and p.9: a responding, breathing person is unlikely to be in arrest but needs monitoring and early transfer; NAS p.54 tier 2", "tier 2 needing monitoring and early transfer (draft)", "other medical",
  ["fainted or collapsed", "now responding and answering", "breathing normally"], "all",
  ["Is he fully awake and talking normally?", "Any chest pain, breathlessness or injury?"], "Urgent ambulance. Re-ask if anything changes.", ["PAI-RECOVERY"], [], ["CP-D-02", "ABD-D-02", "UNC-D-02"],
  ["fainted", "blacked out", "giddy", "dizzy"], ["on tv"],
  [n("6", "Ch.1 Assess responsiveness", ["conditions", "level_tier"], "A person who responds is unlikely to be in arrest but needs constant monitoring and fast transfer."),
   n("9", "Ch.1 Victim breathing normally with a pulse", ["conditions", "response"], "Assess every 2 minutes; recovery position; transfer early."),
   NAS_T2("Urgent but not immediately life-threatening."), NAS_PAI],
  todo=["Clinician: lowest level allowed for a fully recovered single faint is not stated in any source read."])

# ---------------- SZ ----------------
R("SZ-E-01", "Seizure with blue lips or no normal breathing afterwards", 1, "NELS p.8 arrest signs; NAS p.53 seizure", ARR_E, "other medical",
  ["had a seizure", "not breathing normally or blue lips"], "all", ["Is he breathing now?", "Are his lips blue?"], TOP, ["PAI-RECOVERY"], ["not breathing", "blue lips"], ["ARR-E-01"],
  ["seizure", "fits", "not breathing", "blue"], [],
  [n("8-9", "Ch.1 Assess breathing", ["conditions"], "Absent or abnormal breathing means arrest."), NAS_T1("Seizure is listed as time-critical."), NAS_ALS, NAS_PAI])
R("SZ-D-01", "Seizure happening now", 1, "NAS p.53 lists seizure as time-critical", D_CONS, "other medical",
  ["shaking or jerking movements happening now"], "all", ["Is he shaking right now?", "How long has it been going on?", "Is he pregnant?"],
  "High-priority ambulance.", ["PAI-SEIZURE"], [], ["SZ-E-01", "SZ-D-03"],
  ["seizure", "fits", "convulsion", "shaking", "jerking"], ["on tv"],
  [n("35, 37", "Ch.2 Disability and Seizures", ["conditions", "pre_arrival"], "Active seizure: recovery position, prevent injury, crew treats after tele-consult; check oxygen."), NAS_T1("Seizure is listed as time-critical."), NAS_ALS, NAS_PAI])
R("SZ-D-02", "Seizure has stopped but he is drowsy or confused", 1, "NAS p.53 lists seizure as time-critical; no source lowers it", D_CONS, "other medical",
  ["seizure stopped", "drowsy or confused"], "all", ["When did it stop?", "Is he breathing normally?"], "High-priority ambulance (conservative default).", ["PAI-RECOVERY"], [], ["SZ-D-01"],
  ["seizure stopped", "sleepy after fit", "confused after fit"], [],
  [n("37", "Ch.2 Seizures", ["conditions", "pre_arrival"], "After a seizure place the patient in the recovery position and check oxygen."), NAS_T1("Seizure is listed as time-critical."), NAS_ALS, NAS_PAI],
  todo=["Clinician: whether a patient who has fully recovered from a usual seizure can be tier 2."])
R("SZ-D-03", "Pregnant woman with a seizure, or severe headache and vision change", 1, "NAS p.53 lists labour with convulsions as time-critical; NELS p.42-44 eclampsia", D_CONS, "obstetric",
  ["pregnant, 20 weeks or more", "seizure, or severe headache with vision change"], "all", ["How many weeks pregnant is she?", "Is she having a fit now?"],
  "High-priority ambulance. The crew takes her to a facility that can manage childbirth complications.", ["PAI-ECLAMPSIA-POSITION"], ["pregnant and fitting"], ["SZ-E-01"],
  ["pregnant", "fits", "headache", "vision"], [],
  [n("42", "Ch.3 Severe pre-eclampsia and eclampsia", ["conditions"], "Severe headache, visual disturbance, abdominal pain or vomiting; eclampsia is pre-eclampsia with seizure."),
   n("44", "Ch.3 Management", ["response", "pre_arrival"], "Rapid transport to an obstetric facility; left side or right hip raised after 20 weeks."),
   NAS_T1("Labour with bleeding or convulsions is listed as time-critical."), NAS_ALS, NAS_PAI])

# ---------------- BLD ----------------
R("BLD-E-01", "Heavy or spurting bleeding, bleeding that will not stop, or signs of shock", 1, "NAS p.53 lists severe trauma as time-critical; NELS p.52 haemorrhage control comes first", ARR_E, OT,
  ["blood spurting, soaking through pads, or will not stop with firm pressure", "pale, cold and clammy, or drowsy"], "any",
  ["Where is the blood coming from?", "Is it spurting or soaking through the cloth?", "Is he pale and drowsy?"],
  TOP, ["PAI-BLEED-PRESSURE", "PAI-TOURNIQUET"], ["blood is spurting", "bleeding will not stop", "pale and cold"], ["ARR-E-01"],
  ["bleeding", "blood", "spurting", "will not stop", "deep cut", "accident"], ["stopped bleeding"],
  [n("52", "Ch.4 Bleeding / haemorrhage control", ["conditions", "level_tier"], "Haemorrhage control takes priority; shock features are cool clammy skin, fast pulse, low pressure, altered sensorium."),
   n("52-53", "Ch.4 Approach to haemorrhage control steps 1-6", ["pre_arrival"], "Expose the wound, pad and press firmly for 5-10 minutes."),
   NAS_T1("Severe trauma is listed as time-critical."), NAS_ALS, NAS_PAI],
  nas_cat_alt="road traffic injury")
R("BLD-D-01", "Serious injury mechanism with neck or back pain, confusion, numbness or weakness", 1, "NAS p.53 lists severe trauma as time-critical; NELS p.54 lists dangerous mechanisms", D_CONS, "road traffic injury",
  ["road crash, two-wheeler crash or fall from height", "neck or back pain, confusion, numbness, weakness or cannot move"], "all",
  ["What happened?", "Is he awake? Can he move his arms and legs?"], "High-priority ambulance; trauma-capable crew.", ["PAI-STILL", "PAI-BLEED-PRESSURE"], ["cannot move legs"], ["BLD-E-01"],
  ["road accident", "bike accident", "two wheeler", "hit by vehicle", "helmet", "crash", "fell from height"], ["no injury"],
  [n("54", "Ch.4 Cervical spine: scenarios with possible injury", ["conditions", "level_tier"], "Dangerous mechanism, neck pain, altered mental status, neurological deficit, visible deformity."),
   NAS_T1("Severe trauma is listed as time-critical."), NAS_ALS, NAS_PAI],
  todo=["Helmet advice: NELS p.57-58 needs two trained rescuers; lay script is derived (see PAI-STILL)."], nas_cat_alt=OT)
R("BLD-D-02", "Body part cut off, or bone visible through the skin", 1, "NAS p.53 severe trauma; NELS p.56-57 and 60-61", D_CONS, OT,
  ["body part cut off, or bone visible through the skin"], "any", ["Do you have the cut-off part?", "Is the bleeding under control?"],
  "High-priority ambulance.", ["PAI-AMPUTATED", "PAI-BLEED-PRESSURE"], ["bone is visible"], ["BLD-E-01"],
  ["amputated", "cut off", "finger cut off", "bone visible", "open fracture"], [],
  [n("56-57", "Ch.4 Care of amputated body part", ["conditions", "pre_arrival"], "Clean, wrap in moist sterile gauze, bag, place on crushed ice in a second container; never freeze."),
   n("60-61", "Ch.4 Splinting of broken limb", ["conditions"], "Open fractures need washing, neurovascular check and splinting by the crew."),
   NAS_T1("Severe trauma is listed as time-critical."), NAS_ALS, NAS_PAI])
R("BLD-C-01", "Bleeding controlled with pressure, alert, no serious mechanism", 2, "NELS p.52 step 4; NAS p.54 tier 2", "tier 2: reassess after 10 minutes and secure the dressing (draft)", OT,
  ["bleeding has stopped or is controlled with pressure", "awake and alert", "no serious injury mechanism"], "all", ["Has the bleeding stopped?", "How did it happen?"],
  "Urgent ambulance; crew checks the wound.", ["PAI-BLEED-PRESSURE"], [], ["BLD-E-01", "BLD-D-01"],
  ["cut", "bleeding controlled", "stopped bleeding"], ["will not stop"],
  [n("52", "Ch.4 Approach to haemorrhage control step 4", ["conditions", "response"], "If bleeding is controlled after the pressure period, secure the dressing; otherwise escalate."), NAS_T2("Urgent but not immediately life-threatening."), NAS_PAI],
  todo=["Clinician: whether a minor controlled cut can be level B or A (no source states it)."])

# ---------------- ALG ----------------
R("ALG-E-01", "Swelling of face, lips or tongue, noisy breathing or collapse after a sting, food or medicine", 1, "NELS p.33-34 airway and anaphylaxis signs; NAS p.53 examples do not name anaphylaxis", ARR_E, "other medical",
  ["swelling of face, lips or tongue, or noisy breathing, or trouble swallowing, or faint or collapsed", "after a sting, food or medicine"], "all",
  ["Is his face, lip or tongue swollen?", "Is he struggling to breathe?", "What did he eat, take or get stung by?"],
  TOP + " Crew may give intramuscular adrenaline per protocol (NELS p.33).", [], ["swelling of face", "throat is tight", "hives and breathless"], ["ARR-E-01"],
  ["allergy", "allergic", "swelling", "face swollen", "lips swollen", "sting", "hives", "cannot breathe"], ["no swelling"],
  [n("33", "Ch.2 Airway assessment and management", ["conditions", "response", "level_tier"], "Stridor with swelling or hives suggests severe allergic reaction and is treated at once with intramuscular adrenaline, an immediate airway threat."),
   n("34", "Ch.2 Breathing management", ["conditions"], "Concern for anaphylaxis calls for intramuscular adrenaline."),
   n("38-39", "Ch.2 Bee sting", ["conditions"], "Low blood pressure or breathing difficulty after a sting needs adrenaline."), NAS_ALS, NAS_PAI],
  todo=["Tier derived from NELS; clinician to confirm."])
R("ALG-C-01", "Local sting reaction only, breathing normal", 2, "NELS p.38-39: watch and monitor; NAS p.54 tier 2", "tier 2 with monitoring (draft)", "other medical",
  ["pain or swelling only at the sting site", "breathing normally"], "all",
  ["Is the stinger still in?", "Any swelling of face, dizziness or trouble breathing?"], "Urgent ambulance; tell us at once if symptoms spread.", ["PAI-STING"], [], ["ALG-E-01"],
  ["bee sting", "wasp sting", "stung"], ["swelling of face"],
  [n("38-39", "Ch.2 Bee sting", ["conditions", "pre_arrival", "response"], "Watch for low blood pressure or breathing difficulty; monitor BP and SpO2; remove a visible stinger with a thin card."), NAS_T2("Urgent but not immediately life-threatening."), NAS_PAI],
  todo=["Clinician: whether a purely local reaction can be B."])
R("ALG-C-02", "Widespread hives or rash, breathing normal, no facial swelling", 2, "NELS p.35 and p.33; NAS p.54 tier 2", "tier 2, conservative (draft)", "other medical",
  ["widespread hives or rash", "breathing normally", "no facial swelling"], "all", ["Is the rash all over?", "Is his breathing normal?"], "Urgent ambulance.", [], [], ["ALG-E-01"],
  ["hives", "rash", "itching all over"], [],
  [n("35", "Ch.2 Exposure assessment", ["conditions"], "Hives can indicate an allergic reaction."), n("33", "Ch.2 Airway assessment", ["conditions"], "Rash with stridor suggests anaphylaxis."), NAS_T2("Urgent but not immediately life-threatening.")],
  todo=["TODO_SOURCE: urgency of widespread hives with normal breathing is not stated."])

# ---------------- ABD ----------------
R("ABD-D-01", "Vomiting blood, or severe pain with pale cold skin or fainting", 1, "NELS p.31, 34-35: blood in vomit and shock signs; NAS tier 1 is derived", D_CONS, "other medical",
  ["vomiting blood, or signs of internal bleeding", "severe pain with pale cold clammy skin or fainting"], "any",
  ["Is he vomiting blood?", "Is he pale and cold or did he faint?"], "High-priority ambulance.", [], ["vomiting blood"], ["UNC-D-01"],
  ["vomiting blood", "blood in vomit", "stomach pain", "faint"], [],
  [n("31", "Ch.2 Medical emergencies: stomach", ["conditions"], "Blood in vomit is listed among stomach emergencies."),
   n("34-35", "Ch.2 Circulation assessment", ["conditions", "level_tier"], "Poor perfusion needs fluids; remember occult gastrointestinal bleeding."), NAS_ALS, NAS_PAI],
  todo=["'Black stools' is not in the pages read and was left out."])
R("ABD-D-02", "Pregnant woman with abdominal pain or vaginal bleeding, or severe headache and vision change", 1, "NAS p.53 lists labour with bleeding or convulsions as time-critical; NELS p.41-44", D_CONS, "obstetric",
  ["pregnant, 20 weeks or more", "abdominal pain, or vaginal bleeding, or severe headache with vision change"], "all", ["How many weeks pregnant is she?", "Is she bleeding or in severe pain?"],
  "High-priority ambulance.", [], ["pregnant and bleeding"], ["SZ-D-03"],
  ["pregnant", "bleeding", "stomach pain", "labour"], [],
  [n("41-42", "Ch.3 Antepartum haemorrhage and pre-eclampsia", ["conditions"], "Bleeding after 20 weeks and severe pre-eclampsia features need rapid transfer."),
   n("44", "Ch.3 Management", ["response"], "Rapid transfer to a nearby obstetric facility."), NAS_T1("Labour with bleeding or convulsions is listed as time-critical."), NAS_ALS, NAS_PAI])

# ---------------- FALL ----------------
R("FALL-E-01", "After a fall: not responding, not breathing normally, or heavy bleeding", 1, "NAS p.53 (unconscious, severe trauma); NELS p.8-9 and 52", ARR_E, OT,
  ["fell", "not responding or not breathing normally or heavy bleeding"], "all", ["Is he awake and answering you?", "Is he breathing normally? Is there heavy bleeding?"], TOP,
  ["PAI-CPR-ADULT", "PAI-BLEED-PRESSURE"], ["unresponsive", "blood is spurting"], ["ARR-E-01", "BLD-E-01"], ["fell", "fall", "not responding", "bleeding"], [],
  [n("8-9", "Ch.1 Assess breathing", ["conditions"], "Unresponsive with abnormal breathing is arrest."), n("52", "Ch.4 Haemorrhage control", ["conditions"], "Heavy bleeding is controlled first."),
   NAS_T1("Unconscious and severe trauma are listed as time-critical."), NAS_ALS, NAS_PAI])
R("FALL-D-01", "Fall from height, head strike with confusion or vomiting, or neck/back pain, numbness or weakness", 1, "NAS p.53 severe trauma; NELS p.54", D_CONS, OT,
  ["fell from a height, or hit the head and is confused, vomiting or drowsy, or has neck or back pain, numbness or weakness"], "any",
  ["How far did he fall?", "Is he awake and clear-headed?", "Can he move his arms and legs?"], "High-priority ambulance; trauma-capable crew.", ["PAI-STILL"], ["fell from height", "cannot move legs", "hit head and vomiting"], ["FALL-E-01"],
  ["fell from", "terrace", "stairs", "ladder", "hit his head", "vomiting"], ["got up and walked"],
  [n("54", "Ch.4 Cervical spine: scenarios with possible injury", ["conditions"], "Fall from height, altered mental status, neurological complaint, spinal tenderness."), NAS_T1("Severe trauma is listed as time-critical."), NAS_ALS, NAS_PAI])
R("FALL-B-01", "Fall with pain in one limb, alert, no head strike, no neck or back pain, no heavy bleeding", 2, "NELS p.60: musculoskeletal injuries are rarely life-threatening except pelvic or multiple long-bone injuries; NAS p.54 tier 2", "tier 2, source says rarely life-threatening (draft)", OT,
  ["fell", "pain, swelling or deformity in one limb", "awake and alert", "no head strike, no neck or back pain, no heavy bleeding, no signs of shock"], "all",
  ["Can he move it?", "Did he hit his head?", "Is any other part hurt?"], "Standard ambulance response; the crew will splint and assess.", ["PAI-STILL"], [], ["FALL-D-01", "BLD-E-01"],
  ["sprain", "twisted", "swelling", "fell", "leg pain", "arm pain"], ["hit his head"],
  [n("60", "Ch.4 Splinting of broken limb: introduction", ["conditions", "level_tier"], "Limb injuries are rarely life-threatening, except pelvic injuries and multiple long-bone fractures."),
   n("61", "Ch.4 Steps to splint a fractured limb", ["response"], "Check for life threats first; immobilise the bone and the joints above and below."), NAS_T2("Urgent but not immediately life-threatening."), NAS_PAI],
  todo=["Clinician: confirm B."])

# ---------------- OTH ----------------
R("OTH-A-01", "Request for transport or advice only, no emergency features", 3, "NAS p.54 non-emergency / transport request only", "tier 3 (draft)", "other medical",
  ["asks for transport or advice only", "awake, breathing normally, no bleeding, no chest pain, no breathing trouble"], "all",
  ["Is the person awake and breathing normally?", "Is there any chest pain, bleeding or breathing trouble?"],
  "Non-emergency: patient transport vehicle (Type B) or advice, as the control room policy allows.", [], [], ["CP-D-01", "BR-D-01", "UNC-D-01", "BLD-E-01"],
  ["transport", "shift to hospital", "discharge", "need ambulance for appointment", "advice"], ["chest pain", "bleeding", "not breathing"],
  [a("54", "10.2 triage categories: non-emergency / transport request only", ["conditions", "level_tier"], "Calls that are only transport requests are the lowest category."),
   a("26", "3.1 Patient Transport Vehicle (Type B)", ["response"], "Type B carries patients who are not expected to become emergency patients.")],
  todo=["Clinician: add the screening questions that make sure no emergency is being missed."])

PENDING = [
 ("CP-C-01", "Chest discomfort that has settled", "no page states urgency for pain that has stopped", "NELS Doctors manual (ACS section) or MoHFW STG on chest pain"),
 ("BR-C-01", "Breathless but speaking in sentences, with known heart, lung or kidney disease or asthma", "NELS p.36 lists causes and crew actions only", "NELS Doctors manual respiratory distress section; NELS p.64-67 triage chapter"),
 ("BR-B-01", "Mild breathlessness, no red flags", "no source for lower urgency", "NELS p.64-67 triage; NELS Doctors manual"),
 ("STR-C-02", "Possible stroke reported by a caller who cannot see the patient", "no source for third-party uncertainty", "state 108 call-taker protocol (ask the control room)"),
 ("UNC-B-01", "Single brief faint, now fully alert, no other symptoms", "no source lets this go below tier 2 level C", "NELS Doctors manual syncope section"),
 ("SZ-B-01", "Known epilepsy, usual short seizure over, back to normal", "NAS lists seizure as time-critical; no source lowers it", "NELS Doctors manual seizure section"),
 ("ALG-D-01", "Sting or allergy with spreading hives, dizziness or vomiting, breathing normal", "NELS p.38 says watch for low blood pressure; no urgency level", "NELS Doctors manual anaphylaxis section"),
 ("ALG-A-01", "Mild itch or small local rash", "no source", "NELS Doctors manual"),
 ("ABD-C-01", "Severe or worsening abdominal pain, repeated vomiting or diarrhoea", "NELS p.31 lists conditions only", "NELS Nurses manual 'Acute Abdomen' (contents list shows pp.375-384)"),
 ("ABD-B-01", "Moderate abdominal pain, stable, no red flags", "no source", "NELS Nurses manual 'Acute Abdomen'"),
 ("ABD-A-01", "Mild stomach upset, no red flags", "no source", "NELS Nurses manual; state 108 protocol"),
 ("BLD-A-01", "Minor cut or graze, bleeding stopped", "no source", "NELS Doctors manual wound care; state 108 protocol"),
 ("FALL-C-01", "Fall in an older adult with hip or leg pain, cannot stand", "NELS p.60-61 covers limb injuries but not age-based urgency", "NELS Doctors manual trauma section"),
 ("FALL-A-01", "Slipped at ground level, got up, no pain, no head strike", "no source", "NELS Doctors manual; state 108 protocol"),
 ("OTH-C-01", "Urgent but nothing in the other rules applies", "NAS p.54 names the tier but gives no criteria", "state 108 call-taker protocol; NAS Annexures 5-12 (not read)"),
]

def main():
    existing = ROOT / "kb" / "rules.jsonl"
    if existing.exists() and any(json.loads(l).get("reviewed_by") for l in open(existing) if l.strip()):
        raise SystemExit("kb/rules.jsonl has clinician sign-offs; refusing to overwrite. Edit the file directly from now on.")
    with open(ROOT / "kb" / "rules.jsonl", "w") as f:
        for r in RULES:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    with open(ROOT / "kb" / "pending_rules.jsonl", "w") as f:
        for rid, title, why, unblock in PENDING:
            f.write(json.dumps({"rule_id": rid, "title": title, "status": "pending_source", "why_pending": why, "unblock_with": unblock,
                                "in_index": False, "in_dataset": False, "region": "IN"}, ensure_ascii=False) + "\n")
    print(f"wrote {len(RULES)} sourced rules, {len(PENDING)} pending")

if __name__ == "__main__":
    main()
