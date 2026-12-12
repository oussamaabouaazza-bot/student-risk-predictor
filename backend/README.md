# Backend — Student Risk Predictor API

FastAPI + SQLAlchemy service that stores students, calls the ML service and keeps the
prediction history. It is the only component that talks to the database; the browser
never sees the ML service directly.

```
browser ──/api/*──► nginx ──► backend :8000 ──► PostgreSQL (db)
                                   │
                                   └──HTTP──► ml-service :8001
```

| File | Responsibility |
|---|---|
| `app/main.py` | FastAPI app, routes, error handling, ML client, startup retry |
| `app/schemas.py` | Pydantic request/response models and field validation |
| `app/models.py` | SQLAlchemy ORM tables `students` and `predictions` |
| `app/database.py` | engine, `SessionLocal`, `Base`, `get_db` dependency |
| `tests/test_api.py` | TestClient suite, ML call mocked |

## Run it locally (no Docker needed)

```bash
cd backend
python -m venv venv
venv\Scripts\activate           # Windows
# source venv/bin/activate      # macOS / Linux
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Open <http://localhost:8000/docs> for Swagger.

Without `DATABASE_URL` the app uses SQLite (`backend/local.db`), so you can develop
without PostgreSQL. Inside Docker, Compose sets `DATABASE_URL` and `ML_URL`.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./local.db` | SQLAlchemy URL; Compose passes the PostgreSQL URL |
| `ML_URL` | `http://ml-service:8001` | Base URL of the ML inference service |

## Endpoints

| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| GET | `/health` | – | 200 `{"status":"ok"}` | – |
| POST | `/students` | `{name, student_no, features{20}}` | 201 student | 409 duplicate `student_no`, 422 invalid feature |
| GET | `/students` | – (query: `search`, `skip`, `limit`) | 200 list + `X-Total-Count` | 422 bad `skip`/`limit` |
| GET | `/students/{id}` | – | 200 student | 404 |
| PUT | `/students/{id}` | `{name, student_no, features{20}}` | 200 student | 404, 409, 422 |
| DELETE | `/students/{id}` | – | 204 no body | 404 |
| POST | `/students/{id}/predict` | – | 200 prediction (saved) | 404, 502 ML down |
| GET | `/students/{id}/predictions` | – (query: `limit`) | 200 list, newest first | 404 |
| POST | `/predict` | `features{20}` | 200 prediction (not saved) | 422, 502 |
| GET | `/predictions` | – | 200 full history | – |
| GET | `/stats` | – | 200 `{total_students, total_predictions, risk_counts}` | – |
| GET | `/ml/metrics` | – | 200 metrics of the trained models | 502 |

### Why these status codes

- **200 / 201 / 204** — normal read, created, deleted-without-body.
- **404** — the student id does not exist (`get_student_or_404`).
- **409 Conflict** — `student_no` already exists. The unique constraint raises
  `IntegrityError`; the session is rolled back and a readable message returned.
- **422 Unprocessable Entity** — Pydantic rejected a field, e.g. `age = 5`. FastAPI
  builds the error body automatically, so the frontend can list every bad field.
- **502 Bad Gateway** — the ML service is down or slower than the 10 s timeout. The
  backend reports it instead of returning a stack trace.

## Database design

`students` 1 —— N `predictions` (`predictions.student_id` is a foreign key and indexed).
The 20 features are stored as one JSON column: their shape is defined by the ML model,
the backend only validates the ranges, and JSON keeps the table stable if Member 3 adds
a feature. Deleting a student deletes their predictions (`cascade="all, delete-orphan"`).
`last_risk` is not stored — it is computed from the newest prediction, so there is a
single source of truth. See `docs/erd.png` and `docs/ERD.md`.

## Tests

```bash
cd backend
python -m pytest -v
```

Eleven tests use `TestClient` against a throwaway SQLite file. `call_ml` is
monkeypatched, so the suite runs in two seconds without the ML container and without
PostgreSQL. Covered: create/list, 422 validation, 409 duplicate, prediction is saved
and counted in `/stats`, update/delete, search by name and by number, pagination with
`X-Total-Count`, rejected paging values, 404 for an unknown student, 502 when the ML
service raises, and the per-student history ordering.

## Notes on the implementation

- **Startup retry** — Compose starts the backend when the database container is healthy,
  but on a slow machine PostgreSQL can still be a second away. The `lifespan` hook
  retries `create_all` 30 times with a 2 s sleep before giving up.
- **`call_ml`** — one small function wraps the HTTP call, which is why the tests can
  replace it with a fake in one line.
- **Sessions** — `get_db` is a generator dependency: one session per request, always
  closed in `finally`, so a failed request cannot leak a connection.
- **Search** — `ilike` on name and `student_no`, wrapped in `or_`; the count uses the
  same filtered statement so `X-Total-Count` always matches the filter.
