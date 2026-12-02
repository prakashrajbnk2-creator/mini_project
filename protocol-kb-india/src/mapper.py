"""Keyword-to-protocol mapper for caller text (clean or ASR-noisy).

Keyword hits only PROPOSE candidate complaints. They never decide the level: `suggestion` is always None here;
the level comes from the retrieval + citation-check + calibration pipeline downstream.

Pipeline: normalise -> lexicon match (exact, then fuzzy) -> context weights (negation, history, media, distant
third party) -> case entry (responsive? breathing normally?) -> candidate complaints -> within-complaint BM25 retrieval
-> red flags (always hand off) -> next question -> hand-off reason.

Production uses only lexicon rows with checked_by filled and language en-IN (decision in kb/region.yaml).
Tests and development may pass allow_unchecked=True.  Phonetic matching is NOT implemented.
"""
import json, re, sys, pathlib
from rank_bm25 import BM25Okapi
from rapidfuzz import fuzz

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from validate import load_all  # noqa: E402

CONTRACTIONS = [("can't", "cannot"), ("won't", "will not"), ("isn't", "is not"), ("wasn't", "was not"), ("doesn't", "does not"),
                ("didn't", "did not"), ("don't", "do not"), ("aren't", "are not"), ("couldn't", "could not"), ("hasn't", "has not"),
                ("he's", "he is"), ("she's", "she is"), ("it's", "it is"), ("i'm", "i am"), ("there's", "there is")]
NEG_CUES = {"not", "no", "never", "without", "nothing"}
HISTORY = ["last year", "years ago", "year ago", "months ago", "month ago", "long back", "previously", "history of", "in the past", "two years", "some years"]
MEDIA = ["on tv", "on television", "in a movie", "in the movie", "in a serial", "on the news", "watching", "film", "serial", "saw it"]
THIRD = re.compile(r"\b(friend|neighbour|neighbor|colleague|someone)\s?'?s?\s(mother|father|wife|husband|son|daughter|relative|mom|dad)\b")
CHILD = re.compile(r"\b(baby|infant|newborn|toddler|child|kid)\b")
YEARS = re.compile(r"\b(\d{1,2}) ?(?:year|yr)s? old\b|\b(\d{1,2}) ?(?:year|yr)s?\b")
WATER = re.compile(r"\b(water|drown|drowned|drowning|pool|well|pond|river|sea|lake)\b")
BREATH_UNSURE = re.compile(r"(not sure|cannot tell|do not know|dont know|unsure|can not tell).{0,25}breath")
SYN = {"chest pain": ["chest pain", "heart attack", "pain in chest", "pain in the chest"], "fainted": ["fainted", "faint", "collapsed", "blacked out", "passed out"],
       "pregnant": ["pregnant", "pregnancy"], "fitting": ["fits", "fit", "seizure", "convulsion", "convulsing"],
       "bleeding": ["bleeding", "blood"], "hives": ["hives", "rash"], "breathless": ["breathless", "cannot breathe", "short of breath"],
       "hit head": ["hit his head", "hit her head", "hit head", "head injury", "hit the head"], "vomiting": ["vomiting", "vomit"]}

def normalise(text):
    t = text.lower().replace("\u2019", "'").replace("\u2018", "'")
    for a, b in CONTRACTIONS:
        t = t.replace(a, b)
    t = re.sub(r"'s\b", "", t)
    t = re.sub(r"[^a-z0-9\s]", " ", t)
    return re.sub(r"\s+", " ", t).strip()

def fuzzy_tokens(win, term):
    """Same word count; every word pair must be close (>=80) and the whole phrase >=88. Stops 'is breathing' matching 'noisy breathing'."""
    a, b = win.split(), term.split()
    if len(a) != len(b):
        return False
    for x, y in zip(a, b):
        if x != y and (x in y or y in x):      # 'conscious' must never match 'unconscious'
            return False
        if fuzz.ratio(x, y) < 80:
            return False
    return fuzz.ratio(win, term) >= 88

class Mapper:
    def __init__(self, kb_dir=None, allow_unchecked=False, include_languages=("en-IN",)):
        d = load_all(kb_dir) if kb_dir else load_all()
        self.d = d
        self.rules = {r["rule_id"]: r for r in d["rules"]}
        self.complaints = {c["complaint_id"]: c for c in d["complaints"]}
        rows = [r for r in d["lexicon"] if r["language"] in include_languages and (allow_unchecked or r["checked_by"])]
        self.rows = rows
        self.index = {}
        for r in rows:
            toks = tuple(normalise(r["term"]).split())
            self.index.setdefault(toks, []).append(r)
        self.maxlen = max((len(k) for k in self.index), default=1)
        docs, self.doc_ids = [], []
        for r in d["rules"]:
            doc = " ".join([r["title"], self.complaints[r["complaint_id"]]["name"]] + r["conditions"] + r["key_questions"] + r["keywords"])
            docs.append(normalise(doc).split()); self.doc_ids.append(r["rule_id"])
        self.bm25 = BM25Okapi(docs)
        rf = d["red_flags"]
        self.rf_global = [(normalise(x["phrase"]), x["phrase"]) for x in rf["global"]]
        self.rf_by = {k: [(normalise(x["phrase"]), x["phrase"]) for x in v] for k, v in rf["by_complaint"].items()}

    # ---------- lexicon ----------
    def _match(self, toks):
        spans, used = [], [False] * len(toks)
        for n in range(min(self.maxlen, len(toks)), 0, -1):
            for i in range(len(toks) - n + 1):
                if any(used[i:i + n]):
                    continue
                key = tuple(toks[i:i + n])
                if key in self.index:
                    for r in self.index[key]:
                        spans.append({"start": i, "end": i + n, "span": " ".join(key), "row": r, "type": "exact"})
                    for j in range(i, i + n):
                        used[j] = True
        for n in range(1, min(self.maxlen, 4) + 1):
            for i in range(len(toks) - n + 1):
                if any(used[i:i + n]):
                    continue
                win = " ".join(toks[i:i + n])
                if len(win) < 7:
                    continue
                for key, rs in self.index.items():
                    if len(key) != n:
                        continue
                    term = " ".join(key)
                    if len(term) >= 7 and fuzzy_tokens(win, term):
                        for r in rs:
                            spans.append({"start": i, "end": i + n, "span": win, "row": r, "type": "fuzzy"})
                        for j in range(i, i + n):
                            used[j] = True
                        break
        return spans

    def _context(self, toks, sp, raw):
        w, tags = 1.0, []
        before = toks[max(0, sp["start"] - 3):sp["start"]]
        if sp["row"]["negation_sensitive"] and any(t in NEG_CUES for t in before):
            w *= 0.25; tags.append("negated")
        window = " ".join(toks[max(0, sp["start"] - 6):sp["end"] + 4])
        if any(h in window for h in HISTORY):
            w *= 0.3; tags.append("historical")
        if any(m in window for m in MEDIA):
            w *= 0.1; tags.append("media")
        if THIRD.search(raw.lower()):
            w *= 0.85; tags.append("distant_third_party")
        return w, tags

    # ---------- case entry ----------
    def _case_entry(self, norm, spans):
        def has(concept):
            return any(s["row"]["concept_id"] == concept and "negated" not in s["tags"] and s["w"] >= 0.5 for s in spans)
        unresp = has("NOT_RESPONDING") or bool(re.search(r"\b(not|no|will not) (responding|answering|waking up|conscious)\b", norm))
        awake = bool(re.search(r"\b(is|are) (awake|conscious|alert|talking|answering|responding)\b|\btalking to me\b|\bawake and\b|\bcan talk\b|\bspeaking\b", norm))
        notbr = has("NOT_BREATHING") or bool(re.search(r"\b(not|no) breath", norm)) or "gasping" in norm
        brnorm = bool(re.search(r"\bbreathing (normally|fine|ok|okay|properly)\b|\bis breathing\b", norm)) and not notbr
        unsure = bool(BREATH_UNSURE.search(norm))
        child = bool(CHILD.search(norm))
        for m in YEARS.finditer(norm):
            age = int(m.group(1) or m.group(2))
            if age < 12:
                child = True
        return {"unresponsive": unresp and not awake, "awake": awake, "not_breathing_normally": notbr, "breathing_normal": brnorm,
                "breathing_unsure": unsure, "child": child, "water": bool(WATER.search(norm)), "conflict": bool(unresp and awake)}

    def _red_flags(self, norm, toks, comps, spans):
        hits = []
        def find(phrase):
            pt = phrase.split()
            for i in range(len(toks) - len(pt) + 1):
                if toks[i:i + len(pt)] == pt:
                    return i
            return -1
        phrases = list(self.rf_global)
        for c in comps:
            phrases += self.rf_by.get(c, [])
        seen = set()
        for pn, praw in phrases:
            if pn in seen:
                continue
            seen.add(pn)
            if " and " in praw:
                a, b = praw.split(" and ", 1)
                if any(s in norm for s in SYN.get(a.strip(), [a.strip()])) and any(s in norm for s in SYN.get(b.strip(), [b.strip()])):
                    hits.append(praw)
                continue
            i = find(pn)
            if i < 0 and len(pn) >= 8:  # ASR-noisy wording: fuzzy window of the same length
                n_ = len(pn.split())
                for j in range(len(toks) - n_ + 1):
                    if fuzzy_tokens(" ".join(toks[j:j + n_]), pn):
                        i = j; break
            if i >= 0:
                before = toks[max(0, i - 3):i]
                if not pn.startswith(("not ", "no ")) and any(t in NEG_CUES for t in before):
                    continue
                hits.append(praw)
        return hits

    def map(self, text):
        norm = normalise(text)
        toks = norm.split()
        spans = self._match(toks)
        for s in spans:
            s["w"], s["tags"] = self._context(toks, s, text)
        # candidate scores
        score, out_scope = {}, []
        for s in spans:
            for c in s["row"]["candidate_complaints"]:
                if c["complaint_id"] == "OUT_OF_SCOPE":
                    if s["w"] >= 0.5:
                        out_scope.append(s["row"]["concept_id"])
                    continue
                score[c["complaint_id"]] = score.get(c["complaint_id"], 0.0) + c["prior"] * s["w"]
        ce = self._case_entry(norm, spans)
        forced = {}
        if ce["unresponsive"] and (ce["not_breathing_normally"] or ce["breathing_unsure"]):
            rid = "ARR-E-03" if (ce["breathing_unsure"] and not ce["not_breathing_normally"]) else \
                  "ARR-E-04" if ce["water"] else "ARR-E-02" if ce["child"] else "ARR-E-01"
            forced = {"ARR": [rid]}; score["ARR"] = max(score.get("ARR", 0), 1.5); state = "arrest_suspected"
        elif ce["unresponsive"] and ce["breathing_normal"]:
            forced = {"UNC": ["UNC-D-01"]}; score["UNC"] = max(score.get("UNC", 0), 1.2); state = "unresponsive_breathing"
        elif ce["unresponsive"]:
            # breathing not stated: rank arrest first (under-triage costs more) and ask the breathing question
            score["ARR"] = max(score.get("ARR", 0), max(score.values(), default=0) + 0.05); score["UNC"] = max(score.get("UNC", 0), 0.5)
            forced = {"ARR": ["ARR-E-01", "ARR-E-03"], "UNC": ["UNC-D-01", "UNC-E-01"]}; state = "unresponsive_breathing_unknown"
        else:
            state = "responsive_or_unknown"
        total = sum(score.values())
        ranked = sorted(score.items(), key=lambda kv: -kv[1])
        fallback = False
        if not ranked:
            fallback = True
            sc = self.bm25.get_scores(toks) if toks else []
            order = sorted(range(len(sc)), key=lambda i: -sc[i])[:3] if len(sc) else []
            for i in order:
                if sc[i] > 0:
                    cid = self.rules[self.doc_ids[i]]["complaint_id"]
                    score[cid] = score.get(cid, 0) + float(sc[i]) / 20.0
            ranked = sorted(score.items(), key=lambda kv: -kv[1])
            total = sum(score.values())
        cands = []
        for cid, sc_ in ranked[:3]:
            if cid in forced:
                rids = forced[cid]
            else:
                bs = self.bm25.get_scores(toks) if toks else [0] * len(self.doc_ids)
                pool = []
                for i in range(len(self.doc_ids)):
                    r_ = self.rules[self.doc_ids[i]]
                    if r_["complaint_id"] != cid:
                        continue
                    s_ = bs[i]
                    collapse = re.search(r"collapsed|not responding|not breathing", " ".join(r_["conditions"]).lower())
                    if collapse and (ce["awake"] or ce["breathing_normal"]):
                        s_ *= 0.5   # caller says he is awake or breathing: collapse rules rank lower
                    pool.append((s_, self.doc_ids[i]))
                rids = [r for _, r in sorted(pool, key=lambda x: -x[0])[:3]]
            cands.append({"complaint": cid, "score": round(sc_ / total, 3) if total else 0.0, "strength": round(sc_, 3), "rule_ids": rids})
        top_ids = [c["complaint"] for c in cands]
        flags = self._red_flags(norm, toks, top_ids, spans)
        if ce["unresponsive"] and not flags:
            flags.append("unresponsive (case entry)")   # an unresponsive person always hands off
        # next question
        if ce["unresponsive"] and not (ce["not_breathing_normally"] or ce["breathing_normal"] or ce["breathing_unsure"]):
            nq = "Is the person breathing normally?"
        elif any(s["row"]["needs_disambiguation"] for s in spans) and not ce["awake"] and not ce["unresponsive"]:
            nq = "Is the person awake and answering you?"
        elif cands and cands[0]["rule_ids"]:
            known = []
            if ce["awake"] or ce["unresponsive"]:
                known.append(re.compile(r"awake|answering"))
            if ce["breathing_normal"] or ce["not_breathing_normally"]:
                known.append(re.compile(r"breathing"))
            nq = None
            for rid in cands[0]["rule_ids"]:
                for q in self.rules[rid]["key_questions"]:
                    if not any(k.search(q.lower()) for k in known):
                        nq = q; break
                if nq:
                    break
            nq = nq or self.rules[cands[0]["rule_ids"][0]]["key_questions"][0]
        else:
            nq = "What is the main problem, and is the person awake and breathing normally?"
        # hand-off
        handoff = None
        if flags:
            handoff = {"reason": "RED_FLAG", "detail": flags}
        elif out_scope:
            handoff = {"reason": "LOW_CONFIDENCE", "detail": "outside the v1.0 complaints: " + ", ".join(sorted(set(out_scope)))}
        elif not cands or (cands[0]["strength"] < 0.3 and not forced):
            handoff = {"reason": "LOW_CONFIDENCE", "detail": "weak or no keyword evidence"}
        sel = [r for c in cands for r in c["rule_ids"]]
        validated = bool(sel) and all(self.rules[r]["reviewed_by"] for r in sel)
        matched = [{"span": s["span"], "concept": s["row"]["concept_id"], "type": s["type"], "weight": round(s["w"], 2), "context": s["tags"]}
                   for s in spans if s["row"]["candidate_complaints"][0]["complaint_id"] != "OUT_OF_SCOPE"]
        seen, uniq = set(), []
        for m in matched:
            k = (m["span"], m["concept"])
            if k not in seen:
                seen.add(k); uniq.append(m)
        return {"matched": uniq, "candidates": cands, "case_entry": {**ce, "state": state}, "next_question": nq, "red_flags": flags,
                "suggestion": None, "handoff": handoff, "fallback": fallback, "validated": validated}

if __name__ == "__main__":
    m = Mapper(allow_unchecked=True)
    print(json.dumps(m.map(" ".join(sys.argv[1:]) or "my dad had a heart attack, he's on the floor and not answering"), indent=1))
