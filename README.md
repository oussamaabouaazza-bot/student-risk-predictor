# Student Risk Predictor

A web application that predicts whether a student is at risk of failing a course, so teachers
and advisors can help early. Built for *Professional Training (Intermediate Level)* — Yunnan
University, Software School.

**Target users:** teachers and academic advisors.
**ML task:** binary classification — pass (final grade ≥ 10) vs. fail, trained on the UCI
*Student Performance* dataset (math course, 395 students).

## Architecture

```text
Browser → Frontend (Nginx + HTML/JS/CSS + Chart.js, :8080)
              │  /api/*
              ▼
          Backend (FastAPI, :8000) ──► PostgreSQL (db)
              │
              ▼
          ML service (FastAPI + scikit-learn, :8001)
```

| Service | Technology | Port |
|---|---|---|
| frontend | Nginx, HTML5, JavaScript, Chart.js | 8080 |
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

Defaults work without any setup. To change the database credentials, copy `.env.example` to
`.env` and edit it.

## What is in this repository

```text
README.md
.gitignore
.env.example
docker-compose.yml
frontend/
  Dockerfile        image definition (nginx:alpine)
  nginx.conf        static hosting + /api reverse proxy
  index.html        page shell, navigation, the four views, student panel, dialog
  styles.css        design tokens and every component style
  app.js            API layer, router, rendering and form logic (plain ES2020, no build step)
  chart.umd.js      Chart.js 4.4.4 (MIT), vendored so the app works without a CDN
  TESTING.md        manual test checklist for the frontend
backend/            FastAPI application, tests and its Dockerfile (PR #1)
ml/                 training script, model, metrics and its Dockerfile (PR #3)
```

The backend and ML service live on their own branches and arrive through their open pull
requests; the Docker setup is already merged on `main`.

## Frontend

> **Frontend.** The first version of the frontend was written by teammate
> `oussamaabouaazza-bot`, and its design is the reference for this one. After a role swap, the
> frontend was re-implemented by Abdulrahman (`Abudy512`) with the help of an AI assistant
> (Claude and a coding agent) as a new codebase that follows the same design and the shared API
> contract. The AI-generated code was reviewed, tested and understood by the owner. Chart.js
> 4.4.4 (MIT) is vendored as `chart.umd.js`.

The design (palette, spacing, layout, component shapes) deliberately follows the first
version; the HTML structure, class names, CSS organisation and JavaScript are new. There is no
build step, no npm dependency and no CDN request.

### Pages

| Page | What it does |
|---|---|
| Dashboard | KPI cards, a doughnut chart of the risk mix, and the model comparison table |
| Students | The cohort table with search and a risk filter; add, edit, delete, predict |
| Quick predict | The 20-feature "what-if" form and a result card (nothing is saved) |
| History | Every stored prediction with its Pass/Fail result and probability |

### Frontend behaviour

All requests go to `/api`, which the reverse proxy strips before forwarding to the backend.
The UI handles `201`, `204`, `404`, `409` (duplicate student number), `422` (validation) and
`502` (ML service down). Errors that are not JSON — for example the proxy's HTML 502 page — are
replaced with the single message "Cannot reach the server. Please try again."; raw HTML is
never shown. Every string that comes from the API is escaped before it reaches the DOM.

The frontend image copies exactly four files from `frontend/`: `index.html`, `app.js`,
`styles.css`, `chart.umd.js`. `TESTING.md` is documentation and is not part of the image.

## Retraining the model (optional)

```bash
cd ml
pip install -r requirements.txt
# put student-mat.csv in ml/data/ (UCI Student Performance dataset)
python train.py          # writes ml/model/model.joblib and metrics.json
```

Rebuild afterwards: `docker compose up --build`.

## Running the tests

Backend:

```bash
cd backend
pip install -r requirements.txt
python -m pytest -v
```

Frontend: the manual checklist is in [frontend/TESTING.md](frontend/TESTING.md). It covers the
four pages, create/edit/delete, validation, the duplicate error, predicting, the backend-down
message, the XSS case and the narrow-window layout.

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
| Abdulrahman | @Abudy512 | Frontend | `frontend/*` |
| — | @oussamaabouaazza-bot | DevOps and Integration | `docker-compose.yml`, Dockerfiles, `nginx.conf`, CI |
| NAME 2 | @user2 | Backend Developer | `backend/app/*`, `backend/tests/*` |
| NAME 3 | @user3 | Machine Learning Developer | `ml/train.py`, `ml/app.py`, dataset, notebook |

## AI assistance

AI tools were used for learning, debugging and code suggestions. All code was reviewed, tested
and understood by the team members. The frontend disclosure above records exactly how the
frontend was produced. Details are in each individual report.

## References

- P. Cortez and A. Silva, "Using Data Mining to Predict Secondary School Student Performance,"
  2008. Dataset: UCI Machine Learning Repository, *Student Performance*.
- FastAPI, SQLAlchemy, scikit-learn, Docker and Chart.js official documentation.
