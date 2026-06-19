/**
 * Course Library eBook App — app.js (frontend)
 * Talks to the Express backend (server.js) via fetch().
 * Pages: index.html (course list), course.html (materials), admin.html (manage)
 */

const API = "/api";

function adminPw() {
  return sessionStorage.getItem("admin_pw") || "";
}
function authHeaders() {
  return { "X-Admin-Password": adminPw() };
}
function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function categoryClass(cat) {
  const map = {
    "Lecture Notes": "cat-notes",
    "Slides":        "cat-slides",
    "Past Questions":"cat-past",
    "Assignments":   "cat-assign",
    "Reference":     "cat-reference",
    "Other":         "cat-other",
  };
  return map[cat] || "cat-other";
}
function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}
function formatSize(bytes) {
  if (!bytes) return "";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? mb.toFixed(1) + " MB" : (bytes / 1024).toFixed(0) + " KB";
}

const yrEl = document.getElementById("yr");
if (yrEl) yrEl.textContent = new Date().getFullYear();

// ════════════════════════════════════════════════════════════════════════════
//  HOMEPAGE — index.html (course list)
// ════════════════════════════════════════════════════════════════════════════
const coursesGrid = document.getElementById("courses-grid");

if (coursesGrid) {
  let allCourses = [];

  loadCourses();

  const searchInput = document.getElementById("search-input");
  if (searchInput) {
    searchInput.addEventListener("input", () => renderCourses(searchInput.value.trim().toLowerCase()));
  }

  async function loadCourses() {
    try {
      const res = await fetch(`${API}/courses`);
      allCourses = await res.json();
      renderCourses();
    } catch (err) {
      coursesGrid.innerHTML = `<p style="color:#d46b6b;">Could not reach the server. Is it running? (${err.message})</p>`;
    }
  }

  function renderCourses(query = "") {
    const countEl = document.getElementById("course-count");
    const docsEl  = document.getElementById("total-docs");
    if (countEl) countEl.textContent = allCourses.length;
    if (docsEl)  docsEl.textContent  = allCourses.reduce((sum, c) => sum + c.materialCount, 0);

    const filtered = query
      ? allCourses.filter(c =>
          c.code.toLowerCase().includes(query) ||
          c.title.toLowerCase().includes(query) ||
          (c.description || "").toLowerCase().includes(query)
        )
      : allCourses;

    coursesGrid.innerHTML = "";
    const emptyState = document.getElementById("empty-state");
    const noResults  = document.getElementById("no-results");

    if (allCourses.length === 0) { emptyState.style.display = "block"; noResults.style.display = "none"; return; }
    emptyState.style.display = "none";

    if (filtered.length === 0) { noResults.style.display = "block"; return; }
    noResults.style.display = "none";

    filtered.forEach(course => {
      const card = document.createElement("a");
      card.className = "course-card";
      card.href = `course.html?id=${encodeURIComponent(course.id)}`;
      card.innerHTML = `
        <div class="course-spine"><span class="course-code-tag">${escHtml(course.code)}</span></div>
        <div class="course-body">
          <div class="course-title-text">${escHtml(course.title)}</div>
          ${course.description ? `<div class="course-desc-text">${escHtml(course.description)}</div>` : `<div class="course-desc-text">&nbsp;</div>`}
          <span class="course-doc-badge">${course.materialCount} document${course.materialCount === 1 ? "" : "s"}</span>
        </div>`;
      coursesGrid.appendChild(card);
    });
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  COURSE DETAIL — course.html (materials list)
// ════════════════════════════════════════════════════════════════════════════
const booksGrid = document.getElementById("books-grid");

if (booksGrid) {
  const params   = new URLSearchParams(window.location.search);
  const courseId = params.get("id");
  let materials  = [];

  if (!courseId) {
    document.querySelector(".materials-section .container").innerHTML =
      `<p style="color:#d46b6b;">No course selected. <a href="index.html">Go back</a>.</p>`;
  } else {
    loadCourseAndMaterials();
  }

  const searchInput = document.getElementById("search-input");
  if (searchInput) searchInput.addEventListener("input", () => renderMaterials(searchInput.value.trim().toLowerCase()));

  async function loadCourseAndMaterials() {
    try {
      const [coursesRes, materialsRes] = await Promise.all([
        fetch(`${API}/courses`),
        fetch(`${API}/courses/${courseId}/materials`),
      ]);
      const courses = await coursesRes.json();
      materials = await materialsRes.json();

      const course = courses.find(c => c.id === courseId);
      if (course) {
        document.getElementById("page-title").textContent = `${course.code} — Course Library`;
        document.getElementById("course-code").textContent = course.code;
        document.getElementById("course-title-heading").innerHTML =
          `${escHtml(course.code)}<br/><span class="hero-sub">${escHtml(course.title)}</span>`;
        document.getElementById("course-description").textContent = course.description || "";
      }
      document.getElementById("doc-count").textContent = materials.length;
      renderMaterials();
    } catch (err) {
      booksGrid.innerHTML = `<p style="color:#d46b6b;">Could not load materials. (${err.message})</p>`;
    }
  }

  function renderMaterials(query = "") {
    const filtered = query
      ? materials.filter(m =>
          m.title.toLowerCase().includes(query) ||
          (m.category || "").toLowerCase().includes(query) ||
          (m.week || "").toLowerCase().includes(query) ||
          (m.description || "").toLowerCase().includes(query)
        )
      : materials;

    booksGrid.innerHTML = "";
    const emptyState = document.getElementById("empty-state");
    const noResults  = document.getElementById("no-results");

    if (materials.length === 0) { emptyState.style.display = "block"; noResults.style.display = "none"; return; }
    emptyState.style.display = "none";

    if (filtered.length === 0) { noResults.style.display = "block"; return; }
    noResults.style.display = "none";

    filtered.forEach(mat => {
      const card = document.createElement("div");
      card.className = "book-card";
      card.innerHTML = `
        <div class="book-cover ${categoryClass(mat.category)}"></div>
        <div class="book-body">
          <div class="book-category">${escHtml(mat.category || "General")}</div>
          <div class="book-title">${escHtml(mat.title)}</div>
          ${mat.week ? `<div class="book-week">📅 ${escHtml(mat.week)}</div>` : ""}
          ${mat.description ? `<div class="book-desc">${escHtml(mat.description)}</div>` : ""}
          <div class="book-meta">Uploaded ${formatDate(mat.uploadedAt)} · ${formatSize(mat.fileSize)}</div>
          <div class="book-actions">
            <a class="btn-download" href="${API}/materials/${mat.id}/download">⬇ Download PDF</a>
            <button class="btn-preview" onclick="previewPDF('${mat.id}', '${escHtml(mat.title).replace(/'/g, "\\'")}')">👁</button>
          </div>
        </div>`;
      booksGrid.appendChild(card);
    });
  }
}

function previewPDF(id, title) {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-header">
        <span class="modal-title">${title}</span>
        <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      </div>
      <div class="modal-body"><iframe src="${API}/materials/${id}/view" title="${title}"></iframe></div>
    </div>`;
  overlay.addEventListener("click", e => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

// ════════════════════════════════════════════════════════════════════════════
//  ADMIN PAGE — admin.html
// ════════════════════════════════════════════════════════════════════════════
const adminGate = document.getElementById("admin-gate");
const adminMain = document.getElementById("admin-main");

if (adminGate) {
  if (sessionStorage.getItem("admin_pw")) {
    verifyStoredPassword();
  }
  document.getElementById("pw-input").addEventListener("keydown", e => {
    if (e.key === "Enter") checkPassword();
  });
}

async function verifyStoredPassword() {
  const ok = await tryLogin(sessionStorage.getItem("admin_pw"));
  if (ok) unlockAdmin();
  else sessionStorage.removeItem("admin_pw");
}

async function tryLogin(password) {
  try {
    const res = await fetch(`${API}/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    return res.ok;
  } catch { return false; }
}

async function checkPassword() {
  const val = document.getElementById("pw-input").value;
  const err = document.getElementById("pw-error");
  const ok = await tryLogin(val);
  if (ok) {
    sessionStorage.setItem("admin_pw", val);
    unlockAdmin();
  } else {
    err.textContent = "Incorrect password, or server unreachable.";
    document.getElementById("pw-input").value = "";
  }
}

function unlockAdmin() {
  adminGate.style.display = "none";
  adminMain.style.display = "block";
  loadAdminData();
}

function logoutAdmin() {
  sessionStorage.removeItem("admin_pw");
  adminGate.style.display = "flex";
  adminMain.style.display = "none";
}

function switchTab(tabId) {
  document.querySelectorAll(".tab-panel").forEach(p => p.style.display = "none");
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  document.getElementById(tabId).style.display = "block";
  document.querySelector(`.tab-btn[data-tab="${tabId}"]`).classList.add("active");
}

let adminCourses = [];

async function loadAdminData() {
  try {
    const res = await fetch(`${API}/courses`);
    adminCourses = await res.json();
    renderManageCourses();
    populateCourseSelects();
    renderManageMaterials();
  } catch (err) {
    console.error(err);
  }
}

function renderManageCourses() {
  const container = document.getElementById("manage-courses-list");
  const empty = document.getElementById("admin-courses-empty");
  container.innerHTML = "";
  if (adminCourses.length === 0) { empty.style.display = "block"; return; }
  empty.style.display = "none";

  adminCourses.forEach(c => {
    const row = document.createElement("div");
    row.className = "manage-row";
    row.innerHTML = `
      <div class="manage-cover-dot"></div>
      <div class="manage-info">
        <div class="manage-title">${escHtml(c.code)} — ${escHtml(c.title)}</div>
        <div class="manage-meta">${c.materialCount} document${c.materialCount === 1 ? "" : "s"} · added ${formatDate(c.createdAt)}</div>
      </div>
      <div class="manage-actions">
        <a class="btn-preview" style="padding:6px 14px;font-size:0.78rem;" href="course.html?id=${c.id}" target="_blank">View</a>
        <button class="btn-delete" onclick="deleteCourse('${c.id}')">Delete</button>
      </div>`;
    container.appendChild(row);
  });
}

function populateCourseSelects() {
  const matSelect    = document.getElementById("mat-course");
  const filterSelect = document.getElementById("filter-course");
  const options = adminCourses.map(c => `<option value="${c.id}">${escHtml(c.code)} — ${escHtml(c.title)}</option>`).join("");

  if (matSelect)    matSelect.innerHTML = options || `<option value="">No courses yet — add one first</option>`;
  if (filterSelect) filterSelect.innerHTML = `<option value="">All courses</option>` + options;
}

async function createCourse() {
  const code  = document.getElementById("course-code").value.trim();
  const title = document.getElementById("course-title").value.trim();
  const desc  = document.getElementById("course-desc").value.trim();
  const fb    = document.getElementById("course-feedback");
  const btn   = document.getElementById("course-btn");

  if (!code || !title) { showFeedback(fb, "Course code and title are required.", "error"); return; }

  btn.disabled = true; btn.textContent = "Adding…";
  try {
    const res = await fetch(`${API}/courses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ code, title, description: desc }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to create course.");

    document.getElementById("course-code").value = "";
    document.getElementById("course-title").value = "";
    document.getElementById("course-desc").value = "";
    showFeedback(fb, "✔ Course added successfully!", "success");
    await loadAdminData();
  } catch (err) {
    showFeedback(fb, err.message, "error");
  } finally {
    btn.disabled = false; btn.textContent = "Add Course";
  }
}

async function deleteCourse(id) {
  if (!confirm("Delete this course and ALL its materials? This cannot be undone.")) return;
  try {
    const res = await fetch(`${API}/courses/${id}`, { method: "DELETE", headers: authHeaders() });
    if (!res.ok) throw new Error("Failed to delete course.");
    await loadAdminData();
  } catch (err) {
    alert(err.message);
  }
}

// ── File selection / drag-drop ────────────────────────────────────────────────
let selectedFile = null;

function handleFileSelect(e) {
  selectedFile = e.target.files[0] || null;
  document.getElementById("file-name-display").textContent = selectedFile ? selectedFile.name : "No file selected";
}

const dropZone = document.getElementById("drop-zone");
if (dropZone) {
  dropZone.addEventListener("dragover", e => { e.preventDefault(); dropZone.classList.add("drag-over"); });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
  dropZone.addEventListener("drop", e => {
    e.preventDefault();
    dropZone.classList.remove("drag-over");
    const f = e.dataTransfer.files[0];
    if (f && f.type === "application/pdf") {
      selectedFile = f;
      document.getElementById("file-name-display").textContent = f.name;
    } else {
      showFeedback(document.getElementById("upload-feedback"), "Only PDF files are accepted.", "error");
    }
  });
}

async function uploadMaterial() {
  const courseId = document.getElementById("mat-course").value;
  const title    = document.getElementById("mat-title").value.trim();
  const category = document.getElementById("mat-category").value;
  const week     = document.getElementById("mat-week").value.trim();
  const desc     = document.getElementById("mat-desc").value.trim();
  const fb       = document.getElementById("upload-feedback");
  const btn      = document.getElementById("upload-btn");

  if (!courseId) { showFeedback(fb, "Please add a course first.", "error"); return; }
  if (!title)    { showFeedback(fb, "Please enter a title.", "error"); return; }
  if (!selectedFile) { showFeedback(fb, "Please select a PDF file.", "error"); return; }

  const formData = new FormData();
  formData.append("file", selectedFile);
  formData.append("title", title);
  formData.append("category", category);
  formData.append("week", week);
  formData.append("description", desc);

  btn.disabled = true; btn.textContent = "Uploading…";
  try {
    const res = await fetch(`${API}/courses/${courseId}/materials`, {
      method: "POST",
      headers: authHeaders(),
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Upload failed.");

    document.getElementById("mat-title").value = "";
    document.getElementById("mat-week").value  = "";
    document.getElementById("mat-desc").value  = "";
    document.getElementById("file-input").value = "";
    document.getElementById("file-name-display").textContent = "No file selected";
    selectedFile = null;

    showFeedback(fb, "✔ Material uploaded successfully!", "success");
    await loadAdminData();
  } catch (err) {
    showFeedback(fb, err.message, "error");
  } finally {
    btn.disabled = false; btn.textContent = "Upload Material";
  }
}

function showFeedback(el, msg, type) {
  el.textContent = msg;
  el.className = "upload-feedback " + type;
  setTimeout(() => { el.textContent = ""; el.className = "upload-feedback"; }, 4000);
}

async function renderManageMaterials() {
  const courseFilter = document.getElementById("filter-course")?.value || "";
  const container = document.getElementById("manage-materials-list");
  const empty = document.getElementById("admin-materials-empty");
  if (!container) return;

  let materials = [];
  try {
    if (courseFilter) {
      const res = await fetch(`${API}/courses/${courseFilter}/materials`);
      materials = await res.json();
    } else {
      const all = await Promise.all(adminCourses.map(c => fetch(`${API}/courses/${c.id}/materials`).then(r => r.json())));
      materials = all.flat();
    }
  } catch (err) {
    container.innerHTML = `<p style="color:#d46b6b;">Could not load materials.</p>`;
    return;
  }

  container.innerHTML = "";
  if (materials.length === 0) { empty.style.display = "block"; return; }
  empty.style.display = "none";

  materials.forEach(mat => {
    const course = adminCourses.find(c => c.id === mat.courseId);
    const row = document.createElement("div");
    row.className = "manage-row";
    row.innerHTML = `
      <div class="manage-cover-dot ${categoryClass(mat.category)}"></div>
      <div class="manage-info">
        <div class="manage-title">${escHtml(mat.title)}</div>
        <div class="manage-meta">${course ? escHtml(course.code) + " · " : ""}${escHtml(mat.category)}${mat.week ? " · " + escHtml(mat.week) : ""} · ${formatDate(mat.uploadedAt)}</div>
      </div>
      <div class="manage-actions">
        <a class="btn-download" style="flex:none;padding:6px 14px;font-size:0.78rem;" href="${API}/materials/${mat.id}/download">⬇</a>
        <button class="btn-delete" onclick="deleteMaterial('${mat.id}')">Delete</button>
      </div>`;
    container.appendChild(row);
  });
}

async function deleteMaterial(id) {
  if (!confirm("Delete this material? This cannot be undone.")) return;
  try {
    const res = await fetch(`${API}/materials/${id}`, { method: "DELETE", headers: authHeaders() });
    if (!res.ok) throw new Error("Failed to delete material.");
    await loadAdminData();
  } catch (err) {
    alert(err.message);
  }
}