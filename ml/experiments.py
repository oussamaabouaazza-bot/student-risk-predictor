"""Extra experiments for the report (not used by the web app).

Run from the ml/ folder:  python experiments.py
Writes reports/experiments.json and reports/experiments.md

1. Feature sets: what happens without G2, and without G1 and G2?
   G1/G2 are the grades of period 1 and 2. They are very close to the final grade G3,
   so a model that uses them is "easy". Without them we get a real early-warning model
   that could be used at the start of the year.
2. Feature engineering: average grade, grade trend (G2 - G1), total alcohol (Dalc + Walc).
3. Class weights: class_weight="balanced" makes the model pay more attention to the
   smaller "fail" class, which usually raises fail recall.
"""
import json

import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from train import FEATURES, REPORTS, SEED, evaluate, load, make_candidates


def add_engineered(df):
    df = df.copy()
    df["G_avg"] = (df["G1"] + df["G2"]) / 2
    df["G_trend"] = df["G2"] - df["G1"]
    df["alc_total"] = df["Dalc"] + df["Walc"]
    return df


def run(feature_list, df, y, models):
    X = df[feature_list]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=SEED, stratify=y)
    return {name: evaluate(clone(m), X_train, y_train, X_test, y_test) for name, m in models.items()}


def main():
    df, y = load()
    df = add_engineered(df)
    no_g2 = [f for f in FEATURES if f != "G2"]
    no_grades = [f for f in FEATURES if f not in ("G1", "G2")]
    engineered = FEATURES + ["G_avg", "G_trend", "alc_total"]

    base = make_candidates()
    balanced = {
        "Logistic Regression (balanced)": Pipeline([
            ("scale", StandardScaler()),
            ("clf", LogisticRegression(max_iter=1000, class_weight="balanced"))]),
        "Random Forest (balanced)": RandomForestClassifier(
            n_estimators=200, random_state=SEED, class_weight="balanced"),
    }

    experiments = {
        "A. All 20 features (served model)": run(FEATURES, df, y, base),
        "B. Without G2 (19 features)": run(no_g2, df, y, base),
        "C. Without G1 and G2 (18 features, early warning)": run(no_grades, df, y, base),
        "D. 20 features + engineered (G_avg, G_trend, alc_total)": run(engineered, df, y, base),
        "E. Without G1 and G2, class_weight=balanced": run(no_grades, df, y, balanced),
    }

    REPORTS.mkdir(exist_ok=True)
    (REPORTS / "experiments.json").write_text(json.dumps(experiments, indent=2))

    lines = ["# Experiment results (held-out test set, 79 students)", "",
             "Fail recall = share of the failing students that the model catches.", ""]
    for exp, res in experiments.items():
        lines += [f"## {exp}", "",
                  "| Model | Accuracy | F1 (pass) | Fail recall | ROC-AUC | CV F1 (mean ± std) |",
                  "|---|---:|---:|---:|---:|---:|"]
        for name, r in res.items():
            lines.append(f"| {name} | {r['accuracy']:.3f} | {r['f1']:.3f} | {r['recall_fail']:.3f} | "
                         f"{r['roc_auc']:.3f} | {r['cv_f1_mean']:.3f} ± {r['cv_f1_std']:.3f} |")
        lines.append("")
    (REPORTS / "experiments.md").write_text("\n".join(lines))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
