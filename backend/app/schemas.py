from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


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


class StudentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    student_no: str = Field(min_length=1, max_length=30)
    features: Features


class StudentOut(BaseModel):
    model_config = {"from_attributes": True}

    id: int
    name: str
    student_no: str
    features: Features
    last_risk: Optional[str] = None
    created_at: datetime


class PredictionOut(BaseModel):
    model_config = {"from_attributes": True}

    id: int
    student_id: int
    student_name: str
    passed: bool
    probability: float
    risk: str
    created_at: datetime
