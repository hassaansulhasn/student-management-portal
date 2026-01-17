/**
 * Multi-page SPA (Students / Courses / Reports / Settings)
 * - Students CRUD + search + localStorage
 * - Courses CRUD + localStorage (and used in Students form dropdown)
 * - Reports summary + CSV export
 * - Settings storage controls + theme
 */

// -------------------- DOM: Navigation & Pages --------------------
const navButtons = document.querySelectorAll(".nav-item[data-page]");
const pages = {
  students: document.getElementById("page-students"),
  courses: document.getElementById("page-courses"),
  reports: document.getElementById("page-reports"),
  settings: document.getElementById("page-settings")
};

function showPage(pageKey) {
  Object.keys(pages).forEach((k) => {
    pages[k].hidden = k !== pageKey;
  });

  navButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === pageKey);
  });

  // When opening reports, refresh numbers
  if (pageKey === "reports") refreshReports();
}

// -------------------- DOM: Students --------------------
const studentForm = document.getElementById("studentForm");
const formTitle = document.getElementById("formTitle");
const submitBtn = document.getElementById("submitBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");

const studentIdEl = document.getElementById("studentId");
const fullNameEl = document.getElementById("fullName");
const emailEl = document.getElementById("email");
const courseEl = document.getElementById("course");
const dobEl = document.getElementById("dob");
const editIndexEl = document.getElementById("editIndex");

const tbody = document.getElementById("studentsTbody");
const emptyState = document.getElementById("emptyState");
const studentCount = document.getElementById("studentCount");

const searchInput = document.getElementById("searchInput");
const clearAllBtn = document.getElementById("clearAllBtn");

// -------------------- DOM: Courses --------------------
const courseForm = document.getElementById("courseForm");
const courseNameEl = document.getElementById("courseName");
const courseEditIndexEl = document.getElementById("courseEditIndex");
const courseSubmitBtn = document.getElementById("courseSubmitBtn");
const courseCancelBtn = document.getElementById("courseCancelBtn");
const coursesTbody = document.getElementById("coursesTbody");
const coursesEmptyState = document.getElementById("coursesEmptyState");
const courseCount = document.getElementById("courseCount");

// -------------------- DOM: Reports --------------------
const exportCsvBtn = document.getElementById("exportCsvBtn");
const repTotalStudents = document.getElementById("repTotalStudents");
const repTotalCourses = document.getElementById("repTotalCourses");
const repPopularCourse = document.getElementById("repPopularCourse");
const repCourseBreakdown = document.getElementById("repCourseBreakdown");

// -------------------- DOM: Theme & Settings --------------------
const themeToggle = document.getElementById("themeToggle");
const settingsThemeBtn = document.getElementById("settingsThemeBtn");
const clearStudentsOnlyBtn = document.getElementById("clearStudentsOnlyBtn");
const clearCoursesOnlyBtn = document.getElementById("clearCoursesOnlyBtn");
const clearAllStorageBtn = document.getElementById("clearAllStorageBtn");

// -------------------- Storage Keys --------------------
const STORAGE_STUDENTS = "sms_students_v2";
const STORAGE_COURSES = "sms_courses_v2";
const STORAGE_THEME = "sms_theme_v2";

// -------------------- App State --------------------
let students = [];
let filteredStudents = [];
let courses = [];

// -------------------- Utilities --------------------
function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(str) {
  return escapeHtml(str).replaceAll("`", "&#096;");
}

function setError(fieldId, message) {
  const el = document.querySelector(`[data-error-for="${fieldId}"]`);
  if (el) el.textContent = message;
}

function clearErrors() {
  document.querySelectorAll(".error").forEach((e) => (e.textContent = ""));
}

function getSelectedGender() {
  const checked = document.querySelector('input[name="gender"]:checked');
  return checked ? checked.value : "";
}

function setSelectedGender(value) {
  document.querySelectorAll('input[name="gender"]').forEach((r) => {
    r.checked = r.value === value;
  });
}

// -------------------- Load/Save --------------------
function loadTheme() {
  const t = localStorage.getItem(STORAGE_THEME);
  if (t === "dark") document.body.classList.add("dark");
}

function saveTheme() {
  localStorage.setItem(STORAGE_THEME, document.body.classList.contains("dark") ? "dark" : "light");
}

function loadStudents() {
  const raw = localStorage.getItem(STORAGE_STUDENTS);
  students = raw ? JSON.parse(raw) : [];
}

function saveStudents() {
  localStorage.setItem(STORAGE_STUDENTS, JSON.stringify(students));
}

function loadCourses() {
  const raw = localStorage.getItem(STORAGE_COURSES);
  courses = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(courses) || courses.length === 0) {
    // Default starter courses (only if none exist)
    courses = ["Pharmacy", "Computer Science", "Business Administration", "Biotechnology", "Mathematics"];
    saveCourses();
  }
}

function saveCourses() {
  localStorage.setItem(STORAGE_COURSES, JSON.stringify(courses));
}

// -------------------- Courses: UI --------------------
function renderCourseDropdown() {
  // Keep "Select a course" first
  courseEl.innerHTML = `<option value="">Select a course</option>`;
  courses.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    courseEl.appendChild(opt);
  });
}

function renderCoursesTable() {
  coursesTbody.innerHTML = "";

  coursesEmptyState.hidden = courses.length !== 0;
  courseCount.textContent = `${courses.length} Course${courses.length === 1 ? "" : "s"}`;

  courses.forEach((c, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(c)}</td>
      <td>
        <div class="row-actions">
          <button class="action-btn edit" data-action="edit-course" data-index="${index}">Edit</button>
          <button class="action-btn delete" data-action="delete-course" data-index="${index}">Delete</button>
        </div>
      </td>
    `;
    coursesTbody.appendChild(tr);
  });
}

function resetCourseForm() {
  courseForm.reset();
  courseEditIndexEl.value = "";
  courseSubmitBtn.textContent = "Add Course";
  courseCancelBtn.hidden = true;
  setError("courseName", "");
}

function validateCourseName(name) {
  setError("courseName", "");

  const trimmed = name.trim();
  if (!trimmed) {
    setError("courseName", "Course name is required.");
    return false;
  }

  const editIndex = courseEditIndexEl.value;
  const exists = courses.some((c, idx) => {
    if (editIndex !== "" && idx === Number(editIndex)) return false;
    return c.toLowerCase() === trimmed.toLowerCase();
  });

  if (exists) {
    setError("courseName", "This course already exists.");
    return false;
  }

  return true;
}

// -------------------- Students: Validation & CRUD --------------------
function validateStudentForm() {
  clearErrors();

  const studentId = studentIdEl.value.trim();
  const fullName = fullNameEl.value.trim();
  const email = emailEl.value.trim();
  const course = courseEl.value;
  const gender = getSelectedGender();
  const dob = dobEl.value;

  let ok = true;

  if (!studentId) { setError("studentId", "Student ID is required."); ok = false; }
  if (!fullName) { setError("fullName", "Full name is required."); ok = false; }
  if (!email) { setError("email", "Email is required."); ok = false; }
  if (!course) { setError("course", "Please select a course."); ok = false; }
  if (!gender) { setError("gender", "Please select a gender."); ok = false; }
  if (!dob) { setError("dob", "Date of birth is required."); ok = false; }

  if (email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError("email", "Please enter a valid email address.");
      ok = false;
    }
  }

  if (studentId) {
    const editIndex = editIndexEl.value;
    const exists = students.some((s, idx) => {
      if (editIndex !== "" && idx === Number(editIndex)) return false;
      return s.studentId.toLowerCase() === studentId.toLowerCase();
    });
    if (exists) {
      setError("studentId", "Student ID must be unique.");
      ok = false;
    }
  }

  return ok;
}

function resetStudentForm() {
  studentForm.reset();
  editIndexEl.value = "";
  formTitle.textContent = "Register Student";
  submitBtn.textContent = "Add Student";
  cancelEditBtn.hidden = true;
  clearErrors();
}

function populateStudentForm(student, index) {
  studentIdEl.value = student.studentId;
  fullNameEl.value = student.fullName;
  emailEl.value = student.email;
  courseEl.value = student.course;
  setSelectedGender(student.gender);
  dobEl.value = student.dob;

  editIndexEl.value = String(index);
  formTitle.textContent = "Edit Student";
  submitBtn.textContent = "Update Student";
  cancelEditBtn.hidden = false;
  clearErrors();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderStudentsTable(list) {
  tbody.innerHTML = "";

  emptyState.hidden = list.length !== 0;
  studentCount.textContent = `${list.length} Student${list.length === 1 ? "" : "s"}`;

  list.forEach((s) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(s.studentId)}</td>
      <td>${escapeHtml(s.fullName)}</td>
      <td>${escapeHtml(s.email)}</td>
      <td>${escapeHtml(s.course)}</td>
      <td>${escapeHtml(s.gender)}</td>
      <td>${escapeHtml(s.dob)}</td>
      <td>
        <div class="row-actions">
          <button class="action-btn edit" data-action="edit-student" data-id="${escapeAttr(s.studentId)}">Edit</button>
          <button class="action-btn delete" data-action="delete-student" data-id="${escapeAttr(s.studentId)}">Delete</button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function applyStudentSearch() {
  const q = (searchInput?.value || "").trim().toLowerCase();
  if (!q) filteredStudents = [...students];
  else {
    filteredStudents = students.filter((s) =>
      s.studentId.toLowerCase().includes(q) ||
      s.fullName.toLowerCase().includes(q)
    );
  }
  renderStudentsTable(filteredStudents);
}

function findStudentIndexById(studentId) {
  return students.findIndex((s) => s.studentId.toLowerCase() === studentId.toLowerCase());
}

// -------------------- Reports --------------------
function refreshReports() {
  repTotalStudents.textContent = String(students.length);
  repTotalCourses.textContent = String(courses.length);

  // breakdown: course -> count
  const counts = {};
  students.forEach((s) => {
    counts[s.course] = (counts[s.course] || 0) + 1;
  });

  // popular
  let popular = "-";
  let popularCount = 0;
  Object.entries(counts).forEach(([c, n]) => {
    if (n > popularCount) {
      popular = c;
      popularCount = n;
    }
  });
  repPopularCourse.textContent = popular;

  // render list
  repCourseBreakdown.innerHTML = "";
  if (Object.keys(counts).length === 0) {
    repCourseBreakdown.innerHTML = `<div class="list-item"><span class="muted">No student data yet</span><span class="muted">-</span></div>`;
    return;
  }

  // sort by count desc
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  sorted.forEach(([c, n]) => {
    const row = document.createElement("div");
    row.className = "list-item";
    row.innerHTML = `<span>${escapeHtml(c)}</span><span class="muted">${n}</span>`;
    repCourseBreakdown.appendChild(row);
  });
}

function studentsToCSV(rows) {
  const header = ["Student ID","Full Name","Email","Course","Gender","DOB"];
  const lines = [header.join(",")];

  rows.forEach((s) => {
    const vals = [
      s.studentId, s.fullName, s.email, s.course, s.gender, s.dob
    ].map((v) => `"${String(v).replaceAll('"', '""')}"`);
    lines.push(vals.join(","));
  });

  return lines.join("\n");
}

function downloadCSV(filename, csvText) {
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();

  URL.revokeObjectURL(url);
}

// -------------------- Events: Navigation --------------------
navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const pageKey = btn.dataset.page;
    showPage(pageKey);
  });
});

// -------------------- Events: Theme --------------------
function toggleTheme() {
  document.body.classList.toggle("dark");
  saveTheme();
}

themeToggle?.addEventListener("click", toggleTheme);
settingsThemeBtn?.addEventListener("click", toggleTheme);

// -------------------- Events: Students --------------------
studentForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!validateStudentForm()) return;

  const student = {
    studentId: studentIdEl.value.trim(),
    fullName: fullNameEl.value.trim(),
    email: emailEl.value.trim(),
    course: courseEl.value,
    gender: getSelectedGender(),
    dob: dobEl.value
  };

  const editIndex = editIndexEl.value;

  if (editIndex === "") students.unshift(student);
  else students[Number(editIndex)] = student;

  saveStudents();
  resetStudentForm();
  applyStudentSearch();
});

cancelEditBtn?.addEventListener("click", resetStudentForm);

tbody?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  const action = btn.dataset.action;
  const id = btn.dataset.id;
  if (!action || !id) return;

  const idx = findStudentIndexById(id);
  if (idx === -1) return;

  if (action === "edit-student") {
    populateStudentForm(students[idx], idx);
  } else if (action === "delete-student") {
    const ok = confirm(`Are you sure you want to delete Student ID: ${id}?`);
    if (!ok) return;

    students.splice(idx, 1);
    saveStudents();

    if (editIndexEl.value !== "" && Number(editIndexEl.value) === idx) resetStudentForm();
    applyStudentSearch();
  }
});

searchInput?.addEventListener("input", applyStudentSearch);

clearAllBtn?.addEventListener("click", () => {
  if (!students.length) return;
  const ok = confirm("This will delete ALL student records. Continue?");
  if (!ok) return;

  students = [];
  saveStudents();
  resetStudentForm();
  applyStudentSearch();
});

// -------------------- Events: Courses --------------------
courseForm?.addEventListener("submit", (e) => {
  e.preventDefault();

  const name = courseNameEl.value;
  if (!validateCourseName(name)) return;

  const trimmed = name.trim();
  const editIndex = courseEditIndexEl.value;

  if (editIndex === "") courses.unshift(trimmed);
  else courses[Number(editIndex)] = trimmed;

  saveCourses();
  renderCourseDropdown();
  renderCoursesTable();
  resetCourseForm();

  // If reports page open, refresh
  refreshReports();
});

courseCancelBtn?.addEventListener("click", resetCourseForm);

coursesTbody?.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  const action = btn.dataset.action;
  const index = Number(btn.dataset.index);
  if (Number.isNaN(index) || !action) return;

  if (action === "edit-course") {
    courseNameEl.value = courses[index];
    courseEditIndexEl.value = String(index);
    courseSubmitBtn.textContent = "Update Course";
    courseCancelBtn.hidden = false;
    setError("courseName", "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (action === "delete-course") {
    const courseName = courses[index];

    // Prevent deleting a course that is already used by students
    const used = students.some((s) => s.course === courseName);
    if (used) {
      alert(`Cannot delete "${courseName}" because it is assigned to at least one student.`);
      return;
    }

    const ok = confirm(`Delete course "${courseName}"?`);
    if (!ok) return;

    courses.splice(index, 1);
    saveCourses();
    renderCourseDropdown();
    renderCoursesTable();
    resetCourseForm();
    refreshReports();
  }
});

// -------------------- Events: Reports --------------------
exportCsvBtn?.addEventListener("click", () => {
  if (!students.length) {
    alert("No students to export.");
    return;
  }
  const csv = studentsToCSV(students);
  downloadCSV("students.csv", csv);
});

// -------------------- Events: Settings --------------------
clearStudentsOnlyBtn?.addEventListener("click", () => {
  if (!students.length) return;
  const ok = confirm("Clear all students? This cannot be undone.");
  if (!ok) return;

  students = [];
  saveStudents();
  resetStudentForm();
  applyStudentSearch();
  refreshReports();
});

clearCoursesOnlyBtn?.addEventListener("click", () => {
  const ok = confirm("Clear all courses? (Students will keep their old course names, but dropdown will reset.)");
  if (!ok) return;

  localStorage.removeItem(STORAGE_COURSES);
  loadCourses();
  renderCourseDropdown();
  renderCoursesTable();
  refreshReports();
});

clearAllStorageBtn?.addEventListener("click", () => {
  const ok = confirm("Clear ALL localStorage data for this app? This cannot be undone.");
  if (!ok) return;

  localStorage.removeItem(STORAGE_STUDENTS);
  localStorage.removeItem(STORAGE_COURSES);

  students = [];
  loadCourses(); // restores defaults
  saveStudents();

  renderCourseDropdown();
  renderCoursesTable();
  resetStudentForm();
  applyStudentSearch();
  refreshReports();
});

// -------------------- Init --------------------
(function init() {
  loadTheme();
  loadCourses();
  loadStudents();

  renderCourseDropdown();
  renderCoursesTable();

  filteredStudents = [...students];
  renderStudentsTable(filteredStudents);

  // Start on Students page
  showPage("students");
})();
