import os

os.environ["DATABASE_URL"] = "sqlite:///./test_api.db"

import pytest
import requests
from fastapi.testclient import TestClient

from app import main
from app.database import Base, engine

# the real implementation, captured before the fixture replaces it with a fake
REAL_CALL_ML = main.call_ml

FEATURES = {"age": 17, "Medu": 2, "Fedu": 2, "traveltime": 1, "studytime": 2, "failures": 0,
            "famrel": 4, "freetime": 3, "goout": 3, "Dalc": 1, "Walc": 1, "health": 3,
            "absences": 4, "G1": 10, "G2": 11, "schoolsup": 0, "famsup": 1, "paid": 0,
            "higher": 1, "internet": 1}
STUDENT = {"name": "Ali", "student_no": "2024001", "features": FEATURES}


@pytest.fixture()
def client(monkeypatch):
    Base.metadata.drop_all(engine)
    monkeypatch.setattr(main, "call_ml",
                        lambda f: {"passed": True, "probability_pass": 0.9, "risk": "Low"})
    with TestClient(main.app) as c:
        yield c


def test_create_and_list(client):
    r = client.post("/students", json=STUDENT)
    assert r.status_code == 201
    assert len(client.get("/students").json()) == 1


def test_validation_error(client):
    bad = {**STUDENT, "features": {**FEATURES, "age": 5}}
    assert client.post("/students", json=bad).status_code == 422


def test_duplicate_student_no(client):
    client.post("/students", json=STUDENT)
    assert client.post("/students", json=STUDENT).status_code == 409


def test_predict_is_saved_in_history(client):
    sid = client.post("/students", json=STUDENT).json()["id"]
    r = client.post(f"/students/{sid}/predict")
    assert r.status_code == 200 and r.json()["risk"] == "Low"
    assert len(client.get("/predictions").json()) == 1
    assert client.get("/stats").json()["risk_counts"]["Low"] == 1


def test_update_and_delete(client):
    sid = client.post("/students", json=STUDENT).json()["id"]
    r = client.put(f"/students/{sid}", json={**STUDENT, "name": "Omar"})
    assert r.json()["name"] == "Omar"
    assert client.delete(f"/students/{sid}").status_code == 204
    assert client.get(f"/students/{sid}").status_code == 404


# ---------- my own extra tests (Member 2) ----------
def test_search_filters_by_name_and_number(client):
    client.post("/students", json=STUDENT)
    client.post("/students", json={**STUDENT, "name": "Sara", "student_no": "2024002"})

    by_name = client.get("/students", params={"search": "sar"}).json()
    assert len(by_name) == 1 and by_name[0]["name"] == "Sara"

    by_number = client.get("/students", params={"search": "2024001"}).json()
    assert len(by_number) == 1 and by_number[0]["student_no"] == "2024001"

    nothing = client.get("/students", params={"search": "zzz"}).json()
    assert nothing == []


def test_pagination_and_total_header(client):
    for i in range(5):
        client.post("/students", json={**STUDENT, "name": f"Student {i}",
                                       "student_no": f"20250{i:02d}"})

    page1 = client.get("/students", params={"skip": 0, "limit": 2})
    page2 = client.get("/students", params={"skip": 2, "limit": 2})
    assert len(page1.json()) == 2 and len(page2.json()) == 2
    assert page1.json()[0]["id"] != page2.json()[0]["id"]
    assert page1.headers["X-Total-Count"] == "5"


def test_pagination_rejects_bad_limit(client):
    assert client.get("/students", params={"limit": 0}).status_code == 422
    assert client.get("/students", params={"skip": -1}).status_code == 422


def test_predict_unknown_student_returns_404(client):
    assert client.post("/students/9999/predict").status_code == 404


def test_ml_service_down_returns_502(client, monkeypatch):
    sid = client.post("/students", json=STUDENT).json()["id"]

    def boom(*args, **kwargs):
        raise requests.RequestException("connection refused")

    # put the real call_ml back (the fixture swapped it out), then break requests
    monkeypatch.setattr(main, "call_ml", REAL_CALL_ML)
    monkeypatch.setattr(requests, "post", boom)
    r = client.post(f"/students/{sid}/predict")
    assert r.status_code == 502
    assert "ML service unavailable" in r.json()["detail"]


def test_student_without_prediction_counts_as_not_predicted(client):
    client.post("/students", json=STUDENT)
    assert client.get("/stats").json()["risk_counts"]["Not predicted"] == 1


def test_student_history_is_newest_first_and_scoped(client):
    sid = client.post("/students", json=STUDENT).json()["id"]
    other = client.post("/students", json={**STUDENT, "name": "Sara",
                                           "student_no": "2024009"}).json()["id"]
    for _ in range(3):
        client.post(f"/students/{sid}/predict")
    client.post(f"/students/{other}/predict")

    rows = client.get(f"/students/{sid}/predictions").json()
    assert len(rows) == 3, "history must only contain this student's predictions"
    assert all(r["student_id"] == sid for r in rows)
    assert [r["id"] for r in rows] == sorted([r["id"] for r in rows], reverse=True)

    assert len(client.get(f"/students/{sid}/predictions", params={"limit": 2}).json()) == 2
    assert client.get("/students/9999/predictions").status_code == 404
