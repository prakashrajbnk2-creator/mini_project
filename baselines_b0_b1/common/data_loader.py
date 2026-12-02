"""Dataset loading and simulated en-IN call dialogue + ASR noise generation."""
from __future__ import annotations

import json
import pathlib
import random
import re
from typing import Any

from .schema import compute_wer

WORKSPACE_ROOT = pathlib.Path(__file__).resolve().parents[2]
KB_DIR = WORKSPACE_ROOT / "protocol-kb-india"
RULES_PATH = KB_DIR / "kb" / "rules.jsonl"
SCENARIO_CARDS_PATH = KB_DIR / "data" / "scenario_cards.jsonl"
LEXICON_PATH = KB_DIR / "kb" / "lexicon.csv"
UTTERANCES_PATH = KB_DIR / "tests" / "utterances.jsonl"

BASELINES_ROOT = pathlib.Path(__file__).resolve().parents[1]
SIMULATED_CALLS_PATH = BASELINES_ROOT / "data" / "simulated_calls.jsonl"


def load_rules(path: pathlib.Path = RULES_PATH) -> dict[str, dict[str, Any]]:
    """Load sourced protocol rules keyed by rule_id."""
    rules: dict[str, dict[str, Any]] = {}
    with path.open("r", encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                row = json.loads(line)
                rules[row["rule_id"]] = row
    return rules


def load_scenario_cards(path: pathlib.Path = SCENARIO_CARDS_PATH) -> list[dict[str, Any]]:
    """Load the 264 scenario cards from protocol-kb-india."""
    cards: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                cards.append(json.loads(line))
    return cards


def load_simulated_calls(path: pathlib.Path = SIMULATED_CALLS_PATH) -> list[dict[str, Any]]:
    """Load generated simulated calls JSONL."""
    rows: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                rows.append(json.loads(line))
    return rows


# ---------------------------------------------------------------------------
# Rule-grounded Indian English (en-IN) dialogue phrasing banks.
# Written from scratch in lay Indian English, never copying MPDS card wording
# and never leaking rule IDs or urgency letters into caller text.
# ---------------------------------------------------------------------------

CALLER_ROLE_PHRASES: dict[str, list[str]] = {
    "family member at home": [
        "my father", "my mother", "my husband", "my wife", "my grandfather", "my grandmother",
    ],
    "neighbour": [
        "my neighbour", "our neighbour aunty", "the uncle next door", "a lady in the next flat",
    ],
    "bystander at a roadside crash": [
        "a man here", "a two-wheeler rider", "somebody on the road", "a woman here",
    ],
    "co-worker at a workplace": [
        "my colleague", "one worker here", "our supervisor", "a staff member",
    ],
    "passer-by at a bus stop or railway station": [
        "someone near the stop", "an elderly person here", "a passenger", "a man standing here",
    ],
    "patient calling for themselves": [
        "I", "myself",
    ],
    "teenager calling for a parent": [
        "my dad", "my mom", "my papa", "my mummy",
    ],
}

SETTING_PHRASES: dict[str, list[str]] = {
    "flat on an upper floor in a city apartment block": [
        "in our flat upstairs", "on the fourth floor apartment", "inside our apartment",
    ],
    "house in a narrow lane": [
        "inside the house in a small lane", "at home in a narrow gali", "at our house",
    ],
    "highway roadside": [
        "by the side of the highway", "near the main road", "on the highway",
    ],
    "village house": [
        "at our house in the village", "near the village square", "at home",
    ],
    "workplace canteen": [
        "in the office canteen", "at the factory canteen", "near the workplace mess",
    ],
    "public transport stop": [
        "near the bus stand", "outside the railway station", "at the auto stand",
    ],
}

# Each rule has multiple distinct lay descriptions for clear vs ambiguous/hard calls,
# plus follow-up answers corresponding to the rule's key questions.
RULE_DIALOGUE_BANK: dict[str, dict[str, Any]] = {
    "ARR-E-01": {
        "clear": [
            "{subj} suddenly collapsed on the floor and is not answering when we call or tap.",
            "{subj} fell down motionless and is completely unresponsive, not taking any proper breath.",
            "{subj} is lying on the ground, no response at all and only making gasping sounds.",
        ],
        "ambiguous": [
            "{subj} just dropped down {loc}, not opening eyes, making weird choking noises.",
            "Something happened to {subj}, fell flat, not waking up, chest barely moving.",
        ],
        "hard": [
            "{subj} was walking {loc} and went down hard, staring blankly, occasional snort like gasping like a fish.",
            "Please come fast {loc}, {subj} is limp, no movement when we shake shoulders, breath sounds stopped.",
        ],
        "followups": [
            ("Is he awake and answering you?", "No, not answering at all, completely unresponsive."),
            ("Is he breathing normally, or only gasping?", "Not breathing properly, just one odd gasp and then silent."),
        ],
    },
    "ARR-E-02": {
        "clear": [
            "The small child is completely limp and not responding, not breathing properly.",
            "Our baby went quiet and blue around the lips, not waking up or breathing.",
            "A little boy collapsed {loc}, not crying, not moving, no normal breaths.",
        ],
        "ambiguous": [
            "The baby is very floppy and quiet, lips look dark, barely taking a breath.",
            "Little child is not waking up from sleep, chest is not moving properly.",
        ],
        "hard": [
            "Infant stopped crying suddenly {loc}, body turned limp and pale, just gasping once in a while.",
            "Toddler fell quiet and is turning bluish, does not react when we pat his feet.",
        ],
        "followups": [
            ("How old is the child?", "About two years old, very small child."),
            ("Is the child breathing normally, or only gasping?", "No normal breathing, only weak gasps."),
        ],
    },
    "ARR-E-03": {
        "clear": [
            "{subj} is unconscious and not answering us, and I cannot tell if breathing is normal.",
            "{subj} passed out {loc} and is not waking up, I am not sure whether breathing is happening.",
            "{subj} is unresponsive on the floor, maybe breathing or maybe not, I cannot figure out.",
        ],
        "ambiguous": [
            "{subj} is out cold {loc}, too dark and noisy here to know if chest is rising.",
            "{subj} fainted and won't wake up, I don't know how to check the breath properly.",
        ],
        "hard": [
            "{subj} is lying still {loc}, eyes closed, no reply to shouting, I am panicking and cannot tell if there is a breath.",
            "We cannot wake {subj} up, chest looks still or maybe twitching, really unsure about breathing.",
        ],
        "followups": [
            ("Can you see the chest or belly rising and falling?", "I cannot tell clearly, maybe not moving."),
            ("Can you watch for 10 seconds and tell me if there is a breath?", "I watched, still unsure, no clear breath."),
        ],
    },
    "ARR-E-04": {
        "clear": [
            "We just pulled {subj} out of the water and they are not responding at all.",
            "{subj} fell into the pond and was pulled out unconscious, not answering.",
            "{subj} drowned in a well near here, brought out onto the bank, not waking up.",
        ],
        "ambiguous": [
            "{subj} was under water in the tank, people dragged them out, lying still now.",
            "{subj} slipped into deep water {loc}, pulled out wet and silent.",
        ],
        "hard": [
            "Someone rescued {subj} from the canal just now, water came out of mouth, not moving or opening eyes.",
            "{subj} went under in the swimming pool, brought out limp and unresponsive.",
        ],
        "followups": [
            ("Is the person out of the water?", "Yes, pulled onto dry ground just now."),
            ("Are they breathing normally?", "Not waking up and breathing does not look normal."),
        ],
    },
    "CP-E-01": {
        "clear": [
            "{subj} complained of severe chest pain and then collapsed, now not responding.",
            "{subj} said heart attack, clutched the chest and fell down unconscious.",
            "{subj} had tightness in the chest and suddenly dropped {loc}, not waking up.",
        ],
        "ambiguous": [
            "{subj} was holding the left side of chest saying it hurts, then slumped down on the chair unresponsive.",
            "Pain in chest started {loc} and {subj} fainted right away, not answering now.",
        ],
        "hard": [
            "{subj} felt heavy pressure in chest and dropped flat, eyes rolled back, no reply.",
            "Sudden heart problem {loc}, {subj} went down and won't respond when we call.",
        ],
        "followups": [
            ("Is he awake and answering you?", "No, collapsed and not answering at all."),
            ("Is he breathing normally?", "Hardly breathing, looks very bad."),
        ],
    },
    "CP-D-01": {
        "clear": [
            "{subj} is having bad chest pain right now, awake and breathing normally.",
            "{subj} feels tight pressure in the chest since fifteen minutes, talking to me clearly and breathing fine.",
            "There is crushing pain in the chest right now {loc}, {subj} is conscious and answering questions.",
        ],
        "ambiguous": [
            "{subj} has heavy burning tightness across the chest right now, says it feels like heart attack, still talking.",
            "My chest is paining badly since twenty minutes, I am awake and breathing okay.",
        ],
        "hard": [
            "Discomfort right in the centre of the chest spreading to the left shoulder, {subj} is alert and breathing normally.",
            "{subj} says chest feels squeezed by a belt right now, fully conscious and speaking clearly.",
        ],
        "followups": [
            ("Is the pain there right now?", "Yes, the chest pain is still there right now."),
            ("Can he speak in full sentences?", "Yes, awake, answering and speaking in full sentences."),
        ],
    },
    "CP-D-02": {
        "clear": [
            "{subj} has severe chest pain with cold sweaty skin and cannot speak full sentences.",
            "Chest pain right now, {subj} is drenched in cold sweat, breathless and feels like fainting.",
            "{subj} has tight chest pain, skin is clammy and cold, very giddy and short of breath.",
        ],
        "ambiguous": [
            "Pain in chest and jaw, {subj} is sweating heavily and struggling to finish words.",
            "{subj} feels dizzy and cold sweat with pain in the left chest, nearly blacked out.",
        ],
        "hard": [
            "Heavy pressure in chest {loc}, {subj} is pale, clammy, nauseous and gasping between words.",
            "I have chest pain and feel very faint, sweating a lot and cannot talk properly without stopping.",
        ],
        "followups": [
            ("Can he speak in full sentences?", "No, stops after two or three words to catch breath."),
            ("Is his skin cold and sweaty?", "Yes, forehead and hands are cold and dripping with sweat."),
        ],
    },
    "BR-E-01": {
        "clear": [
            "{subj} is breathing very slowly and shallowly, almost stopping and starting, and is very drowsy.",
            "{subj} is barely breathing, very weak shallow breaths, hard to wake up.",
            "Breathing is stopping and starting in {subj}, very sleepy and does not wake easily.",
        ],
        "ambiguous": [
            "{subj} seems half asleep and chest rises only once in a long while, very shallow breath.",
            "{subj} is too drowsy to open eyes properly and breathing has slowed right down.",
        ],
        "hard": [
            "Breaths are fading out {loc}, long pauses between each shallow breath, {subj} barely groans when shaken.",
            "{subj} is lethargic and nodding off, breathing looks dangerously slow and weak.",
        ],
        "followups": [
            ("Is he awake and answering you?", "Very drowsy, barely wakes up when called loudly."),
            ("Is the chest moving?", "Very faintly, slow and stopping between breaths."),
        ],
    },
    "BR-D-01": {
        "clear": [
            "{subj} has severe breathlessness, cannot speak full sentences and makes a high-pitched noisy breathing sound.",
            "{subj} is struggling hard to breathe, lips look bluish and cannot finish a sentence.",
            "Noisy stridor breathing and drooling, {subj} cannot swallow saliva and is choking for air.",
        ],
        "ambiguous": [
            "{subj} is wheezing loudly {loc}, sitting hunched forward and only managing single words.",
            "Breathing is very tight and noisy, {subj} is gasping for air and lips look grey.",
        ],
        "hard": [
            "I cannot talk properly, throat feels narrow with whistling sound every breath.",
            "{subj} is pulling chest muscles hard to breathe, drooling and unable to speak a sentence.",
        ],
        "followups": [
            ("Can he say a full sentence without stopping for breath?", "No, cannot speak even a short sentence."),
            ("Is there swelling of the face or lips?", "No face swelling, just severe wheezing and bluish lips."),
        ],
    },
    "STR-E-01": {
        "clear": [
            "{subj} had sudden face droop and weakness on one side, and now is not responding and not breathing normally.",
            "Stroke signs started {loc}, mouth went crooked, and now {subj} is unconscious with abnormal breathing.",
            "{subj} had paralysis on one side and collapsed unresponsive, breathing is abnormal.",
        ],
        "ambiguous": [
            "Speech became slurred suddenly, then {subj} slumped unconscious and is snoring strangely.",
            "{subj} lost strength in one arm and fainted, now not waking up or breathing properly.",
        ],
        "hard": [
            "Face twisted to one side suddenly {loc}, then {subj} stopped replying and takes ragged breaths.",
            "{subj} had sudden confusion and dropped down unresponsive after one side went weak.",
        ],
        "followups": [
            ("Is he awake and answering you?", "No, not responding at all now."),
            ("Is he breathing normally?", "No, breathing sounds irregular and strained."),
        ],
    },
    "STR-D-01": {
        "clear": [
            "{subj} suddenly has face drooping, arm weakness and slurred speech since one hour.",
            "Started thirty minutes ago: {subj} cannot lift the right arm, mouth is crooked and words are garbled.",
            "Sudden paralysis on one side and trouble walking {loc}, happened within the last two hours.",
        ],
        "ambiguous": [
            "About an hour back {subj} suddenly started speaking nonsense and one side of the face looks fallen.",
            "{subj} dropped a cup because left hand went weak and vision went double just now.",
        ],
        "hard": [
            "Sudden terrible headache with vomiting, {subj} is stumbling and one corner of mouth is sagging since 45 minutes.",
            "I cannot speak clearly all of a sudden and my left leg feels heavy, started twenty minutes ago.",
        ],
        "followups": [
            ("What time did it start, or when was he last normal?", "Started about one hour ago, was completely normal before."),
            ("Can he smile, lift both arms and speak clearly?", "No, smile is lopsided, one arm drops and speech is slurred."),
        ],
    },
    "STR-D-02": {
        "clear": [
            "{subj} had slurred speech and arm weakness that started six hours ago and is slightly better now.",
            "Paralysis signs started yesterday evening, more than five hours ago, symptoms are slowly improving.",
            "{subj} had a crooked smile and weak hand since early morning over six hours back.",
        ],
        "ambiguous": [
            "Earlier today around 6 hours ago {subj} couldn't talk properly, now talking a bit better but still weak.",
            "Weakness on one side began more than 5 hours ago {loc}, seems a little improved now.",
        ],
        "hard": [
            "Morning around seven hours back {subj} suddenly had double vision and clumsy hand, now partially recovered.",
            "Speech went garbled seven hours ago, improving slightly now but still not normal.",
        ],
        "followups": [
            ("When exactly did it start?", "More than six hours ago, earlier in the day."),
            ("Is he better or the same now?", "Slightly better than before, though still weak."),
        ],
    },
    "UNC-E-01": {
        "clear": [
            "{subj} is completely unconscious, not responding at all and not breathing normally.",
            "{subj} passed out {loc}, will not wake up and stopped breathing normally.",
            "{subj} is senseless on the bed, no response to shaking and no normal breathing.",
        ],
        "ambiguous": [
            "{subj} went unconscious suddenly, we tried splashing water, no movement and breath looks stopped.",
            "Person is out cold {loc}, no reply and chest is not moving normally.",
        ],
        "hard": [
            "{subj} fainted and stayed completely dead weight, no reaction to pain and breathing has stopped.",
            "Found {subj} unconscious {loc}, cannot wake them and breaths are abnormal.",
        ],
        "followups": [
            ("Is he breathing normally, or only gasping?", "Not breathing normally, no chest rise."),
        ],
    },
    "UNC-D-01": {
        "clear": [
            "{subj} is unconscious and not responding, but is breathing normally.",
            "{subj} passed out and will not wake up when we shout, though chest is rising and breathing is normal.",
            "{subj} is senseless on the floor, not answering at all, breathing regularly.",
        ],
        "ambiguous": [
            "{subj} blacked out {loc} and won't open eyes, seems to be breathing fine.",
            "Not waking up even when tapped hard, yet breathing steadily.",
        ],
        "hard": [
            "Found {subj} unresponsive on the sofa, steady normal breaths in and out, won't answer voice.",
            "{subj} fainted and stays out cold {loc}, breathing sounds smooth and normal.",
        ],
        "followups": [
            ("Is he breathing normally?", "Yes, chest is moving smoothly and breathing is normal."),
            ("Is there vomit in the mouth?", "No vomit seen in the mouth."),
        ],
    },
    "UNC-D-02": {
        "clear": [
            "{subj} is awake but very confused and drowsy, only responding when we shout loudly.",
            "{subj} is talking nonsense, does not know where he is and keeps drifting off unless shaken.",
            "{subj} is a diabetic, feels very sleepy, confused and barely reacts to voice.",
        ],
        "ambiguous": [
            "{subj} is awake with eyes half open, not making sense and very drowsy {loc}.",
            "Sugar seems low, {subj} is mumbling and only answers when pinched or shouted at.",
        ],
        "hard": [
            "{subj} keeps nodding off mid-sentence, disoriented about time and place, wakes only to loud voice.",
            "Awake but totally muddled and sluggish {loc}, takes sugar tablets regularly.",
        ],
        "followups": [
            ("Does he know where he is and who you are?", "No, very confused, does not recognize us clearly."),
            ("Does he have diabetes or take sugar medicines?", "Yes, takes diabetes tablets every day."),
        ],
    },
    "UNC-C-01": {
        "clear": [
            "{subj} fainted and collapsed a few minutes ago, but is now awake, responding and breathing normally.",
            "{subj} felt giddy and blacked out {loc}, now fully awake and talking normally.",
            "{subj} collapsed from standing, woke up after one minute and is breathing fine now.",
        ],
        "ambiguous": [
            "I felt very dizzy and fainted briefly, now I am sitting up and talking fine.",
            "{subj} passed out for a short moment {loc}, now answering everything and breathing okay.",
        ],
        "hard": [
            "Sudden blackout in the heat {loc}, {subj} came round within seconds, alert and speaking clearly now.",
            "{subj} slumped down giddy, now wide awake with no chest pain and normal breathing.",
        ],
        "followups": [
            ("Is he fully awake and talking normally?", "Yes, completely awake and talking properly now."),
            ("Any chest pain, breathlessness or injury?", "No chest pain, no breathing problem and no injury."),
        ],
    },
    "SZ-E-01": {
        "clear": [
            "{subj} had a seizure just now and afterwards lips turned blue and is not breathing normally.",
            "{subj} had fits {loc}, shaking stopped but now not breathing properly and lips look blue.",
            "After a convulsion {subj} is limp, blue around the mouth and not taking normal breaths.",
        ],
        "ambiguous": [
            "{subj} had heavy fits, now quiet with bluish lips and weird breathing.",
            "The shaking ended a minute ago, {subj} looks grey-blue and breathing is not normal.",
        ],
        "hard": [
            "Post-seizure {subj} did not catch breath, lips turned dark blue and chest barely moves.",
            "{subj} finished jerking {loc}, now unresponsive with blue lips and abnormal breathing.",
        ],
        "followups": [
            ("Is he breathing now?", "Not breathing properly after the fit stopped."),
            ("Are his lips blue?", "Yes, lips look distinctly blue."),
        ],
    },
    "SZ-D-01": {
        "clear": [
            "{subj} is having a seizure right now, shaking and jerking all over.",
            "{subj} is having active fits {loc}, whole body jerking and teeth clenched.",
            "Convulsions are happening right now, {subj} fell down and limbs are shaking violently.",
        ],
        "ambiguous": [
            "{subj} suddenly stiffened and started jerking uncontrollably {loc}, still shaking.",
            "Fits started two minutes ago and {subj} is still convulsing on the floor.",
        ],
        "hard": [
            "Eyes rolled up and rhythmic jerking in arms and legs happening right now {loc}.",
            "{subj} is having non-stop shaking movements on the ground for three minutes.",
        ],
        "followups": [
            ("Is he shaking right now?", "Yes, still shaking and jerking right now."),
            ("How long has it been going on?", "Around two to three minutes so far."),
        ],
    },
    "SZ-D-02": {
        "clear": [
            "{subj} had a seizure that has stopped now, but he is very drowsy and confused.",
            "The fits stopped two minutes ago, {subj} is breathing normally now but very sleepy and disoriented.",
            "{subj} had a convulsion {loc}; shaking is over and now he is confused and sluggish.",
        ],
        "ambiguous": [
            "The jerking stopped before I called, now {subj} is groggy and not talking sensibly.",
            "{subj} came out of a fit {loc}, sleepy and muddled when we ask questions.",
        ],
        "hard": [
            "Shaking episode ended a few minutes back, {subj} is breathing steadily yet extremely drowsy and confused.",
            "No longer fitting now, just confused, tired and slow to answer {loc}.",
        ],
        "followups": [
            ("When did it stop?", "It stopped about three minutes ago."),
            ("Is he breathing normally?", "Yes, breathing normally now, just very sleepy."),
        ],
    },
    "SZ-D-03": {
        "clear": [
            "A pregnant woman who is seven months along is having a seizure right now.",
            "My pregnant wife is 28 weeks along and suddenly had a fit after severe headache and blurred vision.",
            "She is 30 weeks pregnant {loc}, complaining of terrible headache, blurry vision and started fitting.",
        ],
        "ambiguous": [
            "She is eight months pregnant, saw flashes in her eyes, bad headache and now started shaking.",
            "Pregnant lady past 20 weeks {loc} got severe headache with vision trouble and sudden convulsions.",
        ],
        "hard": [
            "Expecting mother in her seventh month suddenly had spots before eyes, head pounding, then went into a fit.",
            "Seven months pregnant woman {loc} having fits and severe headache.",
        ],
        "followups": [
            ("How many weeks pregnant is she?", "Around 28 to 30 weeks pregnant, seventh month."),
            ("Is she having a fit now?", "Yes, had a fit just now and still confused."),
        ],
    },
    "BLD-E-01": {
        "clear": [
            "Heavy blood is spurting from {subj}'s leg and bleeding will not stop even with cloth pressed.",
            "{subj} has a deep cut {loc}, blood is soaking right through the towels and he looks pale, cold and clammy.",
            "Massive bleeding that will not stop with firm pressure, {subj} is getting drowsy and cold.",
        ],
        "ambiguous": [
            "Lots of bright blood pumping out from a deep wound, cloth is soaked red and {subj} feels faint.",
            "We pressed hard for ten minutes {loc} but blood keeps pouring out and {subj} is pale and sweaty.",
        ],
        "hard": [
            "Deep glass cut on the arm, blood spurting steadily, {subj} is cold, clammy and getting sleepy.",
            "Cannot control the bleeding at all {loc}, towels drenched and {subj} looks shocked and pale.",
        ],
        "followups": [
            ("Where is the blood coming from?", "Deep cut on the leg, pouring heavily."),
            ("Is it spurting or soaking through the cloth?", "Yes, spurting and soaking straight through."),
        ],
    },
    "BLD-D-01": {
        "clear": [
            "{subj} was in a two-wheeler road crash {loc}, awake now, has bad neck pain and cannot move his legs.",
            "Bike accident on the road: {subj} fell hard and has back pain with numbness and weakness in the arms.",
            "Hit by a vehicle in a road crash, {subj} is confused, has severe neck pain and tingling numbness.",
        ],
        "ambiguous": [
            "{subj} fell off a scooter in a crash, helmet cracked, complaining of spine pain and weak legs.",
            "Fell from height at work {loc}, now having back pain and numbness in feet.",
        ],
        "hard": [
            "Two-wheeler skidded and hit a divider, {subj} is conscious but complains of neck stiffness and cannot feel toes.",
            "Serious road crash {loc}, {subj} is slightly confused and unable to lift legs properly.",
        ],
        "followups": [
            ("What happened?", "High-speed two-wheeler road crash just now."),
            ("Is he awake? Can he move his arms and legs?", "Awake, but says legs feel numb and weak, neck hurts."),
        ],
    },
    "BLD-D-02": {
        "clear": [
            "{subj}'s finger was cut off in a machine {loc} and there is bleeding.",
            "Open fracture after an injury: bone is visible through the skin on {subj}'s leg.",
            "Part of the hand got severed in a workshop machine, bone is sticking out.",
        ],
        "ambiguous": [
            "Machine accident {loc}, tip of thumb completely amputated and bleeding.",
            "Arm broke badly and white bone is poking out through the torn skin.",
        ],
        "hard": [
            "Industrial cutter sliced off two fingers {loc}, we wrapped it in cloth.",
            "Shin bone is clearly visible through an open wound after a heavy metal bar hit.",
        ],
        "followups": [
            ("Do you have the cut-off part?", "Yes, we found the severed finger."),
            ("Is the bleeding under control?", "Bleeding has slowed with pressure, bone/wound is open."),
        ],
    },
    "BLD-C-01": {
        "clear": [
            "{subj} got a cut on the hand while chopping vegetables, bleeding has stopped with pressure and he is fully alert.",
            "Small knife cut on the forearm {loc}, bleeding is controlled now with a bandage, awake and fine.",
            "{subj} had a minor cut on the foot, bleeding stopped after pressing, no crash or fall.",
        ],
        "ambiguous": [
            "Cut on finger {loc}, bled for five minutes but stopped completely after holding cloth tightly, awake and talking.",
            "Clean kitchen cut on palm, bleeding is under control now and no dizziness.",
        ],
        "hard": [
            "I sliced my shin on a tin edge {loc}, bleeding stopped with firm pressure, I am alert and walking okay.",
            "Moderate laceration on arm, bleeding controlled with dressing, no serious impact.",
        ],
        "followups": [
            ("Has the bleeding stopped?", "Yes, bleeding stopped after holding pressure."),
            ("How did it happen?", "Simple kitchen/household cut, no fall or vehicle crash."),
        ],
    },
    "ALG-E-01": {
        "clear": [
            "{subj}'s face, lips and tongue are swollen with noisy breathing after a bee sting.",
            "After taking new medicine {subj} has hives, throat feels tight, trouble swallowing and noisy breathing.",
            "{subj} ate prawns and now lips are swollen, struggling to breathe and collapsed.",
        ],
        "ambiguous": [
            "Wasp stung {subj} {loc}, now face is puffing up, voice sounds hoarse and breathing is noisy.",
            "Allergic reaction after food: tongue swelling, dizzy and hard to swallow.",
        ],
        "hard": [
            "Started itching after antibiotics {loc}, now eyelids and lips puffed up and whistling sound when breathing.",
            "{subj} got stung by hornet, feels throat closing up and nearly fainted.",
        ],
        "followups": [
            ("Is his face, lip or tongue swollen?", "Yes, lips and face are noticeably swollen."),
            ("Is he struggling to breathe?", "Yes, breathing is noisy and throat feels tight."),
        ],
    },
    "ALG-C-01": {
        "clear": [
            "A bee stung {subj} on the hand, there is pain and swelling only at the sting site and breathing is normal.",
            "Wasp sting on the ankle {loc}, local redness and swelling on the foot only, talking and breathing fine.",
            "Got stung by a bee on the arm, only local sting-site swelling, no face swelling and normal breathing.",
        ],
        "ambiguous": [
            "Insect sting on wrist {loc}, local bump hurts a bit, breathing completely normal.",
            "I got a bee sting on my finger, swelling is only around the finger, I feel fine otherwise.",
        ],
        "hard": [
            "Honeybee stung {subj} near the elbow {loc}, stinger visible, no hives elsewhere, breathing easily.",
            "Painful red lump just where wasp stung on neck/shoulder area, no lip swelling and speaking normally.",
        ],
        "followups": [
            ("Is the stinger still in?", "Yes, I can see the tiny black stinger in the skin."),
            ("Any swelling of face, dizziness or trouble breathing?", "No face swelling, no dizziness, breathing is totally normal."),
        ],
    },
    "ALG-C-02": {
        "clear": [
            "{subj} has widespread hives and red rash itching all over the body, breathing normally and no facial swelling.",
            "Allergic rash and bumps spread across chest and arms {loc}, no swelling of lips and breathing fine.",
            "{subj} broke out in hives all over after eating something, breathing is normal and face is not swollen.",
        ],
        "ambiguous": [
            "Red itchy patches appeared all over the back and legs {loc}, breathing smoothly, no lip puffiness.",
            "I have widespread hives since half an hour, voice and breathing are completely normal.",
        ],
        "hard": [
            "Skin rash and welts across trunk and thighs {loc}, itching badly, no throat tightness or face swelling.",
            "Whole body rash came up after new soap/food, breathing normal and alert.",
        ],
        "followups": [
            ("Is the rash all over?", "Yes, hives are spread across arms, chest and back."),
            ("Is his breathing normal?", "Yes, breathing is normal and no face or lip swelling."),
        ],
    },
    "ABD-D-01": {
        "clear": [
            "{subj} has severe stomach pain and is vomiting blood right now.",
            "{subj} is vomiting dark red blood {loc}, looks pale, cold and clammy and nearly fainted.",
            "Terrible abdominal pain with cold sweaty skin and fainting {loc}, threw up blood twice.",
        ],
        "ambiguous": [
            "Sharp belly pain since morning, just vomited blood-stained fluid and feels very dizzy and cold.",
            "{subj} has bad stomach ache {loc}, pale and cold skin, fainted in the bathroom.",
        ],
        "hard": [
            "Throwing up coffee-ground blood and severe upper tummy pain, {subj} is clammy and weak.",
            "{subj} collapsed briefly with intense belly pain, skin feels ice cold and sweaty.",
        ],
        "followups": [
            ("Is he vomiting blood?", "Yes, vomited blood twice."),
            ("Is he pale and cold or did he faint?", "Very pale and cold, felt like fainting."),
        ],
    },
    "ABD-D-02": {
        "clear": [
            "My wife is seven months pregnant and has severe abdominal pain and vaginal bleeding.",
            "She is 26 weeks pregnant {loc}, suddenly started bleeding heavily from below with stomach cramps.",
            "Pregnant woman past 20 weeks has bad tummy pain, severe headache and blurred vision.",
        ],
        "ambiguous": [
            "She is six months pregnant {loc}, complaining of sharp lower belly pain and spotting blood.",
            "Expecting mother at 24 weeks has terrible headache, blurry eyesight and upper belly pain.",
        ],
        "hard": [
            "Eighth month of pregnancy {loc}, sudden vaginal bleeding with continuous abdominal pain.",
            "Woman 28 weeks pregnant feels dizzy, seeing spots and painful tight stomach.",
        ],
        "followups": [
            ("How many weeks pregnant is she?", "About 26 weeks pregnant, over six months."),
            ("Is she bleeding or in severe pain?", "Yes, bleeding and having severe abdominal pain."),
        ],
    },
    "FALL-E-01": {
        "clear": [
            "{subj} fell down hard {loc} and is now not responding and not breathing normally.",
            "After a bad fall {subj} is unconscious on the floor with heavy bleeding from the head.",
            "{subj} slipped and fell, now unresponsive and blood is pouring out.",
        ],
        "ambiguous": [
            "{subj} tumbled down {loc}, lying motionless, not answering and breathing sounds abnormal.",
            "Big fall {loc}, {subj} won't wake up and is bleeding heavily.",
        ],
        "hard": [
            "{subj} collapsed onto the concrete floor after tripping, no reply to voice and heavy bleeding.",
            "After falling, {subj} is unconscious and only gasping.",
        ],
        "followups": [
            ("Is he awake and answering you?", "No, not responding at all."),
            ("Is he breathing normally? Is there heavy bleeding?", "Not breathing normally and bleeding heavily."),
        ],
    },
    "FALL-D-01": {
        "clear": [
            "{subj} fell from the terrace height {loc}, hit the head and is vomiting and confused.",
            "{subj} fell down a flight of stairs, hit his head, very drowsy and has neck pain.",
            "Fell from a ladder {loc}, awake now but complaining of back pain and numbness in legs.",
        ],
        "ambiguous": [
            "{subj} fell off the balcony roof, confused and threw up once, back hurts.",
            "Slipped from second-floor scaffolding, head strike and weakness in arms.",
        ],
        "hard": [
            "Fell from about ten feet {loc}, conscious but keeps asking the same question and vomiting.",
            "{subj} tumbled down the stone staircase, neck hurts badly and cannot move legs well.",
        ],
        "followups": [
            ("How far did he fall?", "Fell from the terrace, about ten to twelve feet."),
            ("Is he awake and clear-headed?", "Awake but confused and vomited after hitting head."),
        ],
    },
    "FALL-B-01": {
        "clear": [
            "{subj} slipped on the wet floor and twisted an ankle, pain and swelling in one leg only, alert and no head injury.",
            "{subj} fell at ground level {loc}, arm is swollen and painful, fully awake, no neck or back pain and no bleeding.",
            "I tripped on the doorstep and hurt my wrist, pain in one arm only, did not hit my head and no other pain.",
        ],
        "ambiguous": [
            "{subj} slipped near the steps {loc}, leg is swollen and cannot put weight on it, awake and talking fine, no head strike.",
            "Twisted knee after a simple slip {loc}, swelling on one knee, completely alert with no back pain or bleeding.",
        ],
        "hard": [
            "Landed on right shoulder after stumbling on a mat {loc}, one arm hurts to lift, no head bump, no neck pain, no cuts.",
            "{subj} fell while walking slowly, ankle looks sprained and swollen, talking clearly, nothing else injured.",
        ],
        "followups": [
            ("Can he move it?", "Hurts to move that one ankle/arm, other limbs move fine."),
            ("Did he hit his head?", "No head strike, no neck or back pain, no bleeding."),
        ],
    },
    "OTH-A-01": {
        "clear": [
            "We need a patient transport ambulance to shift my grandfather home after hospital discharge, he is awake and stable.",
            "Can we book an ambulance for a scheduled dialysis appointment tomorrow? Patient is awake, breathing normally, no pain.",
            "Looking for routine transport to shift a stable patient from clinic to home, no chest pain or bleeding.",
        ],
        "ambiguous": [
            "Just calling for advice and non-emergency transport to take an elderly relative for check-up, completely stable.",
            "Need a vehicle to move a discharged patient home {loc}, breathing fine and no emergency symptoms.",
        ],
        "hard": [
            "Doctor said we can take him home now, just need transport support, he is alert, no breathing trouble or bleeding.",
            "Asking for advice or routine transfer to another clinic for follow-up dressing, patient is comfortable and stable.",
        ],
        "followups": [
            ("Is the person awake and breathing normally?", "Yes, completely awake, comfortable and breathing normally."),
            ("Is there any chest pain, bleeding or breathing trouble?", "No chest pain, no bleeding, no breathing trouble at all."),
        ],
    },
}


# Realistic Whisper / Svarah en-IN ASR noise corruptions
ASR_SUBSTITUTIONS: list[tuple[str, str]] = [
    ("heart attack", "hart atack"),
    ("chest pain", "chest pian"),
    ("breathing", "breething"),
    ("breathe", "breath"),
    ("unconscious", "unconcious"),
    ("seizure", "siezure"),
    ("responding", "respondin"),
    ("swollen", "sollen"),
    ("swelling", "sweling"),
    ("bleeding", "bleading"),
    ("vomiting", "womiting"),
    ("ambulance", "ambulence"),
    ("drooping", "droping"),
    ("slurred", "slured"),
    ("paralysis", "paralisis"),
    ("whisper", "wisper"),
    ("pain", "pane"),
    ("right", "rite"),
    ("night", "nite"),
    ("weak", "week"),
    ("floor", "flor"),
    ("pulse", "puls"),
    ("dizzy", "dizy"),
    ("sweating", "sweting"),
    ("pregnant", "pregnent"),
    ("throat", "trote"),
    ("cannot", "canot"),
    ("normal", "norml"),
    ("stomach", "stumach"),
    ("accident", "acident"),
    ("two-wheeler", "two wheler"),
    ("hospital", "hospitl"),
    ("transport", "transpot"),
    ("ambulance", "ambulans"),
    ("conscious", "consious"),
    ("gasping", "gasp ing"),
    ("very", "wery"),
    ("water", "vater"),
    ("voice", "woice"),
]

NOISE_FILLERS = ["uh", "umm", "[static]", "[horn]", "hello?"]


def inject_asr_noise(text: str, noise_level: int, rng: random.Random) -> str:
    """Apply deterministic-seeded Whisper/Svarah-style en-IN ASR errors.

    noise_level: 1 (~12% WER), 2 (~24% WER), 3 (~36% WER).
    """
    if noise_level <= 0:
        return text

    out = text.lower()
    # Remove punctuation like raw ASR transcripts
    out = re.sub(r"[,.;!?]", "", out)

    sub_prob = {1: 0.25, 2: 0.50, 3: 0.78}[noise_level]
    drop_prob = {1: 0.03, 2: 0.08, 3: 0.14}[noise_level]
    insert_prob = {1: 0.02, 2: 0.05, 3: 0.09}[noise_level]

    for src, dst in ASR_SUBSTITUTIONS:
        if src in out and rng.random() < sub_prob:
            out = out.replace(src, dst)

    words = out.split()
    noisy_words: list[str] = []
    for idx, w in enumerate(words):
        # Protect core negation or keep natural random drops
        if len(words) > 5 and idx not in (0,) and rng.random() < drop_prob and w not in {"not", "no"}:
            continue
        # Occasional phonetic character drop in long words
        if len(w) >= 6 and rng.random() < drop_prob:
            pos = rng.randint(1, len(w) - 2)
            w = w[:pos] + w[pos + 1 :]
        noisy_words.append(w)
        if rng.random() < insert_prob:
            noisy_words.append(rng.choice(NOISE_FILLERS))

    if not noisy_words:
        return out
    return " ".join(noisy_words)


FOLLOWUP_PARAPHRASES: dict[str, list[str]] = {
    "yes": ["yeah", "correct", "yes sir", "yes madam", "haan yes"],
    "no": ["nope", "no not really", "nothing like that", "nahi no"],
    "breathing": ["taking breaths", "breath", "chest movement"],
    "normally": ["properly", "fine", "okay", "regularly"],
    "awake": ["conscious", "alert", "eyes open"],
    "bleeding": ["blood coming", "losing blood"],
    "swollen": ["puffed up", "swelling"],
    "pain": ["aching", "hurting", "discomfort"],
    "confused": ["muddled", "disoriented", "not clear"],
    "pregnant": ["expecting", "carrying"],
    "shaking": ["jerking", "convulsing", "fitting"],
}


def _paraphrase_for_test(text: str, rng: random.Random) -> str:
    """Apply lexical paraphrasing on test-split answers to avoid template memorization."""
    out = text
    for src, alts in FOLLOWUP_PARAPHRASES.items():
        pat = re.compile(rf"\b{re.escape(src)}\b", re.IGNORECASE)
        if pat.search(out) and rng.random() < 0.75:
            out = pat.sub(rng.choice(alts), out, count=1)
    return out


def build_dialogue_for_card(card: dict[str, Any], rng: random.Random) -> list[dict[str, Any]]:
    """Build a multi-turn synthetic caller/dispatcher transcript for a scenario card.

    Uses split-disjoint opening templates and paraphrased follow-ups so test
    scenarios evaluate genuine generalization rather than boilerplate memorization.
    """
    rule_id = card["gold"]["rule_id"]
    bank = RULE_DIALOGUE_BANK[rule_id]
    diff = card["difficulty"]
    style = card["speech_style"]
    split = card.get("split", "test")

    subj = rng.choice(CALLER_ROLE_PHRASES.get(card["caller_type"], ["the patient"]))
    loc = rng.choice(SETTING_PHRASES.get(card["setting"], ["here"]))

    pool = bank[diff]
    if len(pool) >= 2:
        if split in ("dev", "calibration"):
            candidates = pool[:-1]
        else:
            candidates = pool[-1:]
    else:
        candidates = pool

    opening_tpl = rng.choice(candidates)
    opening = opening_tpl.format(subj=subj, loc=loc)
    if split == "test":
        opening = _paraphrase_for_test(opening, rng)

    # Capitalize first letter cleanly
    opening = opening[0].upper() + opening[1:]

    if style == "hurried and fragmented":
        prefix = rng.choice(["Please send ambulance fast!", "Hurry up please!", "Come quickly!"])
        opening = f"{prefix} {opening}"
    elif style == "formal en-IN":
        opening = f"Excuse me, {opening[0].lower() + opening[1:]} Kindly assist."

    turns: list[dict[str, Any]] = [
        {"id": "t1", "speaker": "caller", "text": opening, "at": 0},
    ]
    t = 10
    followups = bank["followups"]
    # On ambiguous/hard calls, caller information can be rushed or incomplete
    max_followups = 1 if (diff in ("ambiguous", "hard") and rng.random() < 0.45) else len(followups)
    for idx, (q, a) in enumerate(followups[:max_followups], start=1):
        turns.append({"id": f"t{2 * idx}", "speaker": "dispatcher", "text": q, "at": t})
        t += 8
        ans = _paraphrase_for_test(a, rng) if split == "test" else a
        if diff == "hard" and rng.random() < 0.35:
            ans = "I am not completely sure, please just send help quickly."
        elif style == "hurried and fragmented" and idx == 1:
            ans = f"Quickly please, {ans[0].lower() + ans[1:]}"
        turns.append({"id": f"t{2 * idx + 1}", "speaker": "caller", "text": ans, "at": t})
        t += 10
    return turns


def transcript_to_text(transcript: list[dict[str, Any]], caller_only: bool = False) -> str:
    """Flatten transcript turns into a single text string for model input."""
    lines = []
    for turn in transcript:
        if caller_only and turn["speaker"] != "caller":
            continue
        lines.append(f"{turn['speaker'].capitalize()}: {turn['text']}")
    return "\n".join(lines)


def caller_text_only(transcript: list[dict[str, Any]]) -> str:
    """Return concatenated caller utterances without speaker prefixes."""
    return " ".join(t["text"] for t in transcript if t["speaker"] == "caller")


def generate_all_calls(seed: int = 42) -> list[dict[str, Any]]:
    """Generate clean + noise_1/2/3 simulated calls for all 264 scenario cards."""
    cards = load_scenario_cards()
    records: list[dict[str, Any]] = []

    for idx, card in enumerate(cards):
        rng = random.Random(seed * 1000 + idx)
        clean_turns = build_dialogue_for_card(card, rng)
        clean_caller = caller_text_only(clean_turns)

        # Clean version
        records.append({
            "call_id": f"CALL-{card['scenario_id']}-CLN",
            "scenario_id": card["scenario_id"],
            "split": card["split"],
            "channel": "clean",
            "noise_level": 0,
            "noise_profile": None,
            "wer": 0.0,
            "difficulty": card["difficulty"],
            "speech_style": card["speech_style"],
            "transcript": clean_turns,
            "text_full": transcript_to_text(clean_turns, caller_only=False),
            "text_caller": clean_caller,
            "gold": card["gold"],
        })

        # Noisy versions: noise_1, noise_2 (from card metadata), plus noise_3
        profiles = [nv["profile"] for nv in card.get("noisy_versions", [])]
        while len(profiles) < 3:
            profiles.append("traffic and horns")

        for nl in (1, 2, 3):
            noisy_turns = []
            for turn in clean_turns:
                if turn["speaker"] == "caller":
                    nt = inject_asr_noise(turn["text"], nl, rng)
                    noisy_turns.append({**turn, "text": nt})
                else:
                    noisy_turns.append(dict(turn))
            noisy_caller = caller_text_only(noisy_turns)
            wer = compute_wer(clean_caller, noisy_caller)
            records.append({
                "call_id": f"CALL-{card['scenario_id']}-N{nl}",
                "scenario_id": card["scenario_id"],
                "split": card["split"],
                "channel": "noisy",
                "noise_level": nl,
                "noise_profile": profiles[nl - 1],
                "wer": wer,
                "difficulty": card["difficulty"],
                "speech_style": card["speech_style"],
                "transcript": noisy_turns,
                "text_full": transcript_to_text(noisy_turns, caller_only=False),
                "text_caller": noisy_caller,
                "gold": card["gold"],
            })

    return records
