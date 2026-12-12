# Student Risk Predictor

A web application that predicts whether a student is at risk of failing a course, so teachers and advisors can help early.
Built for *Professional Training (Intermediate Level)* — Yunnan University, Software School.

**Target users:** teachers and academic advisors.
**ML task:** binary classification — pass (final grade ≥ 10) vs. fail, trained on the UCI *Student Performance* dataset (math course, 395 students).

## Architecture

```
Browser → Frontend (Nginx + HTML/JS/Bootstrap/Chart.js, :8080)
              │  /api/*
              ▼
          Backend (FastAPI, :8000) ──► PostgreSQL (db)
              │
              ▼
          ML service (FastAPI + scikit-learn, :8001)
```

| Service | Technology | Port |
|---|---|---|
| frontend | Nginx, HTML5, JavaScript, Bootstrap 5, Chart.js | 8080 |
| backend | Python, FastAPI, SQLAlchemy | 8000 |
| db | PostgreSQL 16 | internal |
| ml-service | Python, FastAPI, scikit-learn | internal |

## Requirements

- Docker Desktop (with Docker Compose v2)
- Git

## Installation and run

```bash
git clone <REPO_URL>
cd student-risk-predictor
docker compose up --build
```

Then open:

- Application: http://localhost:8080
- API documentation (Swagger): http://localhost:8000/docs

Stop with `Ctrl+C`, then `docker compose down` (add `-v` to also delete the database volume).

## Configuration

Defaults work without any setup. To change the database credentials, copy `.env.example` to `.env` and edit it.

## Retraining the model (optional)

```bash
cd ml
pip install -r requirements.txt
# put student-mat.csv in ml/data/ (UCI Student Performance dataset)
python train.py          # writes ml/model/model.joblib and metrics.json
```

Rebuild afterwards: `docker compose up --build`.

## Running the tests

```bash
cd backend
pip install -r requirements.txt
python -m pytest -v
```

## API summary

| Method | Endpoint | Description |
|---|---|---|
| GET/POST | `/students` | List / create students |
| GET/PUT/DELETE | `/students/{id}` | Read / update / delete a student |
| POST | `/students/{id}/predict` | Predict for a student and save to history |
| POST | `/predict` | What-if prediction (not saved) |
| GET | `/predictions` | Prediction history |
| GET | `/stats` | Dashboard statistics |
| GET | `/ml/metrics` | Model evaluation metrics |

## Team and contributions

| Member | GitHub | Role | Main work |
|---|---|---|---|
| NAME 1 | @user1 | Frontend Developer | `frontend/index.html`, `frontend/app.js` |
| NAME 2 | @user2 | Backend Developer | `backend/app/*`, `backend/tests/*` |
| NAME 3 | @user3 | Machine Learning Developer | `ml/train.py`, `ml/app.py`, dataset, notebook |
| NAME 4 | @user4 | DevOps and Integration | `docker-compose.yml`, Dockerfiles, CI, integration tests |

## AI assistance

AI tools were used for learning, debugging and code suggestions. All code was reviewed, tested and understood by the team members. Details are in each individual report.

## References

- P. Cortez and A. Silva, "Using Data Mining to Predict Secondary School Student Performance," 2008. Dataset: UCI Machine Learning Repository, *Student Performance*.
- FastAPI, SQLAlchemy, scikit-learn, Docker and Bootstrap official documentation.
