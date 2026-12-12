import os
import time
from contextlib import asynccontextmanager

import requests
from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .models import Prediction, Student
from .schemas import Features, PredictionOut, StudentCreate, StudentOut

ML_URL = os.getenv("ML_URL", "http://ml-service:8001")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # wait for the database, then create tables
    for _ in range(30):
        try:
            Base.metadata.create_all(bind=engine)
            break
        except OperationalError:
            time.sleep(2)
    else:
        raise RuntimeError("Database not reachable")
    yield


app = FastAPI(title="Student Risk Predictor API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def call_ml(features: dict) -> dict:
    """Send features to the ML service and return its prediction."""
    try:
        r = requests.post(f"{ML_URL}/predict", json=features, timeout=10)
        r.raise_for_status()
        return r.json()
    except requests.RequestException as exc:
        raise HTTPException(status_code=502, detail=f"ML service unavailable: {exc}")


def get_student_or_404(db: Session, sid: int) -> Student:
    student = db.get(Student, sid)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    return student


@app.get("/health")
def health():
    return {"status": "ok"}


# ---------- Students (CRUD) ----------
@app.post("/students", response_model=StudentOut, status_code=201)
def create_student(body: StudentCreate, db: Session = Depends(get_db)):
    student = Student(name=body.name, student_no=body.student_no,
                      features=body.features.model_dump())
    db.add(student)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="student_no already exists")
    db.refresh(student)
    return student


@app.get("/students", response_model=list[StudentOut])
def list_students(db: Session = Depends(get_db)):
    return db.scalars(select(Student).order_by(Student.id)).all()


@app.get("/students/{sid}", response_model=StudentOut)
def read_student(sid: int, db: Session = Depends(get_db)):
    return get_student_or_404(db, sid)


@app.put("/students/{sid}", response_model=StudentOut)
def update_student(sid: int, body: StudentCreate, db: Session = Depends(get_db)):
    student = get_student_or_404(db, sid)
    student.name = body.name
    student.student_no = body.student_no
    student.features = body.features.model_dump()
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="student_no already exists")
    db.refresh(student)
    return student


@app.delete("/students/{sid}", status_code=204)
def delete_student(sid: int, db: Session = Depends(get_db)):
    db.delete(get_student_or_404(db, sid))
    db.commit()
    return Response(status_code=204)


# ---------- Predictions ----------
@app.post("/students/{sid}/predict", response_model=PredictionOut)
def predict_student(sid: int, db: Session = Depends(get_db)):
    student = get_student_or_404(db, sid)
    result = call_ml(student.features)
    pred = Prediction(student_id=student.id, passed=result["passed"],
                      probability=result["probability_pass"], risk=result["risk"])
    db.add(pred)
    db.commit()
    db.refresh(pred)
    return pred


@app.post("/predict")
def quick_predict(features: Features):
    """What-if prediction: not saved in the database."""
    return call_ml(features.model_dump())


@app.get("/predictions", response_model=list[PredictionOut])
def list_predictions(db: Session = Depends(get_db)):
    return db.scalars(select(Prediction).order_by(Prediction.id.desc())).all()


@app.get("/stats")
def stats(db: Session = Depends(get_db)):
    students = db.scalars(select(Student)).all()
    counts = {"High": 0, "Medium": 0, "Low": 0, "Not predicted": 0}
    for s in students:
        counts[s.last_risk or "Not predicted"] += 1
    total_predictions = len(db.scalars(select(Prediction.id)).all())
    return {"total_students": len(students), "total_predictions": total_predictions,
            "risk_counts": counts}


@app.get("/ml/metrics")
def ml_metrics():
    try:
        r = requests.get(f"{ML_URL}/metrics", timeout=10)
        r.raise_for_status()
        return r.json()
    except requests.RequestException as exc:
        raise HTTPException(status_code=502, detail=f"ML service unavailable: {exc}")
