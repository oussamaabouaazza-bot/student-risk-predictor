"""ML inference service (FastAPI). Loads the trained model and serves predictions."""
import json
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field

MODEL_DIR = Path(__file__).parent / "model"
bundle = joblib.load(MODEL_DIR / "model.joblib")
model, FEATURES = bundle["model"], bundle["features"]

app = FastAPI(title="Student Risk ML Service")


class Features(BaseModel):
    age: int = Field(ge=15, le=22)
    Medu: int = Field(ge=0, le=4)
    Fedu: int = Field(ge=0, le=4)
    traveltime: int = Field(ge=1, le=4)
    studytime: int = Field(ge=1, le=4)
    failures: int = Field(ge=0, le=3)
    famrel: int = Field(ge=1, le=5)
    freetime: int = Field(ge=1, le=5)
    goout: int = Field(ge=1, le=5)
    Dalc: int = Field(ge=1, le=5)
    Walc: int = Field(ge=1, le=5)
    health: int = Field(ge=1, le=5)
    absences: int = Field(ge=0, le=100)
    G1: int = Field(ge=0, le=20)
    G2: int = Field(ge=0, le=20)
    schoolsup: int = Field(ge=0, le=1)
    famsup: int = Field(ge=0, le=1)
    paid: int = Field(ge=0, le=1)
    higher: int = Field(ge=0, le=1)
    internet: int = Field(ge=0, le=1)


def risk_level(p_pass: float) -> str:
    if p_pass < 0.5:
        return "High"
    if p_pass < 0.75:
        return "Medium"
    return "Low"


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/metrics")
def metrics():
    return json.loads((MODEL_DIR / "metrics.json").read_text())


@app.post("/predict")
def predict(f: Features):
    X = pd.DataFrame([f.model_dump()])[FEATURES]
    p = float(model.predict_proba(X)[0][1])  # probability of passing
    return {"passed": p >= 0.5, "probability_pass": round(p, 4), "risk": risk_level(p)}
