"""B1 TF-IDF + SVM Classifier with group-aware CV tuning and Platt calibration."""
from __future__ import annotations

import pathlib
import time
from typing import Any

import joblib
import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import balanced_accuracy_score, f1_score
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

from common.schema import LEVELS, AiSuggestion, expected_costs
from .features import build_tfidf_features


class B1TfidfSvmSystem:
    """B1: Classical TF-IDF + LinearSVC (Platt-calibrated) triage classifier."""

    model_version = "b1-tfidf-svm-0.9"

    def __init__(self, pipeline: Pipeline | None = None, metadata: dict[str, Any] | None = None) -> None:
        self.pipeline = pipeline
        self.metadata = metadata or {}

    def fit(
        self,
        texts: list[str],
        labels: list[str],
        groups: list[str],
        *,
        c_grid: tuple[float, ...] = (0.1, 0.25, 0.5, 1.0, 2.0, 4.0),
        n_splits: int = 3,
    ) -> dict[str, Any]:
        """Tune C with StratifiedGroupKFold (scenario-grouped) and calibrate probabilities."""
        y = np.array(labels)
        g = np.array(groups)
        cv = StratifiedGroupKFold(n_splits=n_splits)

        cv_results: list[dict[str, float]] = []
        best_c = c_grid[0]
        best_score = -1.0

        for c_val in c_grid:
            fold_bal_acc: list[float] = []
            fold_acc: list[float] = []
            fold_f1: list[float] = []

            for tr_idx, va_idx in cv.split(texts, y, g):
                x_tr = [texts[i] for i in tr_idx]
                y_tr = y[tr_idx]
                x_va = [texts[i] for i in va_idx]
                y_va = y[va_idx]

                pipe = Pipeline([
                    ("tfidf", build_tfidf_features()),
                    ("svm", LinearSVC(C=c_val, class_weight="balanced", random_state=42, max_iter=5000)),
                ])
                pipe.fit(x_tr, y_tr)
                preds = pipe.predict(x_va)
                fold_bal_acc.append(float(balanced_accuracy_score(y_va, preds)))
                fold_acc.append(float(np.mean(preds == y_va)))
                fold_f1.append(float(f1_score(y_va, preds, average="macro", zero_division=0)))

            mean_bal = float(np.mean(fold_bal_acc))
            mean_acc = float(np.mean(fold_acc))
            mean_f1 = float(np.mean(fold_f1))
            cv_results.append({
                "C": float(c_val),
                "cv_balanced_accuracy": round(mean_bal, 4),
                "cv_accuracy": round(mean_acc, 4),
                "cv_macro_f1": round(mean_f1, 4),
            })
            # Prefer higher balanced accuracy, break ties with macro-F1
            score = mean_bal + 0.25 * mean_f1
            if score > best_score:
                best_score = score
                best_c = c_val

        # Fit interpretable uncalibrated LinearSVC on full training set for feature inspection
        feat_pipe = Pipeline([
            ("tfidf", build_tfidf_features()),
            ("svm", LinearSVC(C=best_c, class_weight="balanced", random_state=42, max_iter=5000)),
        ])
        feat_pipe.fit(texts, y)
        top_features = self._extract_top_features(feat_pipe, top_k=10)

        # Fit Platt-calibrated classifier with group-safe splits
        folds = list(cv.split(texts, y, g))
        calibrated = CalibratedClassifierCV(
            estimator=LinearSVC(C=best_c, class_weight="balanced", random_state=42, max_iter=5000),
            method="sigmoid",
            cv=folds,
        )
        self.pipeline = Pipeline([
            ("tfidf", build_tfidf_features()),
            ("clf", calibrated),
        ])
        self.pipeline.fit(texts, y)

        train_preds = self.pipeline.predict(texts)
        train_acc = float(np.mean(train_preds == y))

        self.metadata = {
            "model_version": self.model_version,
            "best_C": float(best_c),
            "cv_results": cv_results,
            "train_samples": len(texts),
            "train_scenarios": len(set(groups)),
            "train_accuracy": round(train_acc, 4),
            "classes": list(self.pipeline.named_steps["clf"].classes_),
            "top_features_per_level": top_features,
        }
        return self.metadata

    @staticmethod
    def _extract_top_features(feat_pipe: Pipeline, top_k: int = 10) -> dict[str, list[dict[str, Any]]]:
        """Extract top positive word/char TF-IDF features per urgency level."""
        union = feat_pipe.named_steps["tfidf"]
        svm: LinearSVC = feat_pipe.named_steps["svm"]
        word_vec = union.named_transformers["word"]
        word_names = list(word_vec.get_feature_names_out())
        n_word = len(word_names)
        char_vec = union.named_transformers["char"]
        char_names = [f"char:{t}" for t in char_vec.get_feature_names_out()]
        all_names = word_names + char_names

        out: dict[str, list[dict[str, Any]]] = {}
        for class_idx, lv in enumerate(svm.classes_):
            weights = svm.coef_[class_idx]
            # Prefer readable word n-grams first, fallback to all
            word_order = np.argsort(weights[:n_word])[::-1][:top_k]
            out[str(lv)] = [
                {"term": all_names[int(i)], "weight": round(float(weights[int(i)]), 4)}
                for i in word_order
            ]
        return out

    def predict(
        self,
        transcript_text: str,
        *,
        channel: str = "clean",
        noise_level: int = 0,
        wer: float | None = None,
    ) -> AiSuggestion:
        if self.pipeline is None:
            raise RuntimeError("B1TfidfSvmSystem is not fitted or loaded.")

        t0 = time.perf_counter()
        probs_arr = self.pipeline.predict_proba([transcript_text])[0]
        classes = list(self.pipeline.named_steps["clf"].classes_)
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        probs = {lv: 0.0 for lv in LEVELS}
        for cls_name, p in zip(classes, probs_arr):
            probs[str(cls_name)] = round(float(p), 4)

        best_level = max(LEVELS, key=lambda lv: probs[lv])
        conf = probs[best_level]
        costs = expected_costs(probs)

        return AiSuggestion(
            system="B1",
            model_version=self.model_version,
            latency_ms=latency_ms,
            level=best_level,
            rule_id=None,
            confidence=conf,
            probs=probs,
            channel="noisy" if channel == "noisy" else "clean",
            noise_level=noise_level,
            wer=wer,
            handoff=False,
            reason_codes=[],
            red_flag_phrases=[],
            citation=None,
            costs=costs,
            abstain_threshold=1.5,
            note="Classical TF-IDF (word + char_wb) + LinearSVC baseline; level only, no rulebook citations.",
            reasoning=[
                f"TF-IDF + SVM predicted level {best_level} with calibrated probability {conf:.2f}."
            ],
        )

    def save(self, path: pathlib.Path) -> None:
        if self.pipeline is None:
            raise RuntimeError("Cannot save an unfitted B1TfidfSvmSystem.")
        path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump({"pipeline": self.pipeline, "metadata": self.metadata}, path)

    @classmethod
    def load(cls, path: pathlib.Path) -> B1TfidfSvmSystem:
        payload = joblib.load(path)
        return cls(pipeline=payload["pipeline"], metadata=payload.get("metadata", {}))
