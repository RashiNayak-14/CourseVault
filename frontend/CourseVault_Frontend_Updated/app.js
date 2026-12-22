
const API_BASE = "http://127.0.0.1:5000/api";

const app = document.getElementById("app");
const toastBox = document.getElementById("toast");

const courses = [
  "Database Management Systems",
  "Computer Networks",
  "Python Programming",
  "Software Engineering",
  "Machine Learning",
  "Cyber Security",
  "Cloud computing",
  "C programming",
  "C++",
  "Operating system",
  "Java",
  "Advance java programming",
  "Client side web development",
  "Server side web development",
  "Software engneering",
  "Software testing",
  "Gen AI",
  "Deep learning",
  "Big data analystic"
];

let state = {
  user: null,
  token: null,
  page: "signin",
  query: "",
  course: "All courses",
  university: "All universities",
  type: "All types",
  universities: [],
  resources: [],
  searchResults: []
};

function toast(message) {
  toastBox.textContent = message;
  toastBox.classList.add("show");
  setTimeout(() => toastBox.classList.remove("show"), 2500);
}

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function initials(name) {
  return (name || "U")
    .split(" ")
    .map(x => x[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function size(bytes) {
  return bytes
    ? bytes > 1048576
      ? (bytes / 1048576).toFixed(1) + " MB"
      : Math.round(bytes / 1024) + " KB"
    : "—";
}

// API helper
async function api(endpoint, options = {}) {
  const headers = { ...(options.headers || {}) };

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  if (!(options.body instanceof FormData) && options.body) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

// Load universities from MongoDB
async function loadUniversities() {
  const data = await api("/universities");
  state.universities = data.universities || [];
}

// Load resources from MongoDB
async function loadResources() {
  try {
    const data = await api("/resources");

    // Convert backend resources into frontend display format
    state.resources = (data.resources || []).map(normalizeResource);

    console.log("Resources loaded:", state.resources);
  } catch (error) {
    console.error("Error loading resources:", error);
    alert("Unable to load resources: " + error.message);
  }
}

// Convert backend resource into frontend display format
function normalizeResource(resource) {
  return {
    ...resource,
    id: resource.id,
    uploaded_at: resource.created_at
      ? new Date(resource.created_at).toLocaleDateString()
      : "",
    download_count: resource.downloads || 0,
    file_type: (resource.file_type || "FILE").toLowerCase(),
    breakdown: resource.score_breakdown || {}
  };
}

// Registration and login screen
function renderAuth() {
  const signup = state.page === "signup";

  app.innerHTML = `
    <div class="auth-wrap">

      <section class="auth-side">
        <div class="brand">
          <span class="brand-mark">CV</span>CourseVault
        </div>

        <div>
          <h1>Learning resources, organised in one place.</h1>
          <p>
            Find course notes, presentations and lab materials
            with transparent search rankings.
          </p>
        </div>

        <small>CourseVault · Course Resource Repository</small>
      </section>

      <section class="auth-panel">
        <div class="auth-card">

          <div class="brand">
            <span class="brand-mark">CV</span>CourseVault
          </div>

          <h2>${signup ? "Create your account" : "Welcome back"}</h2>

          <p class="muted">
            ${signup
              ? "Register as a student or teacher to access course resources."
              : "Sign in to access your course resources."}
          </p>

          <form id="authForm">

            ${signup ? `
              <label class="field-label">Full name</label>
              <input class="form-control" name="name"
                required placeholder="Your full name">
            ` : ""}

            <label class="field-label">Email address</label>
            <input class="form-control" name="email"
              type="email" required placeholder="name@college.edu">

            <label class="field-label">Password</label>
            <input class="form-control" name="password"
              type="password" minlength="8" required
              placeholder="At least 8 characters">

            ${signup ? `
              <label class="field-label">Confirm password</label>
              <input class="form-control" name="confirm"
                type="password" minlength="8" required
                placeholder="Re-enter password">

              <label class="field-label">Account type</label>
              <select class="form-select" name="role">
                <option value="STUDENT">Student</option>
                <option value="TEACHER">Teacher</option>
              </select>

              <label class="field-label">University</label>
              <select class="form-select" name="university_id" required>
                ${state.universities.map(u => `
                  <option value="${esc(u.id)}">
                    ${esc(u.name)}
                  </option>
                `).join("")}
              </select>

              <label class="field-label mt-3">
                Department / Course (optional)
              </label>
              <input class="form-control" name="department"
                placeholder="e.g. Computer Science">
            ` : ""}

            <button class="btn btn-primary w-100 mt-4" type="submit">
              ${signup ? "Create account" : "Sign in"}
            </button>

          </form>

          <div class="auth-switch">
            ${signup
              ? `Already have an account? <a href="#" id="switchAuth">Sign in</a>`
              : `Don't have an account? <a href="#" id="switchAuth">Create an account</a>`}
          </div>

          <div class="note">
            <b>CourseVault:</b> Real accounts and resources are stored
            through the backend. University Admin accounts are created
            separately by the system owner.
          </div>

        </div>
      </section>
    </div>
  `;

  document.getElementById("switchAuth").onclick = event => {
    event.preventDefault();
    state.page = signup ? "signin" : "signup";
    render();
  };

  document.getElementById("authForm").onsubmit = authSubmit;
}

// Registration and login API
async function authSubmit(event) {
  event.preventDefault();

  const form = new FormData(event.currentTarget);
  const signup = state.page === "signup";

  try {
    if (signup && form.get("password") !== form.get("confirm")) {
      toast("Passwords do not match.");
      return;
    }

    let result;

    if (signup) {
      result = await api("/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: form.get("name").trim(),
          email: form.get("email").trim(),
          password: form.get("password"),
          role: form.get("role"),
          university_id: form.get("university_id")
        })
      });

      toast(result.message);
      state.page = "signin";
      render();
      return;
    }

    result = await api("/login", {
      method: "POST",
      body: JSON.stringify({
        email: form.get("email").trim(),
        password: form.get("password")
      })
    });

    state.token = result.token;
    state.user = {
      id: result.user.id,
      name: result.user.full_name,
      email: result.user.email,
      role: result.user.role,
      university_id: result.user.university_id,
      university: result.user.university
    };

    sessionStorage.setItem("cvToken", state.token);

    await loadResources();

    state.page = "dashboard";
    toast("Signed in successfully!");
    render();

  } catch (error) {
    toast(error.message);
  }
}

// Page titles
function pageTitle() {
  return ({
    dashboard: "Dashboard",
    search: "Search resources",
    courses: "Browse courses",
    universities: "Browse universities",
    upload: "Upload resources",
    myresources: "My resources"
  })[state.page] || "Dashboard";
}

// Dashboard layout
function shell(content) {
  const teacher = state.user.role === "TEACHER";
  const admin = state.user.role === "UNIVERSITY_ADMIN";

  app.innerHTML = `
    <div>

      <aside class="sidebar">

        <div class="brand">
          <span class="brand-mark">CV</span>CourseVault
        </div>

        <div class="nav-caption">Workspace</div>

        <nav>
          <div class="side-link ${state.page === "dashboard" ? "active" : ""}"
            data-page="dashboard">⌂　Dashboard</div>

          <div class="side-link ${state.page === "universities" ? "active" : ""}"
            data-page="universities">🏛　Universities</div>

          <div class="side-link ${state.page === "courses" ? "active" : ""}"
            data-page="courses">▦　Browse courses</div>

          <div class="side-link ${state.page === "search" ? "active" : ""}"
            data-page="search">⌕　Search resources</div>

          ${admin ? `
            <div class="nav-caption">University Admin tools</div>

            <div class="side-link ${state.page === "upload" ? "active" : ""}"
              data-page="upload">＋　Upload resources</div>

            <div class="side-link ${state.page === "myresources" ? "active" : ""}"
              data-page="myresources">▤　University resources</div>
          ` : ""}
        </nav>

        <div class="sidebar-bottom">
          <div class="user-mini">
            <div class="avatar">${initials(state.user.name)}</div>

            <div>
              <b>${esc(state.user.name)}</b>
              <div class="muted" style="font-size:11px">
                ${admin ? "University Admin" : teacher ? "Teacher" : "Student"}
              </div>
            </div>
          </div>

          <button class="btn-soft w-100 mt-3" id="logout">
            Sign out
          </button>
        </div>

      </aside>

      <main class="main">

        <header class="topbar">
          <div>
            <h1 class="page-title">${pageTitle()}</h1>
            <div class="page-sub">
              Welcome, ${esc(state.user.name)}
            </div>
          </div>

          <span class="pill">
            ${admin ? "UNIVERSITY ADMIN" : teacher ? "TEACHER" : "STUDENT"} ACCOUNT
          </span>
        </header>

        ${content}

      </main>
    </div>
  `;

  document.querySelectorAll("[data-page]").forEach(item => {
    item.onclick = () => {
      state.page = item.dataset.page;
      render();
    };
  });

  document.getElementById("logout").onclick = () => {
    state.user = null;
    state.token = null;
    state.resources = [];
    state.searchResults = [];
    sessionStorage.removeItem("cvToken");
    state.page = "signin";
    render();
  };
}

// Dashboard statistics
function stats() {
  return `
    <div class="stats">

      <div class="stat">
        <small>Total resources</small>
        <strong>${state.resources.length}</strong>
      </div>

      <div class="stat">
        <small>Courses covered</small>
        <strong>${new Set(state.resources.map(r => r.course)).size}</strong>
      </div>

      <div class="stat">
        <small>Total downloads</small>
        <strong>
          ${state.resources.reduce((total, r) =>
            total + (r.download_count || 0), 0)}
        </strong>
      </div>

    </div>
  `;
}

// Resource list
function resourceList(list, explain = false) {
  if (!list.length) {
    return `<div class="empty">No resources found.</div>`;
  }

  return `
    <div class="resource-list">

      ${list.map(r => `
        <article class="resource">

          <div class="file-icon">
            ${esc((r.file_type || "FILE").toUpperCase())}
          </div>

          <div class="resource-info">

            <h3>${esc(r.title)}</h3>
            <p>${esc(r.description)}</p>

            <div class="meta">
              <span>${esc(r.university || "")}</span>
              <span>• ${esc(r.category || "")}</span>
              <span>• ${esc(r.course || "")}</span>
              <span>• ${esc(r.uploaded_at || "")}</span>
              <span>• ${r.download_count || 0} downloads</span>
            </div>

            <div class="mt-2">
              ${(r.tags || []).map(tag =>
                `<span class="tag me-1">${esc(tag)}</span>`
              ).join("")}
            </div>
<div class="rating-section">
  <div class="rating-summary">
    ⭐ Average: ${Number(r.average_rating || 0).toFixed(1)}
    (${r.rating_count || 0} ratings)
  </div>

  ${state.user.role !== "UNIVERSITY_ADMIN" ? `
    <div class="rating-stars">
      ${[1, 2, 3, 4, 5].map(star => `
        <button
          class="star-button ${(r.my_rating || 0) >= star ? "selected" : ""}"
          data-rate="${esc(r.id)}"
          data-value="${star}"
          title="Rate ${star} stars">
          ★
        </button>
      `).join("")}
    </div>
    <div class="rating-message">Click a star to submit your rating.</div>
  ` : ""}
</div>
            ${explain && r.score_breakdown ? `
              <div class="score-details">
                <b>Why this result? Score ${Number(r.score || 0).toFixed(2)}</b>

                ${Object.entries(r.score_breakdown).map(([key, value]) => `
                  <div class="score-line">
                    <span>${esc(key)} contribution</span>
                    <b>${Number(value).toFixed(2)}</b>
                  </div>
                `).join("")}
              </div>
            ` : ""}

          </div>

          <div class="actions">

            ${r.score !== undefined ? `
              <span class="score">${Number(r.score).toFixed(1)}</span>
            ` : ""}

            <button class="btn-soft btn-sm" data-download="${esc(r.id)}">
              ↓ Download
            </button>

            ${state.user.role === "UNIVERSITY_ADMIN" &&
              r.university_id === state.user.university_id ? `
                <button class="btn-soft btn-sm" data-delete="${esc(r.id)}">
                  Delete
                </button>
            ` : ""}

          </div>

        </article>
      `).join("")}

    </div>
  `;
}

// Dashboard
function dashboard() {
  const admin = state.user.role === "UNIVERSITY_ADMIN";
  const visible = admin
    ? state.resources.filter(r => r.university_id === state.user.university_id)
    : state.resources;

  return `
    <div class="welcome">
      <h2>${admin ? "University Admin workspace" : "Your learning space"}</h2>

      <p>
        ${admin
          ? "Manage resources for " + esc(state.user.university) + "."
          : "Explore course resources shared by universities."}
      </p>
    </div>

    ${stats()}

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">
          ${admin ? "University resources" : "Latest course resources"}
        </h2>

        <button class="btn-soft" data-goto="search">
          View all
        </button>
      </div>

      ${resourceList(visible.slice(0, 5))}
    </section>

    ${admin ? `
      <button class="btn btn-primary" data-goto="upload">
        ＋ Upload university resources
      </button>
    ` : ""}
  `;
}

// Search and filtering
function searchPage() {
  const list = filtered();

  return `
    <section class="panel">

      <h2 class="panel-title mb-3">Find learning materials</h2>

      <div class="search-row">
        <input class="form-control" id="q"
          placeholder="Search title, description or tags"
          value="${esc(state.query)}">

        <button class="btn btn-primary" id="goSearch">
          Search
        </button>
      </div>

      <div class="row g-2 mt-2">

        <div class="col-md-4">
          <select class="form-select" id="universityFilter">
            <option>All universities</option>

            ${state.universities.map(u => `
              <option value="${esc(u.id)}"
                ${state.university === u.id ? "selected" : ""}>
                ${esc(u.name)}
              </option>
            `).join("")}
          </select>
        </div>

        <div class="col-md-4">
          <select class="form-select" id="courseFilter">
            <option>All courses</option>
            ${courses.map(c => `
              <option ${state.course === c ? "selected" : ""}>
                ${esc(c)}
              </option>
            `).join("")}
          </select>
        </div>

        <div class="col-md-4">
          <select class="form-select" id="typeFilter">
            <option>All types</option>

            ${["pdf", "pptx", "docx", "zip"].map(t => `
              <option ${state.type === t ? "selected" : ""}>
                ${t}
              </option>
            `).join("")}
          </select>
        </div>

      </div>
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Ranked results</h2>
        <span class="muted">${list.length} result(s)</span>
      </div>

      ${resourceList(list, true)}
    </section>
  `;
}

function filtered() {
  const source = state.query ? state.searchResults : state.resources;

  return source.filter(r =>
    (state.university === "All universities" ||
      r.university_id === state.university) &&
    (state.course === "All courses" || r.course === state.course) &&
    (state.type === "All types" || r.file_type === state.type)
  );
}

// University listing
function universitiesPage() {
  return `
    <section class="panel">

      <h2 class="panel-title mb-3">Explore participating universities</h2>

      <p class="muted">
        Choose a university to view its course materials and shared resources.
      </p>

      <div class="row g-3">

        ${state.universities.map(u => `
          <div class="col-md-6">

            <div class="resource">
              <div class="file-icon">🏛</div>

              <div class="resource-info">
                <h3>${esc(u.name)}</h3>

                <p>
                  ${state.resources.filter(r =>
                    r.university_id === u.id).length} shared resource(s)
                </p>

                <button class="btn-soft btn-sm" data-university="${esc(u.id)}">
                  View resources
                </button>
              </div>

            </div>
          </div>
        `).join("")}

      </div>
    </section>
  `;
}

// Course listing
function coursesPage() {
  return `
    <section class="panel">

      <h2 class="panel-title mb-3">Browse by course</h2>

      <div class="row g-3">

        ${courses.map(course => `
          <div class="col-md-6">

            <div class="resource">
              <div class="file-icon">📚</div>

              <div class="resource-info">
                <h3>${esc(course)}</h3>

                <p>
                  ${state.resources.filter(r =>
                    r.course === course).length} resource(s)
                </p>

                <button class="btn-soft btn-sm" data-course="${esc(course)}">
                  View resources
                </button>
              </div>

            </div>
          </div>
        `).join("")}

      </div>
    </section>
  `;
}

// Admin upload screen
function uploadPage() {
  if (state.user.role !== "UNIVERSITY_ADMIN") {
    return `
      <section class="panel">
        <h2 class="panel-title">Access restricted</h2>
        <p class="muted">Only University Admins can upload resources.</p>
      </section>
    `;
  }

  return `
    <section class="panel">

      <div class="panel-head">
        <h2 class="panel-title">Upload university resources</h2>
        <span class="muted small">Multiple files supported</span>
      </div>

      <form id="uploadForm">

        <div class="upload-grid">

          <div class="full">
            <label class="field-label">Resource title *</label>
            <input class="form-control" name="title" required
              placeholder="Enter resource title">
          </div>

          <div class="full">
            <label class="field-label">Description</label>
            <textarea class="form-control" name="description"
              rows="3" placeholder="Describe the resources"></textarea>
          </div>

          <div class="full">
            <label class="field-label">University</label>
            <input class="form-control"
              value="${esc(state.user.university)}" disabled>
          </div>

          <div>
            <label class="field-label">Course *</label>
            <select class="form-select" name="course" required>
              ${courses.map(c => `
                <option>${esc(c)}</option>
              `).join("")}
            </select>
          </div>

          <div>
            <label class="field-label">Resource category *</label>

            <select class="form-select" name="category" required>
              ${[
                "Question Paper",
                "Assignment",
                "Notes",
                "Lab Manual",
                "Syllabus",
                "Timetable",
                "College Circular",
                "Study Material",
                "Other"
              ].map(c => `<option>${c}</option>`).join("")}
            </select>
          </div>

          <div class="full">
            <label class="field-label">Tags (comma separated)</label>
            <input class="form-control" name="tags"
              placeholder="DBMS, Unit 1, Notes">
          </div>

          <div class="full">
            <label class="field-label">Select files *</label>

            <div class="drop">
              <input class="form-control" type="file"
                name="files" multiple required
                accept=".pdf,.pptx,.docx,.zip">

              <div class="small-help">
                Allowed formats: PDF, PPTX, DOCX, ZIP.
                Maximum 50 MB per file.
              </div>
            </div>
          </div>

        </div>

        <button class="btn btn-primary mt-4" type="submit">
          ＋ Upload selected resources
        </button>

      </form>
    </section>
  `;
}

// Admin resource management
function myResources() {
  if (state.user.role !== "UNIVERSITY_ADMIN") {
    return `
      <section class="panel">
        <h2 class="panel-title">Access restricted</h2>
      </section>
    `;
  }

  const list = state.resources.filter(r =>
    r.university_id === state.user.university_id
  );

  return `
    <section class="panel">

      <div class="panel-head">
        <h2 class="panel-title">University resources (${list.length})</h2>

        <button class="btn btn-primary btn-sm" data-goto="upload">
          ＋ Add more
        </button>
      </div>

      ${resourceList(list)}
    </section>
  `;
}

// Render page
function render() {
  if (!state.user) {
    renderAuth();
    return;
  }

  let content;

  switch (state.page) {
    case "dashboard":
      content = dashboard();
      break;
    case "search":
      content = searchPage();
      break;
    case "courses":
      content = coursesPage();
      break;
    case "universities":
      content = universitiesPage();
      break;
    case "upload":
      content = uploadPage();
      break;
    case "myresources":
      content = myResources();
      break;
    default:
      content = dashboard();
  }

  shell(content);
  bind();
}

// Bind page events
function bind() {
  document.querySelectorAll("[data-goto]").forEach(button => {
    button.onclick = () => {
      state.page = button.dataset.goto;
      render();
    };
  });

  document.querySelectorAll("[data-course]").forEach(button => {
    button.onclick = () => {
      state.course = button.dataset.course;
      state.query = "";
      state.page = "search";
      render();
    };
  });

  document.querySelectorAll("[data-university]").forEach(button => {
    button.onclick = () => {
      state.university = button.dataset.university;
      state.query = "";
      state.page = "search";
      render();
    };
  });

  document.querySelectorAll("[data-download]").forEach(button => {
    button.onclick = () => {
      const id = button.dataset.download;
      window.open(`${API_BASE}/download/${encodeURIComponent(id)}`, "_blank");
    };
  });
  // Submit resource rating
document.querySelectorAll("[data-rate]").forEach(button => {
  button.onclick = async () => {
    const resourceId = button.dataset.rate;
    const ratingValue = Number(button.dataset.value);

    try {
      const result = await api(
        `/resource/${encodeURIComponent(resourceId)}/rating`,
        {
          method: "POST",
          body: JSON.stringify({
            rating: ratingValue
          })
        }
      );

      // Update rating details in the frontend
      [state.resources, state.searchResults].forEach(list => {
        const resource = list.find(r => r.id === resourceId);

        if (resource) {
          resource.average_rating = result.average_rating;
          resource.rating_count = result.rating_count;
          resource.my_rating = ratingValue;
        }
      });

      toast("Your rating has been submitted!");
      render();

    } catch (error) {
      toast(error.message);
    }
  };
});

  document.querySelectorAll("[data-delete]").forEach(button => {
    button.onclick = async () => {
      if (!confirm("Are you sure you want to delete this resource?")) return;

      try {
        await api(`/resource/${encodeURIComponent(button.dataset.delete)}`, {
          method: "DELETE"
        });

        await loadResources();
        toast("Resource deleted successfully.");
        render();

      } catch (error) {
        toast(error.message);
      }
    };
  });

  const searchButton = document.getElementById("goSearch");

  if (searchButton) {
    searchButton.onclick = async () => {
      state.query = document.getElementById("q").value.trim();
      state.university = document.getElementById("universityFilter").value;
      state.course = document.getElementById("courseFilter").value;
      state.type = document.getElementById("typeFilter").value;

      try {
        if (state.query) {
          const data = await api(
            `/search?q=${encodeURIComponent(state.query)}`
          );

          state.searchResults = (data.results || []).map(normalizeResource);
        } else {
          state.searchResults = [];
        }

        render();

      } catch (error) {
        toast(error.message);
      }
    };
  }

  const uploadForm = document.getElementById("uploadForm");

  if (uploadForm) {
    uploadForm.onsubmit = addResources;
  }
}

// Actual file upload
async function addResources(event) {
  event.preventDefault();

  if (state.user.role !== "UNIVERSITY_ADMIN") {
    toast("Only University Admins can upload resources.");
    return;
  }

  const form = event.currentTarget;
  const files = [...form.elements.files.files];

  if (!files.length) {
    toast("Please select at least one file.");
    return;
  }

  const invalid = files.find(file => file.size > 50 * 1024 * 1024);

  if (invalid) {
    toast(invalid.name + " exceeds 50 MB.");
    return;
  }

  const formData = new FormData(form);

  try {
    const result = await api("/upload", {
      method: "POST",
      body: formData
    });

    await loadResources();

    toast(result.message);
    state.page = "myresources";
    render();

  } catch (error) {
    toast(error.message);
  }
}

// Start application
async function startApp() {
  try {
    await loadUniversities();
    render();
  } catch (error) {
    app.innerHTML = `
      <div class="auth-panel">
        <div class="auth-card">
          <h2>CourseVault connection problem</h2>
          <p class="muted">${esc(error.message)}</p>
          <button class="btn btn-primary" onclick="location.reload()">
            Retry connection
          </button>
        </div>
      </div>
    `;
  }
}

startApp();
