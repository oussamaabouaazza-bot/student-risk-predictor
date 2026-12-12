"""Tests for the ML inference service. Run from ml/:  python -m pytest -v"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

from app import app, risk_level

client = TestClient(app)

STRONG = {"age": 16, "Medu": 4, "Fedu": 4, "traveltime": 1, "studytime": 3, "failures": 0,
          "famrel": 5, "freetime": 3, "goout": 2, "Dalc": 1, "Walc": 1, "health": 4,
          "absences": 2, "G1": 15, "G2": 16, "schoolsup": 0, "famsup": 1, "paid": 0,
          "higher": 1, "internet": 1}
WEAK = {**STRONG, "failures": 2, "absences": 20, "G1": 6, "G2": 5, "studytime": 1}


def test_health():
    assert client.get("/health").json() == {"status": "ok"}


def test_strong_student_passes():
    r = client.post("/predict", json=STRONG).json()
    assert r["passed"] is True and r["risk"] == "Low"


def test_weak_student_is_high_risk():
    r = client.post("/predict", json=WEAK).json()
    assert r["passed"] is False and r["risk"] == "High"


def test_invalid_input_rejected():
    assert client.post("/predict", json={**STRONG, "G1": 25}).status_code == 422


def test_metrics_has_three_models():
    m = client.get("/metrics").json()
    assert len(m["models"]) == 3 and m["best_model"] in m["models"]


def test_risk_thresholds():
    assert risk_level(0.3) == "High"
    assert risk_level(0.6) == "Medium"
    assert risk_level(0.9) == "Low"
