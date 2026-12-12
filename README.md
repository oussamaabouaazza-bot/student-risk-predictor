# Student Risk Predictor

A small web application that predicts whether a student is at risk of failing, so that
teachers and advisors can step in before the final exam. The model is a binary classifier
trained on the UCI *Student Performance* dataset (mathematics course, 395 rows): a student is
"at risk" when the final grade `G3` is below 10, and safe otherwise. Twenty features
(background, study habits, family and support) feed the model.

This repository currently contains the **frontend**. The backend, the ML service and the
Docker deployment are owned by other team members and are added on their own branches.

## What is in this repository

```text
README.md
.gitignore
frontend/
  index.html      page shell, navigation, the four views, the student panel, the dialog
  styles.css      design tokens and every component style
  app.js          API layer, router, rendering and form logic (plain ES2020, no build step)
  chart.umd.js    Chart.js 4.4.4 (MIT), vendored so the app works without a CDN
  TESTING.md      manual test checklist
```

There is no build step, no npm dependency and no CDN request: the page is three text files
plus the Chart.js bundle.

## Frontend

> **Frontend.** The first version of the frontend was written by teammate
> `oussamaabouaazza-bot`, and its design is the reference for this one. After a role swap, the
> frontend was re-implemented by Abdulrahman (`Abudy512`) with the help of an AI assistant
> (Claude and a coding agent) as a new codebase that follows the same design and the shared API
> contract. The AI-generated code was reviewed, tested and understood by the owner. Chart.js
> 4.4.4 (MIT) is vendored as `chart.umd.js`.

The design (palette, spacing, layout, component shapes) deliberately follows the first
version; the HTML structure, class names, CSS organisation and JavaScript are new.

## Pages

| Page | What it does |
|---|---|
| Dashboard | KPI cards, a doughnut chart of the risk mix, and the model comparison table |
| Students | The cohort table with search and a risk filter; add, edit, delete, predict |
| Quick predict | The 20-feature "what-if" form and a result card (nothing is saved) |
| History | Every stored prediction with its Pass/Fail result and probability |

## API contract used by the frontend

All requests go to `/api`, which the reverse proxy strips before forwarding to the backend.

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/students` | create a student (`name`, `student_no`, `features`) |
| `GET` | `/students` | list students (each with `last_risk`) |
| `GET`/`PUT`/`DELETE` | `/students/{id}` | read, update, delete |
| `POST` | `/students/{id}/predict` | predict for a stored student |
| `POST` | `/predict` | what-if prediction, not stored |
| `GET` | `/predictions` | prediction history |
| `GET` | `/stats` | `total_students`, `total_predictions`, `risk_counts` |
| `GET` | `/ml/metrics` | model comparison metrics |

The UI handles `201`, `204`, `404`, `409` (duplicate student number), `422` (validation) and
`502` (ML service down). Errors that are not JSON — for example the proxy's HTML 502 page —
are replaced with the single message "Cannot reach the server. Please try again."; raw HTML is
never shown. Every string that comes from the API is escaped before it reaches the DOM.

## Run the whole system with Docker

The Compose file, the Dockerfiles and the Nginx configuration are owned by the Docker
teammate. Once they are on this branch, from the repository root:

```bash
docker compose up --build
```

- Application: <http://localhost:8080>
- API documentation: <http://localhost:8000/docs>

The frontend image copies exactly these four files from `frontend/`:
`index.html`, `app.js`, `styles.css`, `chart.umd.js`.

## Run only the frontend

The page needs a server (opening `index.html` from disk will not work, because `fetch("/api")`
has no origin) and a backend that answers `/api`:

```bash
cd frontend
python -m http.server 8090
```

Then open <http://localhost:8090>. Without a backend the pages load but every request shows the
"Cannot reach the server" message — that is the intended failure behaviour.

## Tests

The manual checklist is in [frontend/TESTING.md](frontend/TESTING.md). It covers the four
pages, create/edit/delete, validation, the duplicate error, predicting, the backend-down
message, the XSS case and the narrow-window layout.

## Team

| Member | Role | Part |
|---|---|---|
| Abdulrahman (`@Abudy512`) | Frontend | `frontend/` |
| `@oussamaabouaazza-bot` | Docker and integration | Compose, Dockerfiles, Nginx |
| — | Backend and database | API, models, tests |
| — | Machine learning | training, model, inference service |

## AI assistance

An AI assistant (Claude and a coding agent) helped plan the work, write the CSS and the
JavaScript, and run the browser tests. The owner reviewed every file, ran the checks listed in
`TESTING.md`, and can explain how each part works. The report text was written by the owner.
