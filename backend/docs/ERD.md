# Database design — ER notes (Member 2)

The schema is created by SQLAlchemy from `app/models.py` (`Base.metadata.create_all`),
so the same code produces SQLite tables locally and PostgreSQL tables inside Docker.

![ER diagram](erd.png)

## `students`

| Column | Type | Constraints | Why |
|---|---|---|---|
| `id` | INTEGER | primary key | surrogate key; the API path uses it (`/students/{id}`) |
| `name` | VARCHAR(100) | not null | displayed in the table and in the history |
| `student_no` | VARCHAR(30) | unique, not null | the real university number; the unique index is what produces HTTP 409 |
| `features` | JSON | not null | the 20 inputs of the ML model, stored exactly as the ML service expects them |
| `created_at` | TIMESTAMP | default now | when the teacher added the student |

## `predictions`

| Column | Type | Constraints | Why |
|---|---|---|---|
| `id` | INTEGER | primary key | ordering key for "newest first" |
| `student_id` | INTEGER | foreign key → `students.id`, indexed | one student has many predictions |
| `passed` | BOOLEAN | not null | the model's class decision (`probability >= 0.5`) |
| `probability` | FLOAT | not null | probability of passing, 0..1 |
| `risk` | VARCHAR(20) | not null | `High` / `Medium` / `Low`, the text the UI shows |
| `created_at` | TIMESTAMP | default now | when the prediction was made |

## Relationship

`students` **1 —— N** `predictions`, configured on the ORM side as

```python
predictions: Mapped[list["Prediction"]] = relationship(
    back_populates="student", cascade="all, delete-orphan", order_by="Prediction.id")
```

- `cascade="all, delete-orphan"`: deleting a student deletes their predictions. Without
  it PostgreSQL would reject the delete (foreign key) or leave orphan rows.
- `order_by="Prediction.id"`: `student.predictions[-1]` is the newest prediction, which
  is how `last_risk` is computed.

## Why the features are one JSON column

The 20 features are a fixed set that belongs to the ML contract, not to the domain of
"a student". Twenty columns would mean twenty migrations every time Member 3 adds a
feature, and the backend does not query inside them. Pydantic still validates every
field on the way in (`ge`/`le`), so JSON does not weaken input checking — it only moves
it from the database to the schema layer.

## Why `last_risk` is not a column

It is derived from `predictions` (`student.predictions[-1].risk`). Storing it again
would let the two copies disagree after an edit; the property keeps one source of truth.
