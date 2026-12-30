// Class statistics, subject performance and student comparison
const average = (list) => list.length ? round(list.reduce((a, b) => a + b, 0) / list.length) : 0;
let activeGradeExplorer = null;

function renderAnalytics() {
  const raw = Store.students();
  const semesterSelect = $("#analyticsSemester");
  const previousSemester = semesterSelect.value;
  const semesters = [...new Set(raw.map((student) => student.sem).filter(Boolean))]
    .sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
  semesterSelect.innerHTML = `<option value="all">All semesters</option>${semesters.map((semester) => `<option value="${esc(semester)}">Semester ${esc(semester)}</option>`).join("")}`;
  if ([...semesterSelect.options].some((option) => option.value === previousSemester)) semesterSelect.value = previousSemester;
  const semester = semesterSelect.value;
  const all = raw.filter((student) => semester === "all" || String(student.sem) === semester);
  const subjectSelect = $("#analyticsSubject");
  const previousSubject = subjectSelect.value;
  const subjectsAvailable = [...new Set(all.flatMap((student) => student.subjects.map((subject) => subject.name)))].sort();
  subjectSelect.innerHTML = `<option value="all">All subjects</option>${subjectsAvailable.map((subject) => `<option value="${esc(subject)}">${esc(subject)}</option>`).join("")}`;
  if ([...subjectSelect.options].some((option) => option.value === previousSubject)) subjectSelect.value = previousSubject;
  const selectedSubject = subjectSelect.value;
  const percents = all.map((s) => s.totals.percentage);
  const passRate = all.length ? round(all.filter((s) => s.totals.pass).length / all.length * 100) : 0;
  const cards = [
    ["Class average %", average(percents)],
    ["Average GPA", average(all.map((s) => s.totals.gpa))],
    ["Highest %", all.length ? Math.max(...percents) : 0],
    ["Lowest %", all.length ? Math.min(...percents) : 0],
    ["Pass %", passRate],
    ["Fail %", all.length ? round(100 - passRate) : 0]
  ];
  $("#classStats").innerHTML = cards.map(([label, v]) => `<div class="stat">${label}<strong>${v}</strong></div>`).join("");

  // group marks by subject name, ignoring capital letters
  const subjects = new Map();
  all.flatMap((s) => s.subjects).forEach((x) => {
    if (selectedSubject !== "all" && x.name !== selectedSubject) return;
    const key = x.name.toLowerCase();
    if (!subjects.has(key)) subjects.set(key, { name: x.name, scores: [] });
    subjects.get(key).scores.push(x.marks / x.max * 100);
  });
  $("#subjectStats").innerHTML = [...subjects.values()].map(({ name, scores }) => {
    const avg = average(scores);
    return `<p>${esc(name)}: ${avg}%</p><div class="bar" style="width:${avg}%"></div>`;
  }).join("") || "<p>Save a result to see subject performance.</p>";
  const grades = new Map();
  all.forEach((student) => grades.set(student.totals.grade, (grades.get(student.totals.grade) || 0) + 1));
  if (!grades.has(activeGradeExplorer)) activeGradeExplorer = null;
  $("#analyticsDistribution").innerHTML = [...grades.entries()].map(([grade, count]) =>
    `<button type="button" class="distribution-row grade-explorer-trigger" data-grade-explorer="${esc(grade)}" aria-pressed="${activeGradeExplorer === grade}">
      <span>${esc(gradeLabel(grade))}</span><div class="progress-track"><i style="width:${all.length ? count / all.length * 100 : 0}%"></i></div><b>${count}</b></button>`
  ).join("") || `<p class="empty-state">Save results to see the grade distribution.</p>`;
  renderGradeExplorerDetail(all);
  const gpaBands = [[0, 2], [2, 4], [4, 6], [6, 8], [8, 10]];
  $("#gpaDistribution").innerHTML = gpaBands.map(([min, max]) => {
    const count = all.filter((student) => student.totals.gpa >= min && (student.totals.gpa < max || max === 10 && student.totals.gpa <= max)).length;
    return `<div class="distribution-row"><span>${min}–${max}</span><div class="progress-track"><i style="width:${all.length ? count / all.length * 100 : 0}%"></i></div><b>${count}</b></div>`;
  }).join("") || `<p class="empty-state">Save results to see the GPA distribution.</p>`;

  const choices = $("#compareChoices");
  const chosen = [...choices.querySelectorAll(".selected")].map((b) => b.dataset.id);
  const selected = chosen.filter((id) => all.some((s) => String(s.id) === id));
  if (!selected.length && all.length >= 2) selected.push(String(all[0].id), String(all[1].id));
  choices.innerHTML = all.map((s) =>
    `<button type="button" class="compare-choice${selected.includes(String(s.id)) ? " selected" : ""}" data-id="${s.id}" aria-pressed="${selected.includes(String(s.id))}">
      <span>${esc(s.name)} (${esc(s.roll)})</span><b class="choice-tick" aria-hidden="true">✓</b>
    </button>`
  ).join("") || "<p>No student records available.</p>";
  renderComparison();

  const termChosen = $("#person").value;
  const rolls = [...new Set(all.map((s) => s.roll))];
  $("#person").innerHTML = rolls.map((r) => `<option>${esc(r)}</option>`).join("");
  if (rolls.includes(termChosen)) $("#person").value = termChosen;
  renderTerms();
}

function renderGradeExplorerDetail(all) {
  const students = all.filter((student) => student.totals.grade === activeGradeExplorer);
  if (!students.length) {
    $("#gradeExplorerDetail").innerHTML = "<p>Select a grade band to see anonymized class statistics.</p>";
    return;
  }
  $("#gradeExplorerDetail").innerHTML = `<p><b>${esc(gradeLabel(activeGradeExplorer))}</b>: ${students.length} of ${all.length} students (${round(students.length / all.length * 100)}%).</p>
    <p>Average percentage: ${average(students.map((student) => student.totals.percentage))}% · Average GPA: ${average(students.map((student) => student.totals.gpa))}</p>`;
}

function renderTerms() {
  const terms = Store.students().filter((s) => s.roll === $("#person").value)
    .sort((a, b) => String(a.sem).localeCompare(String(b.sem), undefined, { numeric: true }));
  $("#terms").innerHTML = terms.map((s) => `<p>Semester ${esc(s.sem || "-")}: ${s.totals.percentage}% (GPA ${s.totals.gpa})</p>
    <div class="bar" style="width:${s.totals.percentage}%"></div>`).join("") || "<p>No history yet.</p>";
}
$("#person").onchange = renderTerms;
$("#analyticsSemester").onchange = renderAnalytics;
$("#analyticsSubject").onchange = renderAnalytics;
$("#analyticsDistribution").addEventListener("click", (event) => {
  const button = event.target.closest("[data-grade-explorer]");
  if (!button) return;
  activeGradeExplorer = button.dataset.gradeExplorer;
  $("#analyticsDistribution").querySelectorAll("[data-grade-explorer]").forEach((item) =>
    item.setAttribute("aria-pressed", String(item === button))
  );
  const semester = $("#analyticsSemester").value;
  const all = Store.students().filter((student) => semester === "all" || String(student.sem) === semester);
  renderGradeExplorerDetail(all);
});

function renderComparison() {
  const all = Store.students();
  const ids = [...$("#compareChoices").querySelectorAll(".compare-choice.selected")].map((b) => b.dataset.id);
  const students = ids.map((id) => all.find((s) => String(s.id) === id)).filter(Boolean);
  if (students.length < 2) {
    $("#compare").innerHTML = "<p>Choose at least two students.</p>";
    return;
  }
  const rows = [["Percentage", "percentage"], ["GPA", "gpa"], ["Grade", "grade"], ["Total", "total"]];
  $("#compare").innerHTML = `<table><tr><th>Measure</th>${students.map((s) => `<th>${esc(s.name)}</th>`).join("")}</tr>
    ${rows.map(([label, key]) =>
      `<tr><td>${label}</td>${students.map((s) => `<td>${esc(s.totals[key])}</td>`).join("")}</tr>`
    ).join("")}</table>`;
}

$("#compareChoices").onclick = (event) => {
  const button = event.target.closest(".compare-choice");
  if (!button) return;
  const selected = button.classList.toggle("selected");
  button.setAttribute("aria-pressed", String(selected));
  renderComparison();
};
