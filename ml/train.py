"""Train and compare models on the UCI Student Performance dataset (student-mat.csv).

Run from the ml/ folder:  python train.py
Target: pass (final grade G3 >= 10) = 1, fail = 0.

Outputs:
  model/model.joblib   the best model + the feature list (loaded by app.py)
  model/metrics.json   metrics of every model (shown on the dashboard)
  reports/*.png        confusion matrix, ROC curves, feature importance (if matplotlib is installed)
"""
import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, precision_score,
                             recall_score, roc_auc_score)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

HERE = Path(__file__).parent
DATA = HERE / "data" / "student-mat.csv"
OUT = HERE / "model"
REPORTS = HERE / "reports"
SEED = 42

# The 20 input features. The same names are used by the backend and the frontend.
NUMERIC = ["age", "Medu", "Fedu", "traveltime", "studytime", "failures", "famrel",
           "freetime", "goout", "Dalc", "Walc", "health", "absences", "G1", "G2"]
BINARY = ["schoolsup", "famsup", "paid", "higher", "internet"]  # yes/no -> 1/0
FEATURES = NUMERIC + BINARY


def load(path=DATA):
    """Read the CSV, encode yes/no columns as 1/0 and build the pass/fail target."""
    df = pd.read_csv(path, sep=";")
    for col in BINARY:
        df[col] = (df[col] == "yes").astype(int)
    y = (df["G3"] >= 10).astype(int)
    return df, y


def make_candidates():
    """The three models we compare. Scaling is inside the pipeline, so it is fitted
    on the training folds only (no data leakage)."""
    return {
        "Logistic Regression": Pipeline([("scale", StandardScaler()),
                                         ("clf", LogisticRegression(max_iter=1000))]),
        "Random Forest": RandomForestClassifier(n_estimators=200, random_state=SEED),
        "Gradient Boosting": GradientBoostingClassifier(random_state=SEED),
    }


def evaluate(model, X_train, y_train, X_test, y_test):
    """Cross-validate on the training set, then fit and score on the held-out test set."""
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
    cv_f1 = cross_val_score(model, X_train, y_train, cv=cv, scoring="f1")
    model.fit(X_train, y_train)
    pred = model.predict(X_test)
    proba = model.predict_proba(X_test)[:, 1]
    return {
        "accuracy": round(float(accuracy_score(y_test, pred)), 4),
        "precision": round(float(precision_score(y_test, pred)), 4),
        "recall": round(float(recall_score(y_test, pred)), 4),
        "f1": round(float(f1_score(y_test, pred)), 4),
        # recall of the FAIL class: how many failing students we actually catch
        "recall_fail": round(float(recall_score(y_test, pred, pos_label=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, proba)), 4),
        "cv_f1_mean": round(float(cv_f1.mean()), 4),
        "cv_f1_std": round(float(cv_f1.std()), 4),
        # rows = true [fail, pass], columns = predicted [fail, pass]
        "confusion_matrix": confusion_matrix(y_test, pred).tolist(),
    }


def save_plots(candidates, results, best_name, X_test, y_test):
    """Confusion matrix of the best model, ROC curves, and Random Forest feature importance."""
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        from sklearn.metrics import ConfusionMatrixDisplay, RocCurveDisplay
    except ImportError:
        print("matplotlib not installed: skipping plots (pip install -r requirements-dev.txt)")
        return
    REPORTS.mkdir(exist_ok=True)

    fig, ax = plt.subplots(figsize=(4.5, 4))
    ConfusionMatrixDisplay.from_estimator(candidates[best_name], X_test, y_test,
                                          display_labels=["Fail", "Pass"], cmap="Blues", ax=ax)
    ax.set_title(f"Confusion matrix: {best_name}")
    fig.tight_layout()
    fig.savefig(REPORTS / "confusion_matrix.png", dpi=150)
    plt.close(fig)

    fig, ax = plt.subplots(figsize=(5, 4.5))
    for name, model in candidates.items():
        RocCurveDisplay.from_estimator(model, X_test, y_test, name=name, ax=ax)
    ax.plot([0, 1], [0, 1], "k--", lw=1)
    ax.set_title("ROC curves (test set)")
    fig.tight_layout()
    fig.savefig(REPORTS / "roc_curves.png", dpi=150)
    plt.close(fig)

    rf = candidates["Random Forest"]
    imp = pd.Series(rf.feature_importances_, index=FEATURES).sort_values()
    fig, ax = plt.subplots(figsize=(6, 6))
    imp.plot.barh(ax=ax, color="#3b7dd8")
    ax.set_title("Random Forest feature importance")
    ax.set_xlabel("Mean decrease in impurity")
    fig.tight_layout()
    fig.savefig(REPORTS / "feature_importance.png", dpi=150)
    plt.close(fig)

    names = list(results)
    fig, ax = plt.subplots(figsize=(7, 4.5))
    width = 0.15
    for i, metric in enumerate(["accuracy", "precision", "recall", "f1", "recall_fail"]):
        ax.bar([j + i * width for j in range(len(names))],
               [results[n][metric] for n in names], width, label=metric)
    ax.set_xticks([j + 2 * width for j in range(len(names))], names)
    ax.set_ylim(0, 1.05)
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.1), ncol=5, fontsize=8)
    ax.set_title("Model comparison (test set)")
    fig.tight_layout()
    fig.savefig(REPORTS / "model_comparison.png", dpi=150)
    plt.close(fig)
    print("Plots saved to", REPORTS)


def main():
    df, y = load()
    X = df[FEATURES]
    print(f"Dataset: {len(df)} students, pass rate {y.mean():.1%}")

    # stratify=y keeps the same pass/fail ratio in the train and test sets
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=SEED, stratify=y)

    candidates = make_candidates()
    results = {}
    for name, model in candidates.items():
        results[name] = evaluate(model, X_train, y_train, X_test, y_test)
        print(f"{name:20s}", {k: v for k, v in results[name].items() if k != "confusion_matrix"})

    best_name = max(results, key=lambda n: results[n]["f1"])
    print("Best model (by test F1):", best_name)

    OUT.mkdir(exist_ok=True)
    joblib.dump({"model": candidates[best_name], "features": FEATURES}, OUT / "model.joblib")
    metrics = {
        "best_model": best_name,
        "selection": "highest F1 on the held-out test set",
        "dataset": "UCI Student Performance (student-mat.csv)",
        "n_samples": len(df),
        "pass_rate": round(float(y.mean()), 4),
        "train_size": len(y_train),
        "test_size": len(y_test),
        "features": FEATURES,
        "models": results,
    }
    (OUT / "metrics.json").write_text(json.dumps(metrics, indent=2))
    save_plots(candidates, results, best_name, X_test, y_test)


if __name__ == "__main__":
    main()
