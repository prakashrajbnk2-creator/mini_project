"""Text normalization and TF-IDF word + character n-gram features for B1."""
from __future__ import annotations

import re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion

CONTRACTIONS = [
    ("can't", "cannot"),
    ("won't", "will not"),
    ("isn't", "is not"),
    ("wasn't", "was not"),
    ("doesn't", "does not"),
    ("didn't", "did not"),
    ("don't", "do not"),
    ("aren't", "are not"),
    ("couldn't", "could not"),
    ("hasn't", "has not"),
    ("he's", "he is"),
    ("she's", "she is"),
    ("it's", "it is"),
    ("i'm", "i am"),
]


def normalize_transcript(text: str) -> str:
    """Normalize caller text while preserving negations and ASR word shapes."""
    t = text.lower().replace("\u2019", "'").replace("\u2018", "'")
    # Strip speaker labels if full transcript was passed
    t = re.sub(r"\b(caller|dispatcher)\s*:\s*", " ", t)
    for src, dst in CONTRACTIONS:
        t = t.replace(src, dst)
    t = re.sub(r"\[[a-z]+\]", " ", t)  # strip [static], [horn] tags if present
    t = re.sub(r"[^a-z0-9\s]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def build_tfidf_features(
    word_max_features: int = 4000,
    char_max_features: int = 6000,
) -> FeatureUnion:
    """Combine word n-grams (1,2) with character n-grams (3,5) for ASR robustness."""
    word_vec = TfidfVectorizer(
        preprocessor=normalize_transcript,
        analyzer="word",
        ngram_range=(1, 2),
        sublinear_tf=True,
        min_df=2,
        max_features=word_max_features,
    )
    char_vec = TfidfVectorizer(
        preprocessor=normalize_transcript,
        analyzer="char_wb",
        ngram_range=(3, 5),
        sublinear_tf=True,
        min_df=3,
        max_features=char_max_features,
    )
    return FeatureUnion([("word", word_vec), ("char", char_vec)])
