# ML service (Member 3)

Predicts whether a student will **pass** the math course (final grade G3 ≥ 10) from 20 features, and serves the prediction over HTTP for the backend.

## Files

| File | What it does |
|---|---|
| `data/student-mat.csv` | UCI Student Performance dataset (395 students, `;`-separated) |
| `notebooks/eda.ipynb` | Exploratory data analysis: class balance, correlations, plots |
| `train.py` | Trains and compares Logistic Regression, Random Forest and Gradient Boosting, saves the best one |
| `experiments.py` | Report experiments: without G2, without G1+G2, engineered features, class weights |
| `app.py` | FastAPI inference service: `GET /health`, `GET /metrics`, `POST /predict` |
| `model/model.joblib`, `model/metrics.json` | Trained model and its metrics (committed; Docker needs them) |
| `reports/` | Confusion matrix, ROC curves, feature importance, model comparison, experiment tables |
| `tests/test_app.py` | Tests for the inference service |

## Run locally

```bash
cd ml
python -m venv venv
source venv/bin/activate            # Windows: venv\Scripts\activate
pip install -r requirements-dev.txt

python train.py                     # writes model/ and reports/
python experiments.py               # writes reports/experiments.md
python -m pytest -v                 # 6 tests
uvicorn app:app --port 8001         # then open http://localhost:8001/docs
```

Use Python 3.11 and the exact versions in `requirements.txt`. A model saved with one scikit-learn version may not load with another.

## Results (test set, 79 students)

| Model | Accuracy | F1 (pass) | Fail recall | ROC-AUC |
|---|---:|---:|---:|---:|
| Logistic Regression | 0.873 | 0.900 | 0.923 | 0.951 |
| Random Forest | 0.873 | 0.900 | 0.923 | 0.946 |
| **Gradient Boosting (served)** | **0.899** | **0.922** | **0.923** | 0.926 |

Without G1 and G2 (an early-warning model usable at the start of the year), accuracy drops to about 0.66 and fail recall to 0.23–0.35. See `reports/experiments.md`.

## Risk levels

`P(pass) < 0.5` → High, `0.5–0.75` → Medium, `≥ 0.75` → Low.
