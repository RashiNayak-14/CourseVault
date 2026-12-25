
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

let dashboardRefreshTimer = null;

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

    state.resources = (data.resources || []).map(normalizeResource);

    console.log("Resources loaded:", state.resources);
  } catch (error) {
    console.error("Error loading resources:", error);
    alert("Unable to load resources: " + error.message);
  }
}

// Convert backend resource into frontend display format
function normalizeResource(resource) {
  const hasFile =
    resource.has_file === true ||
    Boolean(resource.stored_filename || resource.original_filename);

  return {
    ...resource,
    id: resource.id,
    uploaded_at: resource.created_at
      ? new Date(resource.created_at).toLocaleDateString()
      : "",
    download_count: Number(resource.downloads || 0),
    file_type: (resource.file_type || "FILE").toLowerCase(),
    has_file: hasFile,
    youtube_url: resource.youtube_url || "",
    breakdown: resource.score_breakdown || {},
    score_breakdown: resource.score_breakdown || {}
  };
}

// Check whether a resource has a YouTube link
function hasYoutubeLink(resource) {
  return Boolean(resource.youtube_url);
}

// Check whether a resource has a downloadable file
function hasDownloadableFile(resource) {
  return resource.has_file === true ||
    Boolean(resource.stored_filename || resource.original_filename);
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

    await loadUniversities();
    await loadResources();

    state.page = "dashboard";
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
      ${list.map(r => {
        const hasFile = hasDownloadableFile(r);
        const hasVideo = hasYoutubeLink(r);

        return `
          <article class="resource">
            <div class="file-icon">
              ${esc((r.file_type || "FILE").toUpperCase())}
            </div>

            <div class="resource-info">
              <h3>${esc(r.title)}</h3>
              <p>${esc(r.description || "")}</p>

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

              ${hasVideo ? `
                <div class="mt-3">
                  <a
                    class="btn-soft btn-sm"
                    href="${esc(r.youtube_url)}"
                    target="_blank"
                    rel="noopener noreferrer">
                    ▶ Watch Video
                  </a>
                </div>
              ` : ""}

              <div class="rating-section">
                <div class="rating-summary">
                  ⭐ Rating: ${Number(r.average_rating || 0).toFixed(1)}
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

             

            

              ${hasFile ? `
                <button class="btn-soft btn-sm" data-download="${esc(r.id)}">
                  ↓ Download
                </button>
              ` : ""}

              ${state.user.role === "UNIVERSITY_ADMIN" &&
                String(r.university_id) === String(state.user.university_id) ? `
                  <button class="btn-danger btn-sm" data-delete="${esc(r.id)}">
                    Delete
                  </button>
              ` : ""}
            </div>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

// Role-based smart campus dashboard
function dashboard() {
  const role = state.user.role;
  const admin = role === "UNIVERSITY_ADMIN";
  const teacher = role === "TEACHER";
  const firstName = (state.user.name || "User").trim().split(/\s+/)[0];

  const visible = admin
    ? state.resources.filter(r =>
        String(r.university_id) === String(state.user.university_id)
      )
    : state.resources;

  const sorted = [...visible].sort((a, b) =>
    new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );

  const totalResources = visible.length;
  const totalCourses = new Set(
    visible.map(r => r.course).filter(Boolean)
  ).size;

  const totalDownloads = visible.reduce(
    (sum, r) => sum + Number(r.download_count || 0), 0
  );

  const totalRatings = visible.reduce(
    (sum, r) => sum + Number(r.rating_count || 0), 0
  );

  const rated = visible.filter(r => Number(r.rating_count || 0) > 0);

  const averageRating = totalRatings
    ? (
        rated.reduce(
          (sum, r) =>
            sum + Number(r.average_rating || 0) * Number(r.rating_count || 0),
          0
        ) / totalRatings
      ).toFixed(1)
    : "—";

  const recent = sorted.slice(0, 5);
  const universityName = state.user.university || "Your University";

  const config = admin
    ? {
        role: "UNIVERSITY ADMINISTRATOR",
        greeting: "Your university, organised.",
        description: "Manage academic resources, monitor repository activity and keep your institution's learning materials accessible.",
        primary: "Upload resources",
        primaryPage: "upload",
        secondary: "Manage library",
        secondaryPage: "myresources",
        activity: "University resource activity"
      }
    : teacher
    ? {
        role: "FACULTY WORKSPACE",
        greeting: "Everything for your classroom.",
        description: "Explore academic material, discover course resources and contribute ratings to improve resource quality.",
        primary: "Explore library",
        primaryPage: "search",
        secondary: "Browse courses",
        secondaryPage: "courses",
        activity: "Recently shared resources"
      }
    : {
        role: "STUDENT CAMPUS PORTAL",
        greeting: "Your next chapter starts here.",
        description: "Discover university notes, previous question papers, assignments and learning materials — all in one academic space.",
        primary: "Explore resources",
        primaryPage: "search",
        secondary: "Explore courses",
        secondaryPage: "courses",
        activity: "Recently added to your library"
      };

  const metrics = admin
    ? [
        ["Resource library", totalResources, "Available university materials", "▤"],
        ["Courses covered", totalCourses, "Courses with shared materials", "▦"],
        ["Total downloads", totalDownloads, "Recorded resource downloads", "↓"],
        ["Average rating", averageRating, `${totalRatings} submitted ratings`, "★"]
      ]
    : teacher
    ? [
        ["Available resources", totalResources, "Materials across CourseVault", "▤"],
        ["Courses covered", totalCourses, "Courses with shared materials", "▦"],
        ["Total downloads", totalDownloads, "Recorded resource downloads", "↓"],
        ["Average rating", averageRating, `${totalRatings} submitted ratings`, "★"]
      ]
    : [
        ["Learning resources", totalResources, "Notes, papers and materials", "▤"],
        ["Courses available", totalCourses, "Subjects with shared resources", "▦"],
        ["Universities", state.universities.length, "Institutions on the platform", "⌂"],
        ["Total downloads", totalDownloads, "Downloads across the library", "↓"]
      ];

  const shortcuts = admin
    ? [
        ["01", "＋", "Upload materials", "Share academic files with your university", "upload"],
        ["02", "▤", "Manage resources", "Organise your university library", "myresources"],
        ["03", "⌕", "Explore library", "Search academic resources", "search"]
      ]
    : [
        ["01", "⌕", "Find resources", "Search notes and question papers", "search"],
        ["02", "▦", "Browse courses", "Discover materials by subject", "courses"],
        ["03", "⌂", "Universities", "Explore institutional collections", "universities"]
      ];

  const userInitials = (state.user.name || "U")
    .split(/\s+/)
    .map(part => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const time = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });

  return `
    <div class="cv-next-dashboard">

      <section class="cv-next-intro">
        <div>
          <span class="cv-next-label">${config.role}</span>
          <h1>Good to see you, ${esc(firstName)} <span>✦</span></h1>
          <p>${esc(universityName)} · Your academic workspace</p>
        </div>

        <div class="cv-next-profile">
          <div class="cv-next-avatar">${esc(userInitials)}</div>
          <div>
            <strong>${esc(firstName)}</strong>
            <small>${admin ? "University Admin" : teacher ? "Faculty Member" : "Student"}</small>
          </div>
        </div>
      </section>

      <section class="cv-next-hero">
        <div class="cv-next-hero-content">
          <span class="cv-next-overline">THE COURSEVAULT EXPERIENCE</span>
          <h2>${config.greeting}</h2>
          <p>${config.description}</p>

          <div class="cv-next-buttons">
            <button class="cv-next-button" data-goto="${config.primaryPage}">
              ${config.primary} <span>↗</span>
            </button>
            <button class="cv-next-outline" data-goto="${config.secondaryPage}">
              ${config.secondary}
            </button>
          </div>
        </div>

        <div class="cv-next-hero-visual" aria-hidden="true">
          <div class="cv-next-circle cv-next-circle-one"></div>
          <div class="cv-next-circle cv-next-circle-two"></div>
          <div class="cv-next-book">
            <span>CV.</span>
            <small>LEARN<br>DISCOVER<br>GROW</small>
          </div>
          <div class="cv-next-floating">ACADEMIC<br>EXCELLENCE</div>
        </div>

        <span class="cv-next-hero-caption">01 — YOUR CAMPUS SPACE</span>
      </section>

      <section class="cv-next-section">
        <div class="cv-next-heading">
          <div>
            <span class="cv-next-label">AT A GLANCE</span>
            <h2>Your academic overview</h2>
            <p>A live overview of the information currently available.</p>
          </div>

          <button id="refreshDashboard" class="cv-next-refresh">
            ↻ Refresh data
          </button>
        </div>

        <div class="cv-next-stats">
          ${metrics.map((m, i) => `
            <article class="cv-next-stat">
              <div class="cv-next-stat-top">
                <span>0${i + 1}</span>
                <b>${m[3]}</b>
              </div>
              <strong>${m[1]}</strong>
              <h3>${m[0]}</h3>
              <small>${m[2]}</small>
            </article>
          `).join("")}
        </div>
      </section>

      <section class="cv-next-section">
        <div class="cv-next-heading">
          <div>
            <span class="cv-next-label">YOUR WORKSPACE</span>
            <h2>Where would you like to go?</h2>
            <p>Quick access to your most-used academic sections.</p>
          </div>
        </div>

        <div class="cv-next-shortcuts">
          ${shortcuts.map(item => `
            <button class="cv-next-shortcut" data-goto="${item[4]}">
              <span class="cv-next-shortcut-top">
                <small>${item[0]} / CAMPUS</small>
                <b>${item[1]}</b>
              </span>
              <strong>${item[2]}</strong>
              <span class="cv-next-shortcut-description">${item[3]}</span>
              <span class="cv-next-shortcut-arrow">Explore ↗</span>
            </button>
          `).join("")}
        </div>
      </section>

      <section class="cv-next-bottom">

        <div class="cv-next-activity">
          <div class="cv-next-heading">
            <div>
              <span class="cv-next-label">LIBRARY UPDATES</span>
              <h2>${config.activity}</h2>
            </div>
            <button class="cv-next-text-button" data-goto="${admin ? "myresources" : "search"}">
              View all ↗
            </button>
          </div>

          ${recent.length ? `
            <div class="cv-next-resource-list">
              ${recent.map(r => `
                <article class="cv-next-resource">
                  <div class="cv-next-file">
                    ${esc((r.file_type || "FILE").toUpperCase())}
                  </div>
                  <div class="cv-next-resource-info">
                    <strong>${esc(r.title || "Untitled resource")}</strong>
                    <small>
                      ${esc(r.course || "General")}
                      ·
                      ${esc(r.category || "Resource")}
                    </small>
                  </div>
                  <div class="cv-next-downloads">
                    <strong>${Number(r.download_count || 0)}</strong>
                    <small>Downloads</small>
                  </div>
                </article>
              `).join("")}
            </div>
          ` : `
            <div class="cv-next-empty">
              <span>▤</span>
              <strong>Your library is waiting.</strong>
              <p>Academic resources will appear here when they are uploaded.</p>
            </div>
          `}
        </div>

        <aside class="cv-next-status">
          <span class="cv-next-label">PLATFORM INFORMATION</span>
          <h2>Campus overview</h2>

          <div class="cv-next-status-item">
            <span class="cv-next-status-icon">✓</span>
            <div>
              <strong>Account session</strong>
              <small>Your account is signed in.</small>
            </div>
            <b>Active</b>
          </div>

          <div class="cv-next-status-item">
            <span class="cv-next-status-icon">▤</span>
            <div>
              <strong>Resource library</strong>
              <small>${totalResources} resources loaded.</small>
            </div>
            <b>Loaded</b>
          </div>

          <div class="cv-next-status-item">
            <span class="cv-next-status-icon">⌂</span>
            <div>
              <strong>Academic network</strong>
              <small>${state.universities.length} institutions listed.</small>
            </div>
            <b>Ready</b>
          </div>

          <div class="cv-next-status-note">
            <strong>YOUR CAMPUS, YOUR RESOURCES.</strong>
            <p>One organised space for academic discovery and knowledge sharing.</p>
          </div>
        </aside>

      </section>

      <footer class="cv-next-footer">
        <strong>COURSEVAULT.</strong>
        <span>UNIVERSITY RESOURCE ECOSYSTEM</span>
        <small>Last displayed refresh: ${time}</small>
      </footer>

    </div>
  `;
}

// Search and filtering
function searchPage() {
  const list = filtered();

  return `
    <div class="uni-page cv-search-page">
      <section class="cv-library-hero">
        <div class="cv-library-copy">
          <span class="cv-eyebrow"><span class="cv-eyebrow-dot"></span> COURSEVAULT DIGITAL LIBRARY</span>
          <h2>Your next <em>big idea</em><br>starts here.</h2>
          <p>Explore trusted notes, question papers, assignments and learning materials shared by your academic community.</p>
          <div class="cv-library-proof">
            <span><b>${state.resources.length}</b> learning resources</span>
            <i></i>
            <span><b>${state.universities.length}</b> institutions</span>
          </div>
        </div>
        <div class="cv-library-art" aria-hidden="true">
          <div class="cv-orbit cv-orbit-one"></div>
          <div class="cv-orbit cv-orbit-two"></div>
          <div class="cv-book cv-book-back"><span>✦</span><small>LEARN</small></div>
          <div class="cv-book cv-book-front"><span>CV</span><small>YOUR LIBRARY</small></div>
          <div class="cv-float-chip cv-chip-top">✧ Learn something new</div>
          <div class="cv-float-chip cv-chip-bottom">↗ Knowledge, organised</div>
        </div>
        <div class="cv-hero-index">02 <span>/</span> LIBRARY</div>
      </section>

      <section class="cv-search-card">
        <div class="cv-search-card-head">
          <div>
            <span class="cv-section-eyebrow">FIND YOUR NEXT RESOURCE</span>
            <h3>What are you looking for?</h3>
            <p>Search by title, topic, course or narrow it down with filters.</p>
          </div>
          <div class="cv-result-counter"><strong>${list.length}</strong><span>RESULTS<br>AVAILABLE</span></div>
        </div>

        <div class="cv-search-main-field">
          <span class="cv-search-glass">⌕</span>
          <input id="q" type="text"
            placeholder="Try “Database Management”, “Java notes”..."
            value="${esc(state.query)}">
          <button class="cv-search-submit" id="goSearch">Search resources <span>→</span></button>
        </div>

        <div class="cv-filter-divider"><span>REFINE YOUR SEARCH</span></div>
        <div class="cv-filter-grid">
          <div class="uni-filter-field">
            <label for="universityFilter">UNIVERSITY</label>
            <select id="universityFilter" class="form-select">
              <option value="All universities">All universities</option>
              ${state.universities.map(u => `
                <option value="${esc(u.id)}" ${state.university === u.id ? "selected" : ""}>${esc(u.name)}</option>
              `).join("")}
            </select>
          </div>
          <div class="uni-filter-field">
            <label for="courseFilter">COURSE / SUBJECT</label>
            <select id="courseFilter" class="form-select">
              <option value="All courses">All courses</option>
              ${courses.map(c => `
                <option value="${esc(c)}" ${state.course === c ? "selected" : ""}>${esc(c)}</option>
              `).join("")}
            </select>
          </div>
          <div class="uni-filter-field">
            <label for="typeFilter">RESOURCE FORMAT</label>
            <select id="typeFilter" class="form-select">
              <option value="All types">All resource types</option>
              ${[
                ["pdf", "PDF"],
                ["pptx", "PPTX"],
                ["docx", "DOCX"],
                ["zip", "ZIP"],
                ["youtube", "YouTube Video"]
              ].map(([value, label]) => `
                <option value="${value}" ${state.type === value ? "selected" : ""}>${label}</option>
              `).join("")}
            </select>
          </div>
          <button class="cv-clear-filters" id="resetSearchBtn" type="button">↺ <span>Clear filters</span></button>
        </div>
      </section>

      <section class="uni-results-section cv-library-results">
        <div class="cv-results-heading">
          <div>
            <span class="cv-section-eyebrow">CURATED FOR YOUR LEARNING</span>
            <h2>Explore the collection<span>.</span></h2>
          </div>
          <span class="cv-results-total">${list.length} ${list.length === 1 ? "RESOURCE" : "RESOURCES"} FOUND</span>
        </div>
        ${list.length
          ? resourceList(list, true)
          : `<div class="uni-empty-state">
              <span class="uni-empty-icon">⌕</span>
              <h3>No resources found</h3>
              <p>Try changing your search words or adjusting the filters.</p>
            </div>`}
      </section>
    </div>
  `;
}

function filtered() {
  const source = state.query ? state.searchResults : state.resources;

  return source.filter(r => {
    const typeMatches =
      state.type === "All types" ||
      (state.type === "youtube"
        ? hasYoutubeLink(r)
        : String(r.file_type || "").toLowerCase() ===
          String(state.type).toLowerCase());

    return (
      (state.university === "All universities" ||
        String(r.university_id) === String(state.university)) &&
      (state.course === "All courses" || r.course === state.course) &&
      typeMatches
    );
  });
}

// University listing
function universitiesPage() {
  const totalResources = state.resources.length;
  const activeUniversities = state.universities.filter(u =>
    state.resources.some(r => String(r.university_id) === String(u.id))
  ).length;

  return `
    <div class="uni-page cv-directory-page">
      <section class="cv-directory-hero cv-university-hero">
        <div class="cv-directory-hero-copy">
          <span class="cv-directory-eyebrow"><i></i> THE COURSEVAULT NETWORK</span>
          <h2>Knowledge grows<br>when <em>we share.</em></h2>
          <p>Discover the institutions building a more connected academic community. Explore their shared resources and find what helps you move forward.</p>
          <a class="cv-directory-hero-link" href="#cv-institution-directory">Explore institutions <span>↘</span></a>
        </div>
        <div class="cv-directory-visual" aria-hidden="true">
          <div class="cv-globe-ring ring-a"></div><div class="cv-globe-ring ring-b"></div>
          <div class="cv-globe"> <span>CV</span><small>CONNECTED<br>BY KNOWLEDGE</small></div>
          <div class="cv-orbit-dot dot-a"></div><div class="cv-orbit-dot dot-b"></div>
          <div class="cv-glass-note note-a">✦ Shared learning</div>
          <div class="cv-glass-note note-b">↗ One community</div>
        </div>
        <span class="cv-directory-hero-index">03 <b>/</b> INSTITUTIONS</span>
      </section>

      <section class="cv-network-stats">
        <article><span class="cv-network-stat-icon">⌂</span><div><strong>${state.universities.length}</strong><small>PARTICIPATING INSTITUTIONS</small></div></article>
        <article><span class="cv-network-stat-icon">▤</span><div><strong>${totalResources}</strong><small>SHARED LEARNING RESOURCES</small></div></article>
        <article><span class="cv-network-stat-icon">✧</span><div><strong>${activeUniversities}</strong><small>INSTITUTIONS WITH RESOURCES</small></div></article>
      </section>

      <section class="cv-directory-intro" id="cv-institution-directory">
        <div><span class="cv-directory-label">FIND YOUR CAMPUS</span><h2>Explore the network<span>.</span></h2><p>Choose an institution to discover the academic material shared by its community.</p></div>
        <span class="cv-directory-count">${state.universities.length} INSTITUTIONS <b>↘</b></span>
      </section>

      <section class="cv-university-grid">
        ${state.universities.map((u, index) => {
          const count = state.resources.filter(r => String(r.university_id) === String(u.id)).length;
          const initials = String(u.name).split(/\s+/).filter(Boolean).slice(0,2).map(x => x[0]).join("").toUpperCase();
          const palettes = ["lavender","rose","blue","mint"];
          return `
            <article class="cv-university-card">
              <div class="cv-university-card-top">
                <span class="cv-university-monogram ${palettes[index % palettes.length]}">${esc(initials)}</span>
                <span class="cv-university-index">CAMPUS ${String(index + 1).padStart(2,"0")}</span>
                <span class="cv-university-arrow">↗</span>
              </div>
              <div class="cv-university-card-body">
                <span class="cv-directory-label">ACADEMIC INSTITUTION</span>
                <h3>${esc(u.name)}</h3>
                <p>Explore notes, assignments and study materials shared by this institution.</p>
              </div>
              <div class="cv-university-card-foot">
                <span><b>${count}</b> ${count === 1 ? "resource" : "resources"} available</span>
                <button class="uni-institution-link cv-university-open" data-university="${esc(u.id)}">Explore resources <span>→</span></button>
              </div>
            </article>
          `;
        }).join("")}
      </section>
    </div>
  `;
}

// Course listing
function coursesPage() {
  const total = courses.length;
  return `
    <div class="uni-page cv-directory-page">
      <section class="cv-directory-hero cv-course-hero">
        <div class="cv-directory-hero-copy">
          <span class="cv-directory-eyebrow"><i></i> YOUR ACADEMIC CATALOGUE</span>
          <h2>Find your focus.<br><em>Learn without limits.</em></h2>
          <p>Explore subjects and discover useful academic resources, all organised in one place for easier learning.</p>
          <span class="cv-course-hero-tag">✧ A better way to study</span>
        </div>
        <div class="cv-course-visual" aria-hidden="true">
          <div class="cv-course-orbit"></div><div class="cv-course-tile tile-one">Aa<small>THEORY</small></div>
          <div class="cv-course-tile tile-two">⌘<small>PRACTICE</small></div><div class="cv-course-tile tile-three">✧<small>IDEAS</small></div>
          <div class="cv-course-spark">✦</div>
        </div>
        <span class="cv-directory-hero-index">04 <b>/</b> COURSES</span>
      </section>
      <section class="cv-network-stats cv-course-stats">
        <article><span class="cv-network-stat-icon">▤</span><div><strong>${total}</strong><small>ACADEMIC SUBJECTS</small></div></article>
        <article><span class="cv-network-stat-icon">◫</span><div><strong>${state.resources.length}</strong><small>AVAILABLE RESOURCES</small></div></article>
        <article><span class="cv-network-stat-icon">✧</span><div><strong>01</strong><small>PLACE TO START LEARNING</small></div></article>
      </section>
      <section class="cv-directory-intro">
        <div><span class="cv-directory-label">BROWSE BY SUBJECT</span><h2>Choose a discipline<span>.</span></h2><p>Pick a subject to see the notes and learning materials available for it.</p></div>
        <span class="cv-directory-count">${total} SUBJECTS <b>↘</b></span>
      </section>
      <section class="cv-subject-grid">
        ${courses.map((course,index) => {
          const count = state.resources.filter(r => r.course === course).length;
          const symbols = ["⌘","▤","◈","⌁","✳","∑"];
          return `<article class="cv-subject-card">
            <div class="cv-subject-card-top"><span class="cv-subject-symbol">${symbols[index % symbols.length]}</span><span class="cv-subject-number">${String(index+1).padStart(2,"0")}</span></div>
            <h3>${esc(course)}</h3><p>Study resources and materials for this subject.</p>
            <div class="cv-subject-card-foot"><span><b>${count}</b> ${count === 1 ? "resource" : "resources"}</span>
            <button class="uni-institution-link cv-university-open" data-course="${esc(course)}">Explore subject <span>→</span></button></div>
          </article>`;
        }).join("")}
      </section>
    </div>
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
        <span class="muted small">Files and YouTube videos supported</span>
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
            <label class="field-label">Upload files (optional)</label>
            <div class="drop">
              <input class="form-control" type="file"
                name="files" multiple
                accept=".pdf,.pptx,.docx,.zip">

              <div class="small-help">
                Allowed formats: PDF, PPTX, DOCX, ZIP.
                Maximum 50 MB per file.
              </div>
            </div>
          </div>

          <div class="full">
            <label class="field-label">YouTube video link (optional)</label>
            <input class="form-control" type="url"
              name="youtube_url"
              placeholder="https://www.youtube.com/watch?v=...">

            <div class="small-help">
              Paste a YouTube lecture or tutorial link.
              You can add a video with files or separately.
            </div>
          </div>

        </div>

        <button class="btn btn-primary mt-4" type="submit">
          ＋ Upload resource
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
    String(r.university_id) === String(state.user.university_id)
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

// Connect buttons, forms and backend actions
function bind() {

  if (dashboardRefreshTimer) {
    clearInterval(dashboardRefreshTimer);
    dashboardRefreshTimer = null;
  }

  // Dashboard navigation buttons
  document.querySelectorAll("[data-goto]").forEach(button => {
    button.addEventListener("click", () => {
      state.page = button.dataset.goto;
      render();
    });
  });

  // Automatic dashboard refresh every 60 seconds
  if (state.page === "dashboard") {
    dashboardRefreshTimer = setInterval(async () => {
      if (!state.user || state.page !== "dashboard") {
        clearInterval(dashboardRefreshTimer);
        dashboardRefreshTimer = null;
        return;
      }

      await loadResources();

      if (state.user && state.page === "dashboard") {
        render();
      }
    }, 60000);
  }

  // Manual dashboard refresh
  const refreshButton = document.getElementById("refreshDashboard");

  if (refreshButton) {
    refreshButton.addEventListener("click", async () => {
      refreshButton.disabled = true;
      refreshButton.textContent = "Refreshing...";

      await loadResources();

      toast("Dashboard data refreshed.");
      render();
    });
  }

  // Search resources using backend ranking API
  const searchButton = document.getElementById("goSearch");

  if (searchButton) {
    searchButton.addEventListener("click", async () => {
      const input = document.getElementById("q");

      state.query = input ? input.value.trim() : "";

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
    });
  }

  // Search when Enter is pressed
  const searchInput = document.getElementById("q");

  if (searchInput) {
    searchInput.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();

        const button = document.getElementById("goSearch");
        if (button) button.click();
      }
    });
  }

  // University filter
  const universityFilter = document.getElementById("universityFilter");

  if (universityFilter) {
    universityFilter.addEventListener("change", event => {
      state.university = event.target.value;
      render();
    });
  }

  // Course filter
  const courseFilter = document.getElementById("courseFilter");

  if (courseFilter) {
    courseFilter.addEventListener("change", event => {
      state.course = event.target.value;
      render();
    });
  }

  // Resource type filter
  const typeFilter = document.getElementById("typeFilter");

  if (typeFilter) {
    typeFilter.addEventListener("change", event => {
      state.type = event.target.value;
      render();
    });
  }

  // Clear search and filters
  const resetButton = document.getElementById("resetSearchBtn");

  if (resetButton) {
    resetButton.addEventListener("click", () => {
      state.query = "";
      state.university = "All universities";
      state.course = "All courses";
      state.type = "All types";
      state.searchResults = [];

      render();
    });
  }

  // Open resources belonging to a selected university
  document.querySelectorAll("[data-university]").forEach(button => {
    button.addEventListener("click", () => {
      state.university = button.dataset.university;
      state.course = "All courses";
      state.type = "All types";
      state.query = "";
      state.searchResults = [];
      state.page = "search";

      render();
    });
  });

  // Open resources belonging to a selected course
  document.querySelectorAll("[data-course]").forEach(button => {
    button.addEventListener("click", () => {
      state.course = button.dataset.course;
      state.university = "All universities";
      state.type = "All types";
      state.query = "";
      state.searchResults = [];
      state.page = "search";

      render();
    });
  });

  // Submit student or teacher ratings
  document.querySelectorAll("[data-rate]").forEach(button => {
    button.addEventListener("click", async () => {
      const resourceId = button.dataset.rate;
      const ratingValue = Number(button.dataset.value);

      try {
        const result = await api(
          `/resource/${resourceId}/rating`,
          {
            method: "POST",
            body: JSON.stringify({
              rating: ratingValue
            })
          }
        );

        [state.resources, state.searchResults].forEach(list => {
          const resource = list.find(r =>
            String(r.id) === String(resourceId)
          );

          if (resource) {
            resource.average_rating = result.average_rating;
            resource.rating_count = result.rating_count;
            resource.my_rating = ratingValue;
          }
        });

        toast("Your rating has been submitted.");
        render();

      } catch (error) {
        toast(error.message);
      }
    });
  });

  // Download resource files
  document.querySelectorAll("[data-download]").forEach(button => {
    button.addEventListener("click", async () => {
      const resourceId = button.dataset.download;

      try {
        button.disabled = true;
        button.textContent = "Downloading...";

        const response = await fetch(
          `${API_BASE}/download/${resourceId}`,
          {
            method: "GET",
            headers: state.token
              ? {
                  Authorization: `Bearer ${state.token}`
                }
              : {}
          }
        );

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(
            errorData.message || "Unable to download this resource."
          );
        }

        const fileBlob = await response.blob();
        const fileUrl = URL.createObjectURL(fileBlob);

        const resource = [
          ...state.resources,
          ...state.searchResults
        ].find(item => String(item.id) === String(resourceId));

        const filename = resource
          ? resource.original_filename
          : "CourseVault-resource";

        const link = document.createElement("a");
        link.href = fileUrl;
        link.download = filename || "CourseVault-resource";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(fileUrl);

        await loadResources();

        toast("Download started successfully.");
        render();

      } catch (error) {
        toast(error.message);
        button.disabled = false;
        button.textContent = "↓ Download";
      }
    });
  });

  // Admin: delete a university resource
  document.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", async () => {
      const resourceId = button.dataset.delete;

      const confirmed = confirm(
        "Are you sure you want to delete this resource?"
      );

      if (!confirmed) return;

      try {
        button.disabled = true;

        await api(`/resource/${resourceId}`, {
          method: "DELETE"
        });

        await loadResources();

        toast("Resource deleted successfully.");
        render();

      } catch (error) {
        toast(error.message);
        button.disabled = false;
      }
    });
  });

  // Admin: upload files, YouTube links, or both
  const uploadForm = document.getElementById("uploadForm");

  if (uploadForm) {
    uploadForm.addEventListener("submit", async event => {
      event.preventDefault();

      const submitButton = uploadForm.querySelector(
        'button[type="submit"]'
      );

      try {
        const formData = new FormData(uploadForm);

        const selectedFiles = formData.getAll("files")
          .filter(file => file instanceof File && file.size > 0);

        const youtubeUrl = String(
          formData.get("youtube_url") || ""
        ).trim();

        if (selectedFiles.length === 0 && !youtubeUrl) {
          toast("Please upload a file or enter a YouTube video link.");
          return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Uploading...";

        const result = await api("/upload", {
          method: "POST",
          body: formData
        });

        await loadResources();

        toast(result.message || "Resources uploaded successfully.");

        state.page = "myresources";
        render();

      } catch (error) {
        toast(error.message);

        submitButton.disabled = false;
        submitButton.textContent = "＋ Upload resource";
      }
    });
  }
}

console.log("CourseVault app.js loaded successfully");
console.log("App element:", app);

render();

console.log("CourseVault render function executed");
