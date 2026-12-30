// DOM rendering
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let recordsPage = 0;
const recordsPerPage = 10;
let subjectRowId = 0;

function addRow(s = {}, allowExisting = false) {
  if ($("#rows").children.length >= 15 && !allowExisting) return false;
  const row = document.createElement("div");
  row.className = "row";
  row.innerHTML = ["name", "marks", "max", "credit"].map((key) => {
    const type = key === "name" ? "text" : "number";
    const limits = key === "marks" ? 'min="0" step="any"' : key === "max" ? 'min="0.01" step="any"' : key === "credit" ? 'min="0.01" step="any"' : "";
    return `<input type="${type}" data-key="${key}" aria-label="${key}" ${limits} ${key === "name" ? 'list="subjectCatalog"' : ""} value="${esc(s[key] ?? (key === "max" ? 100 : key === "credit" ? 1 : ""))}">`;
  }).join("") + `<div class="row-actions">
    <button type="button" class="drag-handle" aria-label="Drag to reorder subject" title="Drag to reorder">⠿</button>
    <button type="button" class="move-up" aria-label="Move subject up" title="Move up">↑</button>
    <button type="button" class="move-down" aria-label="Move subject down" title="Move down">↓</button>
    <button type="button" class="remove" aria-label="Remove subject" title="Remove subject">✕</button>
  </div><span class="row-error" role="status"></span>`;
  const maxInput = row.querySelector('[data-key="max"]');
  const marksInput = row.querySelector('[data-key="marks"]');
  const error = row.querySelector(".row-error");
  error.id = `subject-row-error-${++subjectRowId}`;
  row.querySelectorAll("input").forEach((input) => input.setAttribute("aria-describedby", error.id));
  marksInput.max = maxInput.value;
  maxInput.addEventListener("input", () => { marksInput.max = maxInput.value; });
  $("#rows").append(row);
  return true;
}

function words(n) {
  const ones = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
  const tens = "  twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  const [int, dec] = String(n).split(".");
  const say = (x) => x < 20 ? ones[x]
    : x < 100 ? tens[Math.floor(x / 10)] + (x % 10 ? " " + ones[x % 10] : "")
    : x < 1000 ? ones[Math.floor(x / 100)] + " hundred" + (x % 100 ? " and " + say(x % 100) : "")
    : say(Math.floor(x / 1000)) + " thousand" + (x % 1000 ? " " + say(x % 1000) : "");
  return say(Number(int)) + (dec ? " point " + [...dec].map((d) => ones[d]).join(" ") : "");
}

function renderReport(st) {
  const t = st.totals;
  const pct = (s) => s.marks / s.max * 100;
  const sorted = [...st.subjects].sort((a, b) => pct(b) - pct(a));
  const weak = sorted.at(-1);
  const scheme = Store.scheme();
  const totalWords = words(t.total).replace(/^./, (c) => c.toUpperCase());
  const classmates = Store.students().filter((student) =>
    student.id !== st.id &&
    String(student.department ?? student.cls ?? "") === String(st.department ?? st.cls ?? "") &&
    String(student.sem ?? "") === String(st.sem ?? "")
  );
  const classAverage = classmates.length
    ? round(classmates.reduce((sum, student) => sum + student.totals.percentage, 0) / classmates.length)
    : null;
  const classDifference = classAverage === null ? 0 : round(Math.abs(t.percentage - classAverage));
  const classRelation = classAverage === null ? "" : classDifference === 0 ? "equal to" : t.percentage > classAverage ? "above" : "below";
  $("#report").innerHTML = `<div class="report-card">
    <header class="report-header">
      <div class="report-brand"><b>EDULY</b><small>Student Academic Records</small></div>
      <div class="report-title"><h2>Academic Report Card</h2><p>Official performance statement</p></div>
      <div class="report-document"><small>Document ID</small><b>${esc(st.roll)}-${esc(st.sem || "SEM")}</b></div>
    </header>
    <section class="report-student">
      <h3>Student particulars</h3>
      <dl>
        <div><dt>Student name</dt><dd>${esc(st.name)}</dd></div>
        <div><dt>Register / Roll no.</dt><dd>${esc(st.roll)}</dd></div>
        <div><dt>Department</dt><dd>${esc(st.department ?? st.cls ?? "-")}</dd></div>
        <div><dt>Year / Section</dt><dd>${esc(st.year || "-")} / ${esc(st.section || "-")}</dd></div>
        <div><dt>Semester</dt><dd>${esc(st.sem || "-")}</dd></div>
        <div><dt>School / Institution</dt><dd>${esc(st.school || "-")}</dd></div>
      </dl>
    </section>
    <section class="report-results">
      <h3>Subject performance</h3>
      <div class="scroll"><table class="report-table">
        <thead><tr><th>Subject</th><th>Marks obtained</th><th>Maximum marks</th><th>Credits</th><th>Grade</th><th>Result</th></tr></thead>
        <tbody>${st.subjects.map((s) => `<tr><td>${esc(s.name)}</td><td>${s.marks}</td><td>${s.max}</td><td>${s.credit}</td>
          <td>${esc(gradeLabel(gradeFor(pct(s), scheme).grade))}</td><td>${pct(s) >= scheme.passMark ? "Pass" : "Fail"}</td></tr>`).join("")}</tbody>
      </table></div>
    </section>
    <section class="report-summary">
      <div><span>Total marks</span><b>${t.total} / ${t.max}</b><small>${esc(totalWords)}</small></div>
      <div><span>Percentage</span><b>${t.percentage}%</b></div>
      <div><span>GPA</span><b>${t.gpa}</b></div>
      <div><span>Overall grade</span><b>${esc(gradeLabel(t.grade))}</b></div>
      <div><span>Final result</span><b class="${t.pass ? "pass" : "fail"}">${t.pass ? "PASS" : "FAIL"}</b></div>
    </section>
    <section class="report-analysis">
      <p><b>Best performing subject:</b> ${esc(sorted[0].name)}</p>
      <p><b>Needs improvement:</b> ${esc(weak.name)} (${pct(weak).toFixed(1)}%)</p>
      <p><b>Class average:</b> ${classAverage === null ? "No classmates saved for this department and semester." : `${classAverage}% — this student is ${classDifference} percentage points ${classRelation} the class average (excluding this student).`}</p>
      <p><b>Next grade:</b> ${esc(nextGradeSuggestion(st.subjects, scheme))}</p>
      <p><b>Teacher remarks:</b> ${esc(st.remarks || "No additional remarks.")}</p>
    </section>
    <footer class="report-signatures">
      <div><span></span><b>Class Teacher</b></div>
      <div><span></span><b>Parent / Guardian</b></div>
      <div><span></span><b>Principal / Head</b></div>
    </footer>
  </div>`;
  $("#report").hidden = $("#tools").hidden = false;
}

function renderDashboard() {
  const all = Store.students();
  const avg = (key) => all.length ? (all.reduce((n, s) => n + s.totals[key], 0) / all.length).toFixed(2) : 0;
  const passed = all.filter((s) => s.totals.pass).length;
  const highestGpa = all.length ? Math.max(...all.map((s) => s.totals.gpa)) : 0;
  const passRate = all.length ? round(passed / all.length * 100) : 0;
  $("#stats").innerHTML = [
    ["Total students", all.length, "students"],
    ["Passed students", passed, "passed"],
    ["Failed students", all.length - passed, "failed"],
    ["Average GPA", avg("gpa"), "gpa"],
    ["Highest GPA", highestGpa, "highest"],
    ["Overall pass rate", `${passRate}%`, "pass-rate"],
    ["Class average", avg("percentage") + "%", "average"]
  ].map(([label, v, kind]) => {
    const icon = kind === "students" ? "◎" : kind === "passed" ? "✓" : kind === "failed" ? "!" : kind === "gpa" ? "◇" : kind === "highest" ? "★" : "%";
    const ring = kind === "gpa" ? `<span class="gpa-ring" data-gpa="${parseFloat(v)}"><span class="kpi-icon">${icon}</span></span>` : `<span class="kpi-icon">${icon}</span>`;
    return `<div class="stat kpi ${kind}">${ring}<div><small>${label}</small><strong>${v}</strong></div><i class="sparkline"></i></div>`;
  }).join("");
  const count = {};
  all.forEach((s) => count[s.totals.grade] = (count[s.totals.grade] || 0) + 1);
  const distribution = Object.entries(count);
  $("#dist").innerHTML = distribution.length
    ? `<div class="donut" style="--donut:${distribution.length ? 100 : 0}"><div><strong>${all.length}</strong><small>Records</small></div></div>
       <div class="legend">${distribution.map(([g, n]) => `<p><i></i><span>${esc(gradeLabel(g))}</span><b>${n}</b></p>`).join("")}</div>`
    : "<p>No data yet.</p>";
  const newest = [...all].sort((a, b) => Date.parse(b.savedAt || 0) - Date.parse(a.savedAt || 0));
  const values = newest.slice(0, 6).reverse().map((student) => ({
    name: student.name,
    percentage: student.totals.percentage
  }));
  const chartValues = values.length ? values : [{ name: "No records", percentage: 0 }];
  $("#performanceChart").innerHTML = `<div class="chart-y"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
    <div class="chart-main">${chartValues.map(({ name, percentage }, i) => `<div class="chart-column" title="${esc(name)}: ${percentage}%" aria-label="${esc(name)}: ${percentage}%"><i data-height="${Math.max(3, percentage)}"></i><span>${i + 1}</span></div>`).join("")}</div>`;
  requestAnimationFrame(() => {
    $("#performanceChart").querySelectorAll("[data-height]").forEach((bar) => {
      bar.style.height = `${bar.dataset.height}%`;
    });
    const ring = $("#stats").querySelector(".gpa-ring");
    if (ring) {
      const angle = Math.max(0, Math.min(10, Number(ring.dataset.gpa))) / 10 * 360;
      ring.style.setProperty("--gpa-angle", `${angle}deg`);
    }
  });
  $("#recent").innerHTML = newest.slice(0, 5).map((student) =>
    `<li><button type="button" class="recent-record" data-recent-profile="${esc(student.id)}">${esc(student.name)}: ${student.totals.percentage}%</button></li>`
  ).join("") || "<li>No records yet. Calculate your first result.</li>";
}

function renderRecords() {
  const q = $("#search").value.toLowerCase();
  const key = $("#sort").value;
  const filter = $("#filter").value;
  const department = $("#studentDepartment").value;
  const departments = [...new Set(Store.students().map((student) => student.department ?? student.cls ?? "").filter(Boolean))].sort();
  const departmentSelect = $("#studentDepartment");
  const selectedDepartment = departmentSelect.value;
  departmentSelect.innerHTML = `<option value="all">All departments</option>${departments.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("")}`;
  if ([...departmentSelect.options].some((option) => option.value === selectedDepartment)) departmentSelect.value = selectedDepartment;
  const list = Store.students()
    .filter((s) => (s.name + " " + s.roll).toLowerCase().includes(q))
    .filter((s) => department === "all" || (s.department ?? s.cls ?? "") === department)
    .filter((s) => filter === "all" || (filter === "pass" ? s.totals.pass : !s.totals.pass))
    .sort((a, b) => key === "name" ? a.name.localeCompare(b.name) : b.totals[key] - a.totals[key]);
  const totalPages = Math.max(1, Math.ceil(list.length / recordsPerPage));
  recordsPage = Math.min(recordsPage, totalPages - 1);
  const first = recordsPage * recordsPerPage;
  const visible = list.slice(first, first + recordsPerPage);
  $("#records").innerHTML = visible.map((s) => `<tr>
    <td><input type="checkbox" class="pick" aria-label="Select ${esc(s.name)}"></td><td>${esc(s.roll)}</td><td>${esc(s.name)}</td><td>${esc(s.department ?? s.cls ?? "-")}</td><td>${esc(s.sem || "-")}</td>
    <td>${s.totals.total} / ${s.totals.max}</td><td>${s.totals.gpa}</td><td>${esc(gradeLabel(s.totals.grade))}</td>
    <td><span class="status-pill ${s.totals.pass ? "status-pass" : "status-fail"}">${s.totals.pass ? "Pass" : "Fail"}</span></td>
    <td class="table-row-actions"><button type="button" data-profile="${esc(s.id)}">Profile</button><button type="button" data-view="${esc(s.id)}">Report</button><button type="button" data-edit="${esc(s.id)}">Edit</button><button type="button" data-del="${esc(s.id)}">Delete</button></td>
  </tr>`).join("") || `<tr><td colspan="10">No matching students. Adjust the filters or add a student record.</td></tr>`;
  $("#studentCount").textContent = `${list.length} student${list.length === 1 ? "" : "s"}`;
  $("#studentsPage").textContent = list.length ? `Page ${recordsPage + 1} of ${totalPages}` : "No results";
  $("#studentsPrev").disabled = recordsPage === 0;
  $("#studentsNext").disabled = recordsPage >= totalPages - 1;
}

function renderScheme(scheme = Store.scheme()) {
  $("#passmark").value = scheme.passMark;
  $("#gradeLanguage").value = Store.get("grades:gradeLanguage", "en");
  $("#bands").innerHTML = scheme.bands.map((b) => `<div class="row">
    <input value="${esc(b.grade)}" aria-label="Grade"><input value="${b.min}" aria-label="Minimum percentage"><input value="${b.points}" aria-label="Grade points"><span class="band-localized">${esc(gradeLabel(b.grade))}</span></div>`).join("");
}
