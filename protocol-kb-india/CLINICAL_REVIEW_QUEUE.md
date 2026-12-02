# Clinical review queue (KB v1.0-draft, region IN)

**Status: NOT CLINICALLY VALIDATED.** Nothing here may be used for real calls until a clinician signs it.

How to review: for each rule tick the boxes, edit the YAML-free fields by telling the KB owner, then run
`python tools/sign.py --rule <ID> --reviewer "Name, role" --on YYYY-MM-DD`. Levels are the most important item.

## A. Decisions needed before any rule is signed

1. **Level definitions** (kb/levels.yaml, kb/level_map.yaml): NAS has three call categories (p.53-54). We split them into five levels: E = arrest/imminent death, D = other time-critical, C = urgent needing monitoring and early transfer, B = tier 2 where the source says rarely life-threatening, A = non-emergency. Agree or change.
2. **Conservative default:** where a source is silent, we take the higher level (e.g. stroke beyond 4.5 hours, seizure that has stopped). Confirm.
3. **Lay-caller scripts:** the NELS manual is written for trained paramedics. Approve or rewrite every pre-arrival step (section C), especially CPR (compression-only or with breaths), helmet advice, and 'do not move the person'.
4. **Aspirin and other drugs:** no caller instruction on aspirin is written. NELS p.38 gives crew-only steps (chewable aspirin 325 mg, atorvastatin 80 mg after tele-consultation if alert). Decide whether a caller script is allowed at all.
5. **Infant compression depth conflict:** NELS p.19-20 says about 5 cm, p.27 says about 4 cm (rule ARR-E-02, PAI-CPR-CHILD).
6. **Red flags always hand off** (project plan). Confirm the phrase lists in kb/red_flags.yaml, including the ones marked TODO_SOURCE.

## B. Rules

### ARR: cardiac or respiratory arrest

#### ARR-E-01: Adult not responding and not breathing normally

- **Draft level:** E (NAS tier 1). Basis: NAS p.53 lists 'unconscious' as time-critical; NELS p.8-9 defines the arrest signs. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** cardiovascular
- **Conditions (all):** adult or teenager; not responding when spoken to or tapped; not breathing, or only gasping
- **Key questions:** Is he awake and answering you? / Is he breathing normally, or only gasping? / Is anyone with you who can help?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line. Guide chest compressions. Ask someone to bring a defibrillator (AED).
- **Pre-arrival:** PAI-CPR-ADULT
- **Escalates to:** none
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.5-6 [conditions]: A person who does not answer or move purposefully may be in cardiac arrest; call for help.
  - SRC-IN-001 p.8-9 [conditions]: No breathing or only gasping means arrest; if breathing or pulse cannot be judged, assume arrest.
  - SRC-IN-001 p.10 [pre_arrival]: Firm surface; centre of chest; rate 100-120 per minute; at least 5 cm; let the chest recoil.
  - SRC-IN-002 p.53 [level_tier]: Unconscious patients are listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### ARR-E-02: Child or infant not responding and not breathing normally

- **Draft level:** E (NAS tier 1). Basis: NAS p.53 (unconscious) and NELS p.19 (children). Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** child (1 month to under 18 years, excluding newborns)
- **Conditions (all):** child or infant; not responding; not breathing, or only gasping
- **Key questions:** How old is the child? / Is the child breathing normally, or only gasping?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line. Guide chest compressions for a child or infant.
- **Pre-arrival:** PAI-CPR-CHILD
- **Escalates to:** none
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.19 [conditions]: Gasping in a child is not normal breathing and signals arrest; start compressions.
  - SRC-IN-001 p.27 [conditions, pre_arrival]: Compression site, depth and rate differ by age; rate 100-120 per minute.
  - SRC-IN-002 p.53 [level_tier]: Unconscious patients are listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** SOURCE_CONFLICT: infant compression depth is about 5 cm on p.19-20 and about 4 cm on p.27 of the manual. NELS also says a lone rescuer starts CPR before calling for a child; dispatcher scripts differ. Clinician to settle. Newborn (under 1 month) is a separate NAS category and is not covered.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### ARR-E-03: Not responding and caller cannot tell if breathing is normal

- **Draft level:** E (NAS tier 1). Basis: NAS p.53 (unconscious); NELS p.8 caution. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** cardiovascular
- **Conditions (all):** not responding; caller unsure whether the person is breathing normally
- **Key questions:** Can you see the chest or belly rising and falling? / Can you watch for 10 seconds and tell me if there is a breath?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line. Treat as arrest until the caller confirms normal breathing.
- **Pre-arrival:** PAI-CPR-ADULT
- **Escalates to:** ARR-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.8 [conditions, level_tier]: If breathing or pulse cannot be determined, assume the person is in cardiopulmonary arrest.
  - SRC-IN-001 p.8 [conditions]: Breathing is judged over no more than 10 seconds.
  - SRC-IN-002 p.53 [level_tier]: Unconscious patients are listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### ARR-E-04: Person pulled from water and not responding

- **Draft level:** E (NAS tier 1). Basis: NAS p.53 (unconscious); NELS p.39 drowning. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** hanging and drowning
- **Conditions (all):** pulled from water or was under water; not responding
- **Key questions:** Is the person out of the water? / Are they breathing normally?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line. Tell the caller not to enter the water.
- **Pre-arrival:** PAI-DROWNING, PAI-CPR-ADULT
- **Escalates to:** ARR-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.39 [conditions, pre_arrival]: Scene safety first; if unconscious start CPR; ventilation matters most; dry the chest before AED pads; remove wet clothes.
  - SRC-IN-002 p.53 [level_tier]: Unconscious patients are listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

### CP: chest pain

#### CP-E-01: Chest pain or 'heart attack' with collapse

- **Draft level:** E (NAS tier 1). Basis: NAS p.53 lists chest pain and unconscious as time-critical. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** cardiovascular
- **Conditions (all):** chest pain or 'heart attack' reported; collapsed, or not responding
- **Key questions:** Is he awake and answering you? / Is he breathing normally?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line. Follow the arrest rule if he is not breathing normally.
- **Pre-arrival:** PAI-CPR-ADULT
- **Escalates to:** ARR-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.8-9 [conditions]: A collapsed, unresponsive person with abnormal breathing is treated as arrest.
  - SRC-IN-001 p.38 [conditions]: Heart attack is managed with early ECG and transfer to a heart-care centre.
  - SRC-IN-002 p.53 [level_tier]: Chest pain and unconscious are listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### CP-D-01: Chest pain now, awake and breathing normally

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 lists chest pain as time-critical. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** cardiovascular
- **Conditions (all):** chest pain or 'heart attack' reported now; awake and answering; breathing normally
- **Key questions:** Is the pain there right now? / Is he awake and answering you? / Can he speak in full sentences?
- **Response:** High-priority ambulance with ECG capability (advanced life support if available). The crew arranges tele-ECG and the destination.
- **Pre-arrival:** PAI-ACS-COMFORT
- **Escalates to:** CP-D-02, CP-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.38 [conditions, response]: Get an ECG and a tele-opinion; take the patient to the nearest heart-care centre; keep an AED ready on the way.
  - SRC-IN-001 p.1, 40 [level_tier]: Heart attack is named as a time-sensitive emergency.
  - SRC-IN-002 p.53 [level_tier]: Chest pain is listed as time-critical.
  - SRC-IN-002 p.78 [response]: ECGs and defibrillators are used in advanced life-support settings.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** TODO_SOURCE: typical features (pressure, spread to arm or jaw, sweating) are not listed in the pages read. NELS p.38 gives crew-only drug steps; no caller script.
- **OPEN:** Clinician: confirm D vs E for awake, breathing, pain-now cases.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### CP-D-02: Chest pain with breathlessness, cold sweaty skin, near-fainting or trouble speaking

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 (chest pain); NELS p.34 poor perfusion signs. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** cardiovascular
- **Conditions (all):** chest pain or 'heart attack' reported; cannot speak full sentences, or severe breathlessness, or cold clammy skin, or feels faint
- **Key questions:** Can he speak in full sentences? / Is his skin cold and sweaty? / Did he faint or nearly faint?
- **Response:** High-priority ambulance, advanced life support if available.
- **Pre-arrival:** PAI-ACS-COMFORT
- **Escalates to:** CP-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.34 [conditions]: Cool moist extremities, delayed refill, low blood pressure and fast breathing signal poor perfusion.
  - SRC-IN-001 p.36 [conditions]: Breathlessness calls for ECG and tele-ECG opinion.
  - SRC-IN-002 p.53 [level_tier]: Chest pain is listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** The lay wording 'cold sweaty skin' is derived from the provider terms on p.34; clinician to approve.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

### BR: breathing problems

#### BR-E-01: Breathing too slow, too shallow or stopping

- **Draft level:** E (NAS tier 1). Basis: NELS p.32-34 ABCDE treats breathing failure as an immediate threat; NAS p.53 examples do not name breathing problems. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** other medical
- **Conditions (any):** breathing very slow, very shallow, or stopping and starting; drowsy or hard to wake
- **Key questions:** Is he awake and answering you? / Is the chest moving?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line.
- **Pre-arrival:** PAI-RECOVERY
- **Escalates to:** ARR-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.34 [conditions, level_tier]: Breathing that is too slow or shallow needs ventilation support at once.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** Tier is derived from NELS, not named in the NAS examples; clinician to confirm.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### BR-D-01: Severe breathlessness or noisy breathing

- **Draft level:** D (NAS tier 1). Basis: NELS p.33-34 airway and breathing red flags; NAS p.53 examples do not name breathing problems. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** other medical
- **Conditions (any):** cannot speak full sentences; blue or grey lips; high-pitched noisy breathing (stridor); swollen face, lips or tongue; drooling or cannot swallow saliva
- **Key questions:** Can he say a full sentence without stopping for breath? / Is there swelling of the face or lips?
- **Response:** High-priority ambulance, advanced life support if available.
- **Pre-arrival:** none
- **Escalates to:** ALG-E-01, BR-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.33 [conditions, level_tier]: Inability to talk normally, stridor, hoarseness, drooling or abnormal swelling signal a threatened airway.
  - SRC-IN-001 p.34 [conditions]: Accessory muscle use, chest indrawing and nasal flaring show increased work of breathing.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** TODO_SOURCE: 'blue or grey lips' is not stated in the pages read; kept as a red flag only.
- **OPEN:** Tier derived from NELS; clinician to confirm.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

### STR: stroke

#### STR-E-01: Stroke signs with no response or abnormal breathing

- **Draft level:** E (NAS tier 1). Basis: NAS p.53 (unconscious); NELS p.36 recovery position. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** other medical
- **Conditions (all):** stroke signs; not responding, or not breathing normally
- **Key questions:** Is he awake and answering you? / Is he breathing normally?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line.
- **Pre-arrival:** PAI-RECOVERY, PAI-STROKE-TIME
- **Escalates to:** ARR-E-01, UNC-D-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.36-37 [conditions]: Note onset time; place an unconscious patient in the recovery position.
  - SRC-IN-001 p.8-9 [conditions]: Abnormal breathing in an unresponsive person is arrest.
  - SRC-IN-002 p.53 [level_tier]: Unconscious patients are listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### STR-D-01: New stroke symptoms within about 4.5 hours

- **Draft level:** D (NAS tier 1). Basis: NELS p.1 and p.37 name stroke as time-sensitive; NAS p.29 lists stroke among key emergencies. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** other medical
- **Conditions (all):** sudden face droop, arm or leg weakness, slurred or absent speech, trouble walking, double or lost vision, or sudden terrible headache with dizziness or vomiting; started within about 4.5 hours, or time unknown
- **Key questions:** What time did it start, or when was he last normal? / Can he smile, lift both arms and speak clearly?
- **Response:** High-priority ambulance. Tell the crew the exact start time. The crew picks a stroke-capable hospital with CT.
- **Pre-arrival:** PAI-STROKE-TIME
- **Escalates to:** STR-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.37 [conditions, response]: Nausea/vomiting, eye signs, walking trouble, facial droop, arm weakness, speech change, terrible headache; within 4.5 hours go to a centre with CT.
  - SRC-IN-001 p.36 [conditions, pre_arrival]: Note the time of onset.
  - SRC-IN-001 p.1, 40 [level_tier]: Stroke is named as a time-sensitive emergency.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### STR-D-02: Stroke symptoms that started more than 4.5 hours ago or are improving

- **Draft level:** D (NAS tier 1). Basis: no source lowers the urgency; NELS p.37 gives only the 4.5 hour treatment window. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** other medical
- **Conditions (any):** stroke symptoms present earlier; started more than 4.5 hours ago, or improving
- **Key questions:** When exactly did it start? / Is he better or the same now?
- **Response:** High-priority ambulance, advanced life support if available (conservative default).
- **Pre-arrival:** PAI-STROKE-TIME
- **Escalates to:** STR-D-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.37 [conditions]: The manual states only the 4.5 hour window for treatment.
  - SRC-IN-001 p.1, 40 [level_tier]: Stroke is named as time-sensitive.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
- **OPEN:** Clinician: whether stroke beyond 4.5 hours may be tier 2. Until then, higher level applies (KB rule 5).
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

### UNC: unconscious or fainting

#### UNC-E-01: Not responding and not breathing normally

- **Draft level:** E (NAS tier 1). Basis: NAS p.53 (unconscious); NELS p.8-9. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** other medical
- **Conditions (all):** not responding; not breathing normally
- **Key questions:** Is he breathing normally, or only gasping?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line. Guide chest compressions.
- **Pre-arrival:** PAI-CPR-ADULT
- **Escalates to:** ARR-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.8-9 [conditions]: Abnormal or absent breathing in an unresponsive person is arrest.
  - SRC-IN-002 p.53 [level_tier]: Unconscious patients are listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### UNC-D-01: Not responding but breathing normally

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 lists unconscious as time-critical. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** other medical
- **Conditions (all):** not responding; breathing normally
- **Key questions:** Is he breathing normally? / Is there vomit in the mouth?
- **Response:** High-priority ambulance. Check breathing every 2 minutes.
- **Pre-arrival:** PAI-RECOVERY
- **Escalates to:** UNC-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.9 [conditions, pre_arrival]: Monitor, reassess every 2 minutes, recovery position, early transfer.
  - SRC-IN-001 p.32-33 [conditions]: Open and protect the airway in an unresponsive patient.
  - SRC-IN-001 p.17-18 [pre_arrival]: Steps for placing a breathing, unresponsive person on their side.
  - SRC-IN-002 p.53 [level_tier]: Unconscious patients are listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** Clinician: recovery position changes if a neck injury is possible.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### UNC-D-02: Awake but confused, drowsy, or only responding to voice or pain

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 unconscious category; NELS p.32 AVPU. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** other medical
- **Conditions (any):** awake but confused or drowsy; responds only when spoken to loudly or hurt
- **Key questions:** Does he know where he is and who you are? / Does he have diabetes or take sugar medicines?
- **Response:** High-priority ambulance.
- **Pre-arrival:** PAI-RECOVERY
- **Escalates to:** UNC-D-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.32 [conditions]: Consciousness ranges from alert through responds to voice or pain to unresponsive.
  - SRC-IN-001 p.35 [conditions, response]: Altered mental status: protect the airway; check blood glucose; give glucose if low.
  - SRC-IN-002 p.53 [level_tier]: Unconscious patients are listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** Clinician: confirm D for altered but responsive patients.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### UNC-C-01: Collapsed or fainted, now responding and breathing normally

- **Draft level:** C (NAS tier 2). Basis: NELS p.6 and p.9: a responding, breathing person is unlikely to be in arrest but needs monitoring and early transfer; NAS p.54 tier 2. Within-tier note: tier 2 needing monitoring and early transfer (draft).
- **NAS category:** other medical
- **Conditions (all):** fainted or collapsed; now responding and answering; breathing normally
- **Key questions:** Is he fully awake and talking normally? / Any chest pain, breathlessness or injury?
- **Response:** Urgent ambulance. Re-ask if anything changes.
- **Pre-arrival:** PAI-RECOVERY
- **Escalates to:** CP-D-02, ABD-D-02, UNC-D-02
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.6 [conditions, level_tier]: A person who responds is unlikely to be in arrest but needs constant monitoring and fast transfer.
  - SRC-IN-001 p.9 [conditions, response]: Assess every 2 minutes; recovery position; transfer early.
  - SRC-IN-002 p.54 [level_tier, response]: Urgent but not immediately life-threatening.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** Clinician: lowest level allowed for a fully recovered single faint is not stated in any source read.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

### SZ: seizure

#### SZ-E-01: Seizure with blue lips or no normal breathing afterwards

- **Draft level:** E (NAS tier 1). Basis: NELS p.8 arrest signs; NAS p.53 seizure. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** other medical
- **Conditions (all):** had a seizure; not breathing normally or blue lips
- **Key questions:** Is he breathing now? / Are his lips blue?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line.
- **Pre-arrival:** PAI-RECOVERY
- **Escalates to:** ARR-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.8-9 [conditions]: Absent or abnormal breathing means arrest.
  - SRC-IN-002 p.53 [level_tier]: Seizure is listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### SZ-D-01: Seizure happening now

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 lists seizure as time-critical. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** other medical
- **Conditions (all):** shaking or jerking movements happening now
- **Key questions:** Is he shaking right now? / How long has it been going on? / Is he pregnant?
- **Response:** High-priority ambulance.
- **Pre-arrival:** PAI-SEIZURE
- **Escalates to:** SZ-E-01, SZ-D-03
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.35, 37 [conditions, pre_arrival]: Active seizure: recovery position, prevent injury, crew treats after tele-consult; check oxygen.
  - SRC-IN-002 p.53 [level_tier]: Seizure is listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### SZ-D-02: Seizure has stopped but he is drowsy or confused

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 lists seizure as time-critical; no source lowers it. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** other medical
- **Conditions (all):** seizure stopped; drowsy or confused
- **Key questions:** When did it stop? / Is he breathing normally?
- **Response:** High-priority ambulance (conservative default).
- **Pre-arrival:** PAI-RECOVERY
- **Escalates to:** SZ-D-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.37 [conditions, pre_arrival]: After a seizure place the patient in the recovery position and check oxygen.
  - SRC-IN-002 p.53 [level_tier]: Seizure is listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** Clinician: whether a patient who has fully recovered from a usual seizure can be tier 2.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### SZ-D-03: Pregnant woman with a seizure, or severe headache and vision change

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 lists labour with convulsions as time-critical; NELS p.42-44 eclampsia. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** obstetric
- **Conditions (all):** pregnant, 20 weeks or more; seizure, or severe headache with vision change
- **Key questions:** How many weeks pregnant is she? / Is she having a fit now?
- **Response:** High-priority ambulance. The crew takes her to a facility that can manage childbirth complications.
- **Pre-arrival:** PAI-ECLAMPSIA-POSITION
- **Escalates to:** SZ-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.42 [conditions]: Severe headache, visual disturbance, abdominal pain or vomiting; eclampsia is pre-eclampsia with seizure.
  - SRC-IN-001 p.44 [response, pre_arrival]: Rapid transport to an obstetric facility; left side or right hip raised after 20 weeks.
  - SRC-IN-002 p.53 [level_tier]: Labour with bleeding or convulsions is listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

### BLD: bleeding or trauma

#### BLD-E-01: Heavy or spurting bleeding, bleeding that will not stop, or signs of shock

- **Draft level:** E (NAS tier 1). Basis: NAS p.53 lists severe trauma as time-critical; NELS p.52 haemorrhage control comes first. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** other trauma (excluding road traffic injury and burns)
- **Conditions (any):** blood spurting, soaking through pads, or will not stop with firm pressure; pale, cold and clammy, or drowsy
- **Key questions:** Where is the blood coming from? / Is it spurting or soaking through the cloth? / Is he pale and drowsy?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line.
- **Pre-arrival:** PAI-BLEED-PRESSURE, PAI-TOURNIQUET
- **Escalates to:** ARR-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.52 [conditions, level_tier]: Haemorrhage control takes priority; shock features are cool clammy skin, fast pulse, low pressure, altered sensorium.
  - SRC-IN-001 p.52-53 [pre_arrival]: Expose the wound, pad and press firmly for 5-10 minutes.
  - SRC-IN-002 p.53 [level_tier]: Severe trauma is listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### BLD-D-01: Serious injury mechanism with neck or back pain, confusion, numbness or weakness

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 lists severe trauma as time-critical; NELS p.54 lists dangerous mechanisms. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** road traffic injury
- **Conditions (all):** road crash, two-wheeler crash or fall from height; neck or back pain, confusion, numbness, weakness or cannot move
- **Key questions:** What happened? / Is he awake? Can he move his arms and legs?
- **Response:** High-priority ambulance; trauma-capable crew.
- **Pre-arrival:** PAI-STILL, PAI-BLEED-PRESSURE
- **Escalates to:** BLD-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.54 [conditions, level_tier]: Dangerous mechanism, neck pain, altered mental status, neurological deficit, visible deformity.
  - SRC-IN-002 p.53 [level_tier]: Severe trauma is listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** Helmet advice: NELS p.57-58 needs two trained rescuers; lay script is derived (see PAI-STILL).
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### BLD-D-02: Body part cut off, or bone visible through the skin

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 severe trauma; NELS p.56-57 and 60-61. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** other trauma (excluding road traffic injury and burns)
- **Conditions (any):** body part cut off, or bone visible through the skin
- **Key questions:** Do you have the cut-off part? / Is the bleeding under control?
- **Response:** High-priority ambulance.
- **Pre-arrival:** PAI-AMPUTATED, PAI-BLEED-PRESSURE
- **Escalates to:** BLD-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.56-57 [conditions, pre_arrival]: Clean, wrap in moist sterile gauze, bag, place on crushed ice in a second container; never freeze.
  - SRC-IN-001 p.60-61 [conditions]: Open fractures need washing, neurovascular check and splinting by the crew.
  - SRC-IN-002 p.53 [level_tier]: Severe trauma is listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### BLD-C-01: Bleeding controlled with pressure, alert, no serious mechanism

- **Draft level:** C (NAS tier 2). Basis: NELS p.52 step 4; NAS p.54 tier 2. Within-tier note: tier 2: reassess after 10 minutes and secure the dressing (draft).
- **NAS category:** other trauma (excluding road traffic injury and burns)
- **Conditions (all):** bleeding has stopped or is controlled with pressure; awake and alert; no serious injury mechanism
- **Key questions:** Has the bleeding stopped? / How did it happen?
- **Response:** Urgent ambulance; crew checks the wound.
- **Pre-arrival:** PAI-BLEED-PRESSURE
- **Escalates to:** BLD-E-01, BLD-D-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.52 [conditions, response]: If bleeding is controlled after the pressure period, secure the dressing; otherwise escalate.
  - SRC-IN-002 p.54 [level_tier, response]: Urgent but not immediately life-threatening.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** Clinician: whether a minor controlled cut can be level B or A (no source states it).
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

### ALG: allergic reaction

#### ALG-E-01: Swelling of face, lips or tongue, noisy breathing or collapse after a sting, food or medicine

- **Draft level:** E (NAS tier 1). Basis: NELS p.33-34 airway and anaphylaxis signs; NAS p.53 examples do not name anaphylaxis. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** other medical
- **Conditions (all):** swelling of face, lips or tongue, or noisy breathing, or trouble swallowing, or faint or collapsed; after a sting, food or medicine
- **Key questions:** Is his face, lip or tongue swollen? / Is he struggling to breathe? / What did he eat, take or get stung by?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line. Crew may give intramuscular adrenaline per protocol (NELS p.33).
- **Pre-arrival:** none
- **Escalates to:** ARR-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.33 [conditions, response, level_tier]: Stridor with swelling or hives suggests severe allergic reaction and is treated at once with intramuscular adrenaline, an immediate airway threat.
  - SRC-IN-001 p.34 [conditions]: Concern for anaphylaxis calls for intramuscular adrenaline.
  - SRC-IN-001 p.38-39 [conditions]: Low blood pressure or breathing difficulty after a sting needs adrenaline.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** Tier derived from NELS; clinician to confirm.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### ALG-C-01: Local sting reaction only, breathing normal

- **Draft level:** C (NAS tier 2). Basis: NELS p.38-39: watch and monitor; NAS p.54 tier 2. Within-tier note: tier 2 with monitoring (draft).
- **NAS category:** other medical
- **Conditions (all):** pain or swelling only at the sting site; breathing normally
- **Key questions:** Is the stinger still in? / Any swelling of face, dizziness or trouble breathing?
- **Response:** Urgent ambulance; tell us at once if symptoms spread.
- **Pre-arrival:** PAI-STING
- **Escalates to:** ALG-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.38-39 [conditions, pre_arrival, response]: Watch for low blood pressure or breathing difficulty; monitor BP and SpO2; remove a visible stinger with a thin card.
  - SRC-IN-002 p.54 [level_tier, response]: Urgent but not immediately life-threatening.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** Clinician: whether a purely local reaction can be B.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### ALG-C-02: Widespread hives or rash, breathing normal, no facial swelling

- **Draft level:** C (NAS tier 2). Basis: NELS p.35 and p.33; NAS p.54 tier 2. Within-tier note: tier 2, conservative (draft).
- **NAS category:** other medical
- **Conditions (all):** widespread hives or rash; breathing normally; no facial swelling
- **Key questions:** Is the rash all over? / Is his breathing normal?
- **Response:** Urgent ambulance.
- **Pre-arrival:** none
- **Escalates to:** ALG-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.35 [conditions]: Hives can indicate an allergic reaction.
  - SRC-IN-001 p.33 [conditions]: Rash with stridor suggests anaphylaxis.
  - SRC-IN-002 p.54 [level_tier, response]: Urgent but not immediately life-threatening.
- **OPEN:** TODO_SOURCE: urgency of widespread hives with normal breathing is not stated.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

### ABD: abdominal pain

#### ABD-D-01: Vomiting blood, or severe pain with pale cold skin or fainting

- **Draft level:** D (NAS tier 1). Basis: NELS p.31, 34-35: blood in vomit and shock signs; NAS tier 1 is derived. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** other medical
- **Conditions (any):** vomiting blood, or signs of internal bleeding; severe pain with pale cold clammy skin or fainting
- **Key questions:** Is he vomiting blood? / Is he pale and cold or did he faint?
- **Response:** High-priority ambulance.
- **Pre-arrival:** none
- **Escalates to:** UNC-D-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.31 [conditions]: Blood in vomit is listed among stomach emergencies.
  - SRC-IN-001 p.34-35 [conditions, level_tier]: Poor perfusion needs fluids; remember occult gastrointestinal bleeding.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** 'Black stools' is not in the pages read and was left out.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### ABD-D-02: Pregnant woman with abdominal pain or vaginal bleeding, or severe headache and vision change

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 lists labour with bleeding or convulsions as time-critical; NELS p.41-44. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** obstetric
- **Conditions (all):** pregnant, 20 weeks or more; abdominal pain, or vaginal bleeding, or severe headache with vision change
- **Key questions:** How many weeks pregnant is she? / Is she bleeding or in severe pain?
- **Response:** High-priority ambulance.
- **Pre-arrival:** none
- **Escalates to:** SZ-D-03
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.41-42 [conditions]: Bleeding after 20 weeks and severe pre-eclampsia features need rapid transfer.
  - SRC-IN-001 p.44 [response]: Rapid transfer to a nearby obstetric facility.
  - SRC-IN-002 p.53 [level_tier]: Labour with bleeding or convulsions is listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

### FALL: fall

#### FALL-E-01: After a fall: not responding, not breathing normally, or heavy bleeding

- **Draft level:** E (NAS tier 1). Basis: NAS p.53 (unconscious, severe trauma); NELS p.8-9 and 52. Within-tier note: arrest pathway: level E is reserved for arrest or imminent death (draft).
- **NAS category:** other trauma (excluding road traffic injury and burns)
- **Conditions (all):** fell; not responding or not breathing normally or heavy bleeding
- **Key questions:** Is he awake and answering you? / Is he breathing normally? Is there heavy bleeding?
- **Response:** Highest-priority response now. Send an advanced life support ambulance (Type D) if available. Stay on the line.
- **Pre-arrival:** PAI-CPR-ADULT, PAI-BLEED-PRESSURE
- **Escalates to:** ARR-E-01, BLD-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.8-9 [conditions]: Unresponsive with abnormal breathing is arrest.
  - SRC-IN-001 p.52 [conditions]: Heavy bleeding is controlled first.
  - SRC-IN-002 p.53 [level_tier]: Unconscious and severe trauma are listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### FALL-D-01: Fall from height, head strike with confusion or vomiting, or neck/back pain, numbness or weakness

- **Draft level:** D (NAS tier 1). Basis: NAS p.53 severe trauma; NELS p.54. Within-tier note: tier 1 but the sources do not separate D from E here; D is the conservative default (draft).
- **NAS category:** other trauma (excluding road traffic injury and burns)
- **Conditions (any):** fell from a height, or hit the head and is confused, vomiting or drowsy, or has neck or back pain, numbness or weakness
- **Key questions:** How far did he fall? / Is he awake and clear-headed? / Can he move his arms and legs?
- **Response:** High-priority ambulance; trauma-capable crew.
- **Pre-arrival:** PAI-STILL
- **Escalates to:** FALL-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.54 [conditions]: Fall from height, altered mental status, neurological complaint, spinal tenderness.
  - SRC-IN-002 p.53 [level_tier]: Severe trauma is listed as time-critical.
  - SRC-IN-002 p.26 [response]: Type D is for emergency patients needing invasive airway management or intensive monitoring; Type C is basic life support.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

#### FALL-B-01: Fall with pain in one limb, alert, no head strike, no neck or back pain, no heavy bleeding

- **Draft level:** B (NAS tier 2). Basis: NELS p.60: musculoskeletal injuries are rarely life-threatening except pelvic or multiple long-bone injuries; NAS p.54 tier 2. Within-tier note: tier 2, source says rarely life-threatening (draft).
- **NAS category:** other trauma (excluding road traffic injury and burns)
- **Conditions (all):** fell; pain, swelling or deformity in one limb; awake and alert; no head strike, no neck or back pain, no heavy bleeding, no signs of shock
- **Key questions:** Can he move it? / Did he hit his head? / Is any other part hurt?
- **Response:** Standard ambulance response; the crew will splint and assess.
- **Pre-arrival:** PAI-STILL
- **Escalates to:** FALL-D-01, BLD-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-001 p.60 [conditions, level_tier]: Limb injuries are rarely life-threatening, except pelvic injuries and multiple long-bone fractures.
  - SRC-IN-001 p.61 [response]: Check for life threats first; immobilise the bone and the joints above and below.
  - SRC-IN-002 p.54 [level_tier, response]: Urgent but not immediately life-threatening.
  - SRC-IN-002 p.55 [pre_arrival]: Emergency medical dispatchers talk to callers to judge severity and give pre-arrival instructions.
- **OPEN:** Clinician: confirm B.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

### OTH: non-emergency or transport request

#### OTH-A-01: Request for transport or advice only, no emergency features

- **Draft level:** A (NAS tier 3). Basis: NAS p.54 non-emergency / transport request only. Within-tier note: tier 3 (draft).
- **NAS category:** other medical
- **Conditions (all):** asks for transport or advice only; awake, breathing normally, no bleeding, no chest pain, no breathing trouble
- **Key questions:** Is the person awake and breathing normally? / Is there any chest pain, bleeding or breathing trouble?
- **Response:** Non-emergency: patient transport vehicle (Type B) or advice, as the control room policy allows.
- **Pre-arrival:** none
- **Escalates to:** CP-D-01, BR-D-01, UNC-D-01, BLD-E-01
- **Evidence (document, page, what it supports):**
  - SRC-IN-002 p.54 [conditions, level_tier]: Calls that are only transport requests are the lowest category.
  - SRC-IN-002 p.26 [response]: Type B carries patients who are not expected to become emergency patients.
- **OPEN:** Clinician: add the screening questions that make sure no emergency is being missed.
- [ ] level correct   [ ] conditions correct   [ ] response correct   [ ] pre-arrival acceptable   [ ] Signed: ____________ date: ______

## C. Pre-arrival instructions

### PAI-CPR-ADULT (draft)
- Applies when: adult or teenager not responding and not breathing normally
- Source: SRC-IN-001 p.9-10
  1. Lay the person face up on a firm flat surface (the floor).
  2. Kneel beside them. Put the heel of one hand on the centre of the chest, lower half of the breastbone, and the other hand on top.
  3. Push down hard and fast, about 100 to 120 times a minute, at least 5 cm deep, and let the chest come fully back up each time.
  4. Do not stop except when told to. Keep going until the crew takes over or the person starts to move or breathe normally.
- **OPEN:** TODO_SOURCE: the manual is written for trained rescuers and includes rescue breaths. Clinician decides the lay-caller script (compression-only or with breaths) and the counting method.

### PAI-CPR-CHILD (draft)
- Applies when: child or infant not responding and not breathing normally
- Source: SRC-IN-001 p.19-20, 27
  1. Lay the child on a firm flat surface.
  2. Child: one or two hands on the lower half of the breastbone. Infant: two fingers just below the nipple line.
  3. Push at least one third of the depth of the chest, 100 to 120 times a minute, letting the chest come fully up each time.
- **OPEN:** SOURCE_CONFLICT: the manual gives infant depth as about 5 cm on p.19-20 but about 4 cm on p.27. Steps use the one-third-of-chest rule that both pages share. Clinician to confirm.
- **OPEN:** TODO_SOURCE: lay-caller script and whether to give breaths.

### PAI-RECOVERY (draft)
- Applies when: person is not awake but is breathing normally, or a seizure has stopped
- Source: SRC-IN-001 p.17-18
  1. Kneel beside them. Put the arm nearest you out at a right angle with the palm up.
  2. Bring the far arm across the chest and hold the back of that hand against their cheek. Bend the far knee.
  3. Roll them towards you onto their side. Tilt the head back so the mouth is open and pointing slightly down.
  4. Check their breathing every 2 minutes. If breathing stops, roll them onto their back and start chest compressions.
- **OPEN:** Clinician to add the rule for suspected neck injury (source p.54 lists the situations; no caller script given).

### PAI-BLEED-PRESSURE (draft)
- Applies when: bleeding from a wound
- Source: SRC-IN-001 p.52-53
  1. Uncover the wound so you can see where the blood is coming from.
  2. Put a thick pad of clean cloth or gauze on it and press down firmly and keep pressing, for 5 to 10 minutes, without lifting to look.
  3. Keep the person lying down. If the bleeding stops, tie the pad in place with a bandage or strip of cloth.
- **OPEN:** TODO_SOURCE: what to do if the pad soaks through (source covers packing and tourniquet for providers only).

### PAI-TOURNIQUET (needs_source)
- Applies when: limb bleeding that direct pressure does not control
- Source: SRC-IN-001 p.53
  (no caller steps written: source does not support them)
- **OPEN:** TODO_SOURCE: no lay-caller tourniquet script in the sources read. Provider reference: place 2-3 inches above the wound, note the time. Clinician to decide whether callers are told this.

### PAI-AMPUTATED (draft)
- Applies when: a body part has been cut off
- Source: SRC-IN-001 p.56-57
  1. Control the bleeding on the injured person first.
  2. Wrap the cut-off part in clean damp gauze or cloth and put it in a clean plastic bag.
  3. Put that bag inside a second container with crushed ice. Never put the part directly on ice and never let it freeze.
  4. Label it and send it with the person.

### PAI-STING (draft)
- Applies when: bee or wasp sting with the stinger visible and only a local reaction
- Source: SRC-IN-001 p.38-39
  1. Scrape the stinger out sideways with a thin stiff card. Do not squeeze it.
  2. Watch for trouble breathing, dizziness or swelling of the face and tell us at once if it starts.

### PAI-SEIZURE (draft)
- Applies when: person is having a seizure now
- Source: SRC-IN-001 p.35, 37
  1. Move hard or sharp things away so they cannot hurt themselves.
  2. When the shaking stops, roll them onto their side (recovery position) and keep watching their breathing.
- **OPEN:** TODO_SOURCE: what not to do (restraining, objects in the mouth) is not stated in the pages read.

### PAI-ECLAMPSIA-POSITION (draft)
- Applies when: pregnant woman (20 weeks or more) with a seizure or severe headache and vision change
- Source: SRC-IN-001 p.44
  1. Lay her on her left side. If that is not possible, raise her right hip with a folded blanket or cushion.
  2. Stay with her and watch her breathing.

### PAI-ACS-COMFORT (needs_source)
- Applies when: suspected heart attack, person awake and breathing normally
- Source: SRC-IN-001 p.38
  (no caller steps written: source does not support them)
- **OPEN:** TODO_SOURCE: no caller-facing script in the sources read (position of comfort, rest, aspirin screening).
- **OPEN:** CREW REFERENCE ONLY, NOT A CALLER STEP: the manual says the crew gives chewable aspirin 325 mg and atorvastatin 80 mg after tele-consultation if the patient is alert. Clinician decides whether any caller instruction about aspirin is allowed.

### PAI-STROKE-TIME (draft)
- Applies when: stroke symptoms
- Source: SRC-IN-001 p.36-37
  1. Note the exact time the symptoms started, or when the person was last seen normal, and tell the crew.
  2. If the person is not awake, put them in the recovery position.
- **OPEN:** TODO_SOURCE: whether to give anything by mouth.

### PAI-DROWNING (draft)
- Applies when: person pulled from water
- Source: SRC-IN-001 p.39
  1. Do not go into the water yourself; get the person out only if you can do it safely.
  2. If they are not responding, start chest compressions (see CPR). Dry the chest if a defibrillator arrives.
  3. Remove wet clothes and cover them with a dry blanket.
- **OPEN:** Source says rescue breaths come first in drowning; lay-caller script TODO.

### PAI-STILL (draft)
- Applies when: possible neck, back or serious injury after a fall or crash
- Source: SRC-IN-001 p.54, 57, 61
  1. Keep the person as still as possible and do not move them unless there is danger such as fire or traffic.
  2. Do not try to straighten limbs. Do not remove a helmet unless told to; it needs two trained people.
- **OPEN:** DERIVED, not stated for callers: the pages describe provider techniques. Clinician must approve this lay wording.

## D. Candidate rules waiting for a source (not in the KB)

| ID | Title | Why pending | Open this to unblock |
|---|---|---|---|
| CP-C-01 | Chest discomfort that has settled | no page states urgency for pain that has stopped | NELS Doctors manual (ACS section) or MoHFW STG on chest pain |
| BR-C-01 | Breathless but speaking in sentences, with known heart, lung or kidney disease or asthma | NELS p.36 lists causes and crew actions only | NELS Doctors manual respiratory distress section; NELS p.64-67 triage chapter |
| BR-B-01 | Mild breathlessness, no red flags | no source for lower urgency | NELS p.64-67 triage; NELS Doctors manual |
| STR-C-02 | Possible stroke reported by a caller who cannot see the patient | no source for third-party uncertainty | state 108 call-taker protocol (ask the control room) |
| UNC-B-01 | Single brief faint, now fully alert, no other symptoms | no source lets this go below tier 2 level C | NELS Doctors manual syncope section |
| SZ-B-01 | Known epilepsy, usual short seizure over, back to normal | NAS lists seizure as time-critical; no source lowers it | NELS Doctors manual seizure section |
| ALG-D-01 | Sting or allergy with spreading hives, dizziness or vomiting, breathing normal | NELS p.38 says watch for low blood pressure; no urgency level | NELS Doctors manual anaphylaxis section |
| ALG-A-01 | Mild itch or small local rash | no source | NELS Doctors manual |
| ABD-C-01 | Severe or worsening abdominal pain, repeated vomiting or diarrhoea | NELS p.31 lists conditions only | NELS Nurses manual 'Acute Abdomen' (contents list shows pp.375-384) |
| ABD-B-01 | Moderate abdominal pain, stable, no red flags | no source | NELS Nurses manual 'Acute Abdomen' |
| ABD-A-01 | Mild stomach upset, no red flags | no source | NELS Nurses manual; state 108 protocol |
| BLD-A-01 | Minor cut or graze, bleeding stopped | no source | NELS Doctors manual wound care; state 108 protocol |
| FALL-C-01 | Fall in an older adult with hip or leg pain, cannot stand | NELS p.60-61 covers limb injuries but not age-based urgency | NELS Doctors manual trauma section |
| FALL-A-01 | Slipped at ground level, got up, no pain, no head strike | no source | NELS Doctors manual; state 108 protocol |
| OTH-C-01 | Urgent but nothing in the other rules applies | NAS p.54 names the tier but gives no criteria | state 108 call-taker protocol; NAS Annexures 5-12 (not read) |
