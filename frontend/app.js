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
    throw new ApiError(describeError(response.status, data), response.status);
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

function renderStudents() {
  // Filled in by the students view commit.
  byId("studentsCount").textContent = "Loading students…";
}

/* ----------------------------------------------------------------- history */

async function loadHistory() {
  try {
    state.predictions = await api("/predictions");
  } catch (error) {
    toast(error.message, "err");
  }
}

/* -------------------------------------------------------------------- init */

function init() {
  document.querySelectorAll("[data-view]").forEach((link) => {
    link.addEventListener("click", () => showView(link.dataset.view));
  });

  byId("btnAdd").addEventListener("click", () => {
    /* wired with the students view */
  });

  showView("dashboard");
}

document.addEventListener("DOMContentLoaded", init);
