/* ==========================================================================
   Student Risk Predictor — front-end controller
   Plain ES2020, no build step. Talks to the REST API under /api.
   ========================================================================== */

"use strict";

const API = "/api";

/* ------------------------------------------------------------------ model */

/* The 20 features the model was trained on, grouped the way the form shows them. */
const GROUPS = [
  {
    title: "Academic performance",
    rows: [
      { key: "G1", label: "Grade period 1", min: 0, max: 20, def: 10 },
      { key: "G2", label: "Grade period 2", min: 0, max: 20, def: 10 },
      { key: "studytime", label: "Weekly study time", min: 1, max: 4, def: 2 },
      { key: "failures", label: "Past class failures", min: 0, max: 3, def: 0 },
      { key: "absences", label: "Absences", min: 0, max: 100, def: 4 },
    ],
  },
  {
    title: "Student background",
    rows: [
      { key: "age", label: "Age", min: 15, max: 22, def: 17 },
      { key: "Medu", label: "Mother's education", min: 0, max: 4, def: 2 },
      { key: "Fedu", label: "Father's education", min: 0, max: 4, def: 2 },
      { key: "traveltime", label: "Travel time", min: 1, max: 4, def: 1 },
    ],
  },
  {
    title: "Wellbeing & lifestyle",
    rows: [
      { key: "famrel", label: "Family relationship", min: 1, max: 5, def: 4 },
      { key: "freetime", label: "Free time", min: 1, max: 5, def: 3 },
      { key: "goout", label: "Going out", min: 1, max: 5, def: 3 },
      { key: "Dalc", label: "Workday alcohol", min: 1, max: 5, def: 1 },
      { key: "Walc", label: "Weekend alcohol", min: 1, max: 5, def: 1 },
      { key: "health", label: "Health", min: 1, max: 5, def: 3 },
    ],
  },
  {
    title: "Support & access",
    rows: [
      { key: "schoolsup", label: "Extra school support", binary: true, def: 0 },
      { key: "famsup", label: "Family support", binary: true, def: 1 },
      { key: "paid", label: "Paid extra classes", binary: true, def: 0 },
      { key: "higher", label: "Wants higher education", binary: true, def: 1 },
      { key: "internet", label: "Internet at home", binary: true, def: 1 },
    ],
  },
];

const ALL_FIELDS = GROUPS.flatMap((group) => group.rows);
const FIELD_BY_KEY = new Map(ALL_FIELDS.map((field) => [field.key, field]));

const VIEWS = {
  dashboard: { title: "Dashboard", sub: "Cohort overview, risk mix and model performance" },
  students: { title: "Students", sub: "Manage student records and run risk predictions" },
  predict: { title: "Quick predict", sub: "What-if simulation of the current risk model" },
  history: { title: "Prediction history", sub: "Every prediction stored by the service" },
};

const RISK_LEVELS = ["High", "Medium", "Low"];
const RISK_COLOR = { High: "#b42318", Medium: "#b54708", Low: "#027a48" };
const RISK_PILL = { High: "pill-high", Medium: "pill-med", Low: "pill-low" };

/* Initials keep a stable colour per student so the table stays readable. */
const AVATAR_TONES = [
  { bg: "#dbe6ff", fg: "#1d4ed8" },
  { bg: "#ecfdf3", fg: "#027a48" },
  { bg: "#f3e8ff", fg: "#7e22ce" },
  { bg: "#fdf2f8", fg: "#be185d" },
  { bg: "#fff7ed", fg: "#c2410c" },
];

function avatarTone(name) {
  const text = String(name || "");
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 9973;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function avatarMarkup(name) {
  const tone = avatarTone(name);
  return `<span class="who-avatar" aria-hidden="true" style="background:${tone.bg};color:${tone.fg}">${esc(initials(name))}</span>`;
}

const ICONS = {
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg>',
  err: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4"/><path d="M12 16h.01"/><circle cx="12" cy="12" r="9"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 2.5 5 13.5h5.2L9.2 21.5 19 10h-5.4l-.1-7.5Z"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/></svg>',
};

/* ------------------------------------------------------------------ utils */

const byId = (id) => document.getElementById(id);

/** Escape a value before it goes anywhere near innerHTML. */
function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const fmtInt = (value) => Number(value ?? 0).toLocaleString("en-US");
const fmtPct = (value) => `${(Number(value ?? 0) * 100).toFixed(1)}%`;
const fmtScore = (value) => (value == null ? "—" : Number(value).toFixed(3));

function initials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/* -------------------------------------------------------------------- api */

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** Turn any HTTP error into one readable sentence. Never surfaces raw HTML. */
function describeError(status, data) {
  if (status === 409) return "A student with this number already exists.";
  if (status === 404) return "That record no longer exists.";
  if (status === 422 && data && Array.isArray(data.detail)) {
    const parts = data.detail.map((item) => {
      const field = String(item?.loc?.slice(-1)[0] ?? "").replace(/_/g, " ");
      return item?.msg ? `${field}: ${item.msg}`.trim() : "";
    }).filter(Boolean);
    if (parts.length) return `Please check: ${parts.join("; ")}.`;
  }
  if (data && typeof data.detail === "string" && data.detail.trim()) {
    return data.detail.trim();
  }
  if (status === 502 || status === 503 || status === 504) {
    return "Cannot reach the server. Please try again.";
  }
  return "Something went wrong. Please try again.";
}

async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(API + path, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch {
    throw new ApiError("Cannot reach the server. Please try again.", 0);
  }

  if (response.status === 204) return null;

  const raw = await response.text();
  let data = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null; // an HTML error page from a proxy, for example
    }
  }

  if (!response.ok) {
    const error = new ApiError(describeError(response.status, data), response.status);
    error.data = data;
    throw error;
  }
  return data;
}

/* ------------------------------------------------------------------ toast */

function toast(message, tone = "ok") {
  const stack = byId("toasts");
  if (!stack) return;
  const node = document.createElement("div");
  node.className = `toast is-${tone}`;
  node.setAttribute("role", tone === "err" ? "alert" : "status");
  node.innerHTML = `${tone === "err" ? ICONS.err : ICONS.ok}<p>${esc(message)}</p>` +
    '<button class="toast-close" type="button" aria-label="Dismiss notification">&times;</button>';
  node.querySelector(".toast-close").addEventListener("click", () => node.remove());
  stack.appendChild(node);
  while (stack.children.length > 3) stack.firstElementChild.remove();
  setTimeout(() => node.remove(), 6000);
}

/* ----------------------------------------------------------------- router */

const state = {
  view: "dashboard",
  students: [],
  stats: null,
  metrics: null,
  predictions: [],
  chart: null,
  editing: null,
  pendingDelete: null,
};

const LOADERS = {
  dashboard: () => loadDashboard(),
  students: () => loadStudents(),
  history: () => loadHistory(),
  predict: () => Promise.resolve(),
};

function showView(name) {
  if (!VIEWS[name]) return;
  state.view = name;

  document.querySelectorAll("[data-view]").forEach((link) => {
    const active = link.dataset.view === name;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  document.querySelectorAll(".view").forEach((section) => {
    section.hidden = section.id !== `view-${name}`;
  });

  byId("viewTitle").textContent = VIEWS[name].title;
  byId("viewSub").textContent = VIEWS[name].sub;

  const loader = LOADERS[name];
  if (loader) {
    loader().catch((error) => toast(error.message, "err"));
  }
}

/* --------------------------------------------------------------- dashboard */

function skeleton(value) {
  return `<span class="placeholder"></span>`;
}

async function loadDashboard() {
  try {
    const [stats, metrics] = await Promise.all([api("/stats"), api("/ml/metrics")]);
    state.stats = stats;
    state.metrics = metrics;
    renderStats(stats);
    renderMetrics(metrics);
    renderChart(stats);
  } catch (error) {
    toast(error.message, "err");
    renderStats(null);
  }
}

function renderStats(stats) {
  const counts = stats?.risk_counts || {};
  byId("statStudents").textContent = stats ? fmtInt(stats.total_students) : "—";
  byId("statPredictions").textContent = stats ? fmtInt(stats.total_predictions) : "—";
  byId("statHigh").textContent = stats ? fmtInt(counts.High ?? 0) : "—";
  byId("chartNote").textContent = stats ? `${fmtInt(stats.total_predictions)} stored` : "—";
}

function renderMetrics(metrics) {
  const table = byId("metricsTable");
  const models = metrics?.models || {};
  const names = Object.keys(models);

  const best = metrics?.best_model || "";
  const bestRow = models[best] || {};
  byId("statModel").textContent = best || "—";
  byId("statModelNote").textContent = bestRow.f1 != null
    ? `F1 ${Number(bestRow.f1).toFixed(3)} · hold-out set`
    : "Hold-out metrics";
  byId("bestTag").textContent = best ? `Best: ${best}` : "No metrics";
  byId("railModel").textContent = best || "—";
  byId("modelTag").textContent = best ? `Model: ${best}` : "Model: —";

  if (!names.length) {
    table.innerHTML = '<tbody><tr><td class="empty-cell"><div class="empty">' +
      '<strong>No model metrics yet</strong><p>Scores appear after the ML service responds.</p>' +
      "</div></td></tr></tbody>";
    return;
  }

  const head = "<thead><tr><th>Model</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1</th></tr></thead>";
  const rows = names.map((name) => {
    const m = models[name] || {};
    const cell = (value) => `<td><div class="metric-cell"><span class="metric-bar"><span style="width:${Math.max(0, Math.min(100, Number(value ?? 0) * 100))}%"></span></span><span class="metric-num">${fmtScore(value)}</span></div></td>`;
    return `<tr class="${name === best ? "is-best" : ""}"><td>${esc(name)}</td>` +
      cell(m.accuracy) + cell(m.precision) + cell(m.recall) + cell(m.f1) + "</tr>";
  }).join("");

  table.innerHTML = `${head}<tbody>${rows}</tbody>`;
}

function renderChart(stats) {
  const counts = stats?.risk_counts || {};
  const values = RISK_LEVELS.map((level) => Number(counts[level] ?? 0));
  const total = values.reduce((sum, n) => sum + n, 0);

  byId("donutTotal").textContent = fmtInt(total);
  byId("riskLegend").innerHTML = RISK_LEVELS.map((level, index) => {
    const count = values[index];
    return `<li class="legend-row ${count ? "" : "is-empty"}">` +
      `<span class="legend-dot" style="background:${RISK_COLOR[level]}"></span>` +
      `<span class="legend-name">${level} risk</span>` +
      `<span class="legend-count">${fmtInt(count)}</span></li>`;
  }).join("");

  const canvas = byId("riskCanvas");
  if (!canvas) return;

  if (typeof Chart === "undefined") {
    canvas.parentElement.innerHTML = "<div class=\"empty\"><strong>Chart unavailable</strong>" +
      "<p>The chart library did not load.</p></div>";
    return;
  }

  if (state.chart) state.chart.destroy();
  state.chart = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: RISK_LEVELS.map((level) => `${level} risk`),
      datasets: [{
        data: values,
        backgroundColor: RISK_LEVELS.map((level) => RISK_COLOR[level]),
        borderWidth: 0,
        hoverOffset: 4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "72%",
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${ctx.parsed} student${ctx.parsed === 1 ? "" : "s"}`,
          },
        },
      },
    },
  });
}

/* ---------------------------------------------------------------- students */

async function loadStudents() {
  try {
    state.students = await api("/students");
    renderStudents();
  } catch (error) {
    toast(error.message, "err");
  }
}

function visibleStudents() {
  const term = (byId("searchInput").value || "").trim().toLowerCase();
  const risk = byId("riskFilter").value;

  return state.students.filter((student) => {
    if (risk === "none" && student.last_risk) return false;
    if (risk && risk !== "none" && student.last_risk !== risk) return false;
    if (!term) return true;
    const haystack = [student.name, student.student_no, student.last_risk || ""]
      .join(" ")
      .toLowerCase();
    return haystack.includes(term);
  });
}

function studentRow(student) {
  const risk = student.last_risk;
  const pill = risk
    ? `<span class="pill ${RISK_PILL[risk] || "pill-none"}">${esc(risk)}</span>`
    : '<span class="pill pill-none">Not predicted</span>';
  const label = esc(student.name);

  return `<tr data-id="${student.id}">
    <td>
      <div class="who">
        ${avatarMarkup(student.name)}
        <div class="who-copy">
          <span class="who-name">${esc(student.name)}</span>
          <span class="who-no">No. ${esc(student.student_no)}</span>
        </div>
      </div>
    </td>
    <td>${pill}</td>
    <td class="cell-right">
      <div class="row-actions">
        <button class="icon-btn" type="button" data-action="predict"
                title="Run prediction" aria-label="Run prediction for ${label}">${ICONS.bolt}</button>
        <button class="icon-btn" type="button" data-action="edit"
                title="Edit student" aria-label="Edit ${label}">${ICONS.edit}</button>
        <button class="icon-btn is-danger" type="button" data-action="delete"
                title="Delete student" aria-label="Delete ${label}">${ICONS.trash}</button>
      </div>
    </td>
  </tr>`;
}

function renderStudents() {
  const rows = visibleStudents();
  const total = state.students.length;
  const high = state.students.filter((s) => s.last_risk === "High").length;
  const pending = state.students.filter((s) => !s.last_risk).length;

  byId("studentsCount").textContent =
    `${fmtInt(total)} student${total === 1 ? "" : "s"} · ` +
    `${fmtInt(high)} high risk · ${fmtInt(pending)} awaiting prediction`;

  if (!rows.length) {
    const copy = total === 0
      ? ["No students yet", "Add the first student to start tracking academic risk."]
      : ["No matching students", "Try a different search term or risk filter."];
    byId("studentsBody").innerHTML = `<tr><td class="empty-cell" colspan="3">
      <div class="empty"><span class="empty-icon">${ICONS.bolt}</span>
      <strong>${esc(copy[0])}</strong><p>${esc(copy[1])}</p></div></td></tr>`;
    return;
  }

  byId("studentsBody").innerHTML = rows.map(studentRow).join("");
}

/* ------------------------------------------------------------ student form */

function fieldMarkup(field, prefix) {
  const id = `${prefix}-${field.key}`;
  const errorId = `err-${prefix}-${field.key}`;
  const control = field.binary
    ? `<select class="control" id="${id}" data-key="${field.key}">
         <option value="1">Yes</option>
         <option value="0">No</option>
       </select>`
    : `<input class="control" id="${id}" data-key="${field.key}" type="number"
             inputmode="numeric" step="1" min="${field.min}" max="${field.max}"
             value="${field.def}">`;

  return `<label class="field">
    <span class="field-label">${esc(field.label)}</span>
    ${control}
    <span class="field-error" id="${errorId}"></span>
  </label>`;
}

function buildForm(containerId, prefix) {
  byId(containerId).innerHTML = GROUPS.map((group) => `
    <section class="field-group">
      <h3 class="group-title">${esc(group.title)}</h3>
      <div class="field-grid">
        ${group.rows.map((field) => fieldMarkup(field, prefix)).join("")}
      </div>
    </section>`).join("");
}

function fillFeatures(prefix, features) {
  ALL_FIELDS.forEach((field) => {
    const control = byId(`${prefix}-${field.key}`);
    if (!control) return;
    const value = features && features[field.key] != null ? features[field.key] : field.def;
    control.value = String(value);
  });
}

function readFeatures(prefix) {
  const values = {};
  const errors = {};

  ALL_FIELDS.forEach((field) => {
    const control = byId(`${prefix}-${field.key}`);
    if (!control) return;
    const raw = String(control.value).trim();
    const value = Number(raw);

    if (raw === "" || !Number.isFinite(value)) {
      errors[field.key] = "Required.";
    } else if (field.binary) {
      if (value !== 0 && value !== 1) errors[field.key] = "Choose yes or no.";
    } else if (value < field.min || value > field.max) {
      errors[field.key] = `Use ${field.min}–${field.max}.`;
    }
    values[field.key] = value;
  });

  return { values, errors };
}

function setFieldError(prefix, key, message) {
  const control = byId(`${prefix}-${key}`);
  const slot = byId(`err-${prefix}-${key}`);
  if (control) control.classList.toggle("is-invalid", Boolean(message));
  if (slot) slot.textContent = message || "";
}

function clearFieldErrors(prefix) {
  ALL_FIELDS.forEach((field) => setFieldError(prefix, field.key, ""));
}

function showFeatureErrors(prefix, errors) {
  clearFieldErrors(prefix);
  Object.keys(errors).forEach((key) => setFieldError(prefix, key, errors[key]));
  const firstKey = Object.keys(errors)[0];
  if (firstKey) {
    const control = byId(`${prefix}-${firstKey}`);
    if (control) control.focus();
  }
}

function openDrawer(student) {
  state.editing = student || null;
  byId("drawerTitle").textContent = student ? "Edit student" : "Add student";
  byId("drawerSubmit").textContent = student ? "Save changes" : "Save student";
  byId("fName").value = student ? student.name : "";
  byId("fNo").value = student ? student.student_no : "";
  byId("fName").classList.remove("is-invalid");
  byId("fNo").classList.remove("is-invalid");
  fillFeatures("s", student ? student.features : null);
  clearFieldErrors("s");

  byId("scrim").hidden = false;
  byId("studentDrawer").hidden = false;
  document.body.classList.add("is-locked");
  byId("fName").focus();
}

function closeDrawer() {
  byId("studentDrawer").hidden = true;
  byId("scrim").hidden = true;
  document.body.classList.remove("is-locked");
  state.editing = null;
}

async function saveStudent(event) {
  event.preventDefault();

  const name = byId("fName").value.trim();
  const studentNo = byId("fNo").value.trim();
  const { values, errors } = readFeatures("s");

  byId("fName").classList.toggle("is-invalid", !name);
  byId("fNo").classList.toggle("is-invalid", !studentNo);

  if (!name || !studentNo) {
    toast("Name and student number are required.", "err");
    return;
  }
  if (Object.keys(errors).length) {
    showFeatureErrors("s", errors);
    toast("Please fix the highlighted fields.", "err");
    return;
  }

  const payload = { name, student_no: studentNo, features: values };
  const submit = byId("drawerSubmit");
  submit.disabled = true;

  try {
    if (state.editing) {
      await api(`/students/${state.editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
      toast("Student updated.");
    } else {
      await api("/students", { method: "POST", body: JSON.stringify(payload) });
      toast("Student added.");
    }
    closeDrawer();
    await refreshData();
  } catch (error) {
    if (error.status === 422 && Array.isArray(error.data?.detail)) {
      const mapped = {};
      error.data.detail.forEach((item) => {
        const key = String(item?.loc?.slice(-1)[0] ?? "");
        if (FIELD_BY_KEY.has(key)) mapped[key] = "Invalid value.";
      });
      if (Object.keys(mapped).length) showFeatureErrors("s", mapped);
    }
    toast(error.message, "err");
  } finally {
    submit.disabled = false;
  }
}

async function refreshData() {
  await Promise.all([loadStudents(), loadDashboard()]);
}

/* -------------------------------------------------------------- delete flow */

function askDelete(student) {
  state.pendingDelete = student;
  byId("confirmText").textContent =
    `This removes ${student.name} and their prediction history. This cannot be undone.`;
  byId("confirmModal").hidden = false;
  byId("confirmOk").focus();
}

function closeConfirm() {
  state.pendingDelete = null;
  byId("confirmModal").hidden = true;
}

async function confirmDelete() {
  const student = state.pendingDelete;
  if (!student) return;

  const button = byId("confirmOk");
  button.disabled = true;
  try {
    await api(`/students/${student.id}`, { method: "DELETE" });
    toast("Student deleted.");
    closeConfirm();
    await refreshData();
  } catch (error) {
    toast(error.message, "err");
  } finally {
    button.disabled = false;
  }
}

/* ----------------------------------------------------------- predict a student */

async function predictStudent(id) {
  const student = state.students.find((item) => item.id === id);
  try {
    const result = await api(`/students/${id}/predict`, { method: "POST" });
    toast(`${student ? student.name : "Student"}: ${result.risk} risk · ` +
      `${fmtPct(result.probability)} chance of passing`, "ok");
    await refreshData();
  } catch (error) {
    toast(error.message, "err");
  }
}

/* --------------------------------------------------------------- quick predict */

async function runQuickPredict(event) {
  event.preventDefault();
  const { values, errors } = readFeatures("q");

  if (Object.keys(errors).length) {
    showFeatureErrors("q", errors);
    toast("Please fix the highlighted fields.", "err");
    return;
  }

  const submit = event.target.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const result = await api("/predict", { method: "POST", body: JSON.stringify(values) });
    renderResult(result);
  } catch (error) {
    toast(error.message, "err");
  } finally {
    submit.disabled = false;
  }
}

function renderResult(result) {
  const probability = Number(result.probability_pass ?? 0);
  const passed = Boolean(result.passed);
  const risk = result.risk || "—";
  const percent = (probability * 100).toFixed(1);

  byId("quickResult").innerHTML = `
    <div class="result-body ${passed ? "is-pass" : "is-fail"}">
      <div class="verdict">
        <span class="verdict-icon">${passed ? ICONS.ok : ICONS.err}</span>
        <div>
          <p class="verdict-title">${passed ? "Likely to pass" : "Likely to fail"}</p>
          <p class="verdict-sub">${passed ? "On track — keep monitoring" : "Needs academic support"}</p>
        </div>
      </div>
      <div class="ring" style="--pct:${percent}"><span>${percent}%</span></div>
      <p class="result-line">${percent}% chance of passing</p>
      <div class="result-meta">
        <span>Risk level</span>
        <span class="pill ${RISK_PILL[risk] || "pill-none"}">${esc(risk)}</span>
      </div>
      <p class="result-foot">What-if result — not saved to prediction history.</p>
    </div>`;
}

/* ----------------------------------------------------------------- history */

async function loadHistory() {
  try {
    state.predictions = await api("/predictions");
    renderHistory();
  } catch (error) {
    toast(error.message, "err");
  }
}

function renderHistory() {
  const rows = state.predictions || [];
  const body = byId("historyBody");

  byId("historyCount").textContent = rows.length
    ? `${fmtInt(rows.length)} prediction${rows.length === 1 ? "" : "s"} · newest first`
    : "No predictions yet";

  if (!rows.length) {
    body.innerHTML = `<tr><td class="empty-cell" colspan="5">
      <div class="empty"><span class="empty-icon">${ICONS.bolt}</span>
      <strong>No predictions yet</strong>
      <p>Run a prediction from the Students page to build the history.</p></div></td></tr>`;
    return;
  }

  body.innerHTML = rows.map((row) => {
    const when = parseDate(row.created_at);
    const percent = Number(row.probability ?? 0) * 100;
    const risk = row.risk || "—";

    return `<tr>
      <td>
        <div class="who-copy">
          <span class="who-name">${when ? esc(when.toLocaleDateString("en-US",
            { month: "short", day: "numeric", year: "numeric" })) : "—"}</span>
          <span class="who-no">${when ? esc(when.toLocaleTimeString("en-US",
            { hour: "2-digit", minute: "2-digit" })) : "Unknown time"}</span>
        </div>
      </td>
      <td><div class="who">${avatarMarkup(row.student_name)}<span class="who-name">${esc(row.student_name)}</span></div></td>
      <td><span class="pill ${row.passed ? "pill-low" : "pill-high"}">${row.passed ? "Pass" : "Fail"}</span></td>
      <td>
        <div class="meter">
          <span class="meter-track"><span class="meter-fill" style="width:${percent.toFixed(1)}%"></span></span>
          <span class="meter-value">${percent.toFixed(1)}%</span>
        </div>
      </td>
      <td><span class="pill ${RISK_PILL[risk] || "pill-none"}">${esc(risk)}</span></td>
    </tr>`;
  }).join("");
}

/* -------------------------------------------------------------------- init */

function init() {
  buildForm("featureFields", "s");
  buildForm("quickFields", "q");
  fillFeatures("s", null);
  fillFeatures("q", null);

  document.querySelectorAll("[data-view]").forEach((link) => {
    link.addEventListener("click", () => showView(link.dataset.view));
  });

  byId("btnAdd").addEventListener("click", () => openDrawer(null));
  byId("drawerClose").addEventListener("click", closeDrawer);
  byId("drawerCancel").addEventListener("click", closeDrawer);
  byId("scrim").addEventListener("click", closeDrawer);
  byId("studentForm").addEventListener("submit", saveStudent);

  byId("searchInput").addEventListener("input", renderStudents);
  byId("riskFilter").addEventListener("change", renderStudents);

  byId("studentsBody").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const row = button.closest("tr[data-id]");
    if (!row) return;
    const student = state.students.find((item) => item.id === Number(row.dataset.id));
    if (!student) return;

    if (button.dataset.action === "predict") predictStudent(student.id);
    if (button.dataset.action === "edit") openDrawer(student);
    if (button.dataset.action === "delete") askDelete(student);
  });

  byId("quickForm").addEventListener("submit", runQuickPredict);
  byId("quickReset").addEventListener("click", () => {
    fillFeatures("q", null);
    clearFieldErrors("q");
  });

  byId("confirmCancel").addEventListener("click", closeConfirm);
  byId("confirmOk").addEventListener("click", confirmDelete);

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!byId("confirmModal").hidden) {
      closeConfirm();
      return;
    }
    if (!byId("studentDrawer").hidden) closeDrawer();
  });

  showView("dashboard");
}

document.addEventListener("DOMContentLoaded", init);
