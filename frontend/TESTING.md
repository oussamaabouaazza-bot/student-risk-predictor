# Manual test checklist — frontend

Run these against the real stack (`docker compose up --build`) or against any backend that
implements the API contract. Mark each line PASS or FAIL and note anything unexpected.

## Before you start

1. The backend is reachable at `/api` and the ML service is up.
2. Open <http://localhost:8080> in Chrome or Edge.
3. Open DevTools → Console and keep it visible; no red errors should appear at any point.

## 1. Dashboard

- [ ] Four KPI cards show numbers (Total students, Predictions, High-risk students) and the
      active model name.
- [ ] The doughnut chart is drawn and the centre shows the number of rated students.
- [ ] The legend lists Low / Medium / High with counts that add up to the centre number.
- [ ] The model comparison table lists three models with accuracy, precision, recall and F1.
- [ ] The best model's row is highlighted and the "Best: …" badge names it.
- [ ] The sidebar and the top bar both show the same model name.

## 2. Students

- [ ] The table lists every student with initials, name, number and a risk pill.
- [ ] A student with no prediction shows the grey "Not predicted" pill.
- [ ] Typing in the search box filters by name and number.
- [ ] Choosing a risk level in the filter narrows the list; "Not predicted" works too.
- [ ] Searching for something that does not exist shows the empty state, not a blank table.

## 3. Create, edit, delete

- [ ] "Add student" opens the side panel with the 20 feature fields grouped in four sections.
- [ ] Saving with an empty name or number keeps the panel open and reports the problem.
- [ ] Entering an age outside 15–22 shows a message under the field.
- [ ] A valid new student appears in the table immediately.
- [ ] Adding the same student number twice shows "A student with this number already exists."
- [ ] "Edit" opens the same panel pre-filled; changing the name updates the table.
- [ ] "Delete" opens an in-page confirmation dialog (no browser `confirm()`).
- [ ] Confirming removes the row; cancelling keeps it.
- [ ] After deleting a student, their rows disappear from History.

## 4. Predictions

- [ ] The lightning icon on a row runs a prediction and shows a toast with the risk and
      the chance of passing.
- [ ] The student's pill changes to the new risk level without a page reload.
- [ ] "Quick predict" runs with the default values and fills the result card.
- [ ] The result card shows the verdict, the big percentage, the risk pill and the
      "not saved" note.
- [ ] Setting an out-of-range value (for example age 5) blocks the request and highlights
      the field.
- [ ] "Reset to defaults" restores every field.

## 5. History

- [ ] Every stored prediction is listed, newest first.
- [ ] Each row shows the date and time, the student, a Pass/Fail pill, a probability bar
      and the risk pill.
- [ ] With no predictions the page shows the empty state.

## 6. Failure and safety

- [ ] Stop the backend (`docker compose stop backend`) and reload: a friendly
      "Cannot reach the server. Please try again." toast appears.
- [ ] The toast never contains raw HTML, `<!DOCTYPE`, or a stack trace.
- [ ] Start the backend again (`docker compose start backend`) and reload: the page recovers.
- [ ] Add a student named `<img src=x onerror=alert(1)>`: it is displayed as text and no
      alert appears.
- [ ] Resize the window to ~700 px and ~400 px wide: the sidebar becomes a strip, cards
      stack, and nothing overflows horizontally.
- [ ] Press `Esc` with the panel or the confirmation dialog open: it closes.
