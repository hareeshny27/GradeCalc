// Entry point: calculations and events
const gradeFor = (pct, scheme) => scheme.bands.find((b) => pct >= b.min) ?? { grade: "F", points: 0 };
const round = (n) => +n.toFixed(2);
let editId = null;

const savedStudents = Store.students();
if (savedStudents.some((student) => student && typeof student === "object" && student.cls == null)) {
  Store.set("grades:students", savedStudents.map((student) => student && typeof student === "object"
    ? { ...student, cls: student.cls ?? student.department ?? "" }
    : student));
}

function compute(subjects, scheme) {
  const sum = (fn) => subjects.reduce((n, s) => n + fn(s), 0);
  const total = round(sum((s) => s.marks)), max = round(sum((s) => s.max));
  const credits = sum((s) => s.credit);
  const percentage = credits ? round(sum((s) => s.marks / s.max * s.credit) / credits * 100) : 0;
  const gpa = subjects.length ? round(gradeFor(percentage, scheme).points) : 0;
  const pass = subjects.length > 0 && subjects.every((s) => s.marks / s.max * 100 >= scheme.passMark);
  return { total, max, percentage, gpa, pass, grade: pass ? gradeFor(percentage, scheme).grade : "F" };
}

function additionalMarksToReach(subjects, targetPercentage, scheme = Store.scheme()) {
  const credits = subjects.reduce((sum, subject) => sum + subject.credit, 0);
  const currentPercentage = compute(subjects, scheme).percentage;
  let weightedMarksNeeded = Math.max(0, targetPercentage - currentPercentage) * credits / 100;
  let marksNeeded = 0;
  const subjectsByImpact = [...subjects].sort((a, b) => b.credit / b.max - a.credit / a.max);
  for (const subject of subjectsByImpact) {
    const impactPerMark = subject.credit / subject.max;
    const availableMarks = Math.max(0, subject.max - subject.marks);
    const addedMarks = Math.min(availableMarks, weightedMarksNeeded / impactPerMark);
    marksNeeded += addedMarks;
    weightedMarksNeeded -= addedMarks * impactPerMark;
    if (weightedMarksNeeded <= 1e-8) break;
  }
  if (weightedMarksNeeded > 1e-8) return null;
  return Math.ceil((marksNeeded - 1e-8) * 100) / 100;
}

function nextGradeSuggestion(subjects, scheme = Store.scheme()) {
  const result = compute(subjects, scheme);
  const nextBand = [...scheme.bands].filter((band) => band.min > result.percentage).sort((a, b) => a.min - b.min)[0];
  if (!nextBand) return result.pass ? "You are already in the highest grade band." : "Review subjects below the pass mark.";

  const roundedMarks = additionalMarksToReach(subjects, nextBand.min, scheme);
  if (roundedMarks === null) return `The ${nextBand.grade} band cannot be reached with the current maximum marks.`;
  return `Raise combined subject marks by at least ${roundedMarks} to reach ${gradeLabel(nextBand.grade)} (≥${nextBand.min}%).`;
}

function readSubjects() {
  const errors = [], names = new Set();
  const subjects = [...$("#rows").children].map((row, i) => {
    const [n, m, x, c] = row.querySelectorAll("input");
    const s = { name: n.value.trim(), marks: Number(m.value), max: Number(x.value), credit: Number(c.value) };
    const rowMessages = [];
    const check = (input, ok, msg) => {
      input.classList.toggle("bad", !ok);
      if (ok) input.removeAttribute("aria-invalid");
      else {
        input.setAttribute("aria-invalid", "true");
        errors.push(`Row ${i + 1}: ${msg}`);
        rowMessages.push(msg);
      }
    };
    check(n, s.name && !names.has(s.name.toLowerCase()), "enter a unique subject name");
    check(x, x.value.trim() && Number.isFinite(s.max) && s.max > 0, "max marks must be a positive number");
    check(m, m.value.trim() && s.marks >= 0 && s.marks <= s.max, "marks must be a number from 0 to max");
    check(c, c.value.trim() && Number.isFinite(s.credit) && s.credit > 0, "credits must be a positive number");
    names.add(s.name.toLowerCase());
    row.querySelector(".row-error").textContent = rowMessages.join(". ");
    return s;
  });
  if (subjects.length > 15) errors.push("No more than 15 subjects are allowed.");
  return { subjects, errors };
}

function go(i) {
  $("#track").style.transform = `translateX(-${i * 100}%)`;
  document.querySelectorAll(".page").forEach((p, n) => p.inert = n !== i);
  document.querySelectorAll("#sidebar [data-page]").forEach((button) => {
    const active = Number(button.dataset.page) === i;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  const activeButton = document.querySelector(`#sidebar button[data-page="${i}"]`);
  const indicator = $("#navIndicator");
  if (activeButton && indicator) {
    indicator.style.top = `${activeButton.offsetTop + (activeButton.offsetHeight - indicator.offsetHeight) / 2}px`;
  }
  const titles = ["Dashboard", "Marks & Grades", "Students", "Settings", "Attendance", "Analytics", "Subjects", "Performance", "Reports", "Schedule & Exams", "Communications"];
  $("#title").textContent = titles[i] ?? "Dashboard";
  window.TextMotion?.split($("#title"), { by: "character" });
  window.updateWorkspaceNavigation?.();
  const mobileDrawerOpen = $("#sidebar").classList.contains("open");
  $("#sidebar").classList.remove("open");
  if (mobileDrawerOpen) document.body.classList.remove("nav-list-open");
  // hidden pages must not add extra height
  document.querySelectorAll(".page").forEach((p, n) => p.style.height = n === i ? "auto" : "0");
  if (i === 0) {
    renderDashboard();
    window.renderDashboardWorkspace?.();
  }
  if (i === 2) renderRecords();
  if (i === 3) renderScheme();
  if (i === 4) openAttendance();
  if (i === 5) renderAnalytics();
  if (i === 6) window.renderSubjects?.();
  if (i === 7) window.renderPerformance?.();
  if (i === 8) window.renderReports?.();
  if (i === 9) window.renderSchedule?.();
  if (i === 10) window.renderCommunications?.();
  const activePage = document.querySelectorAll(".page")[i];
  activePage.classList.remove("page-enter");
  void activePage.offsetWidth;
  activePage.classList.add("page-enter");
  scrollTo(0, 0);
}

function resetForm() {
  editId = null;
  $("#form").reset();
  $("#rows").innerHTML = "";
  addRow();
  $("#errors").textContent = $("#live").textContent = $("#rankout").textContent = $("#nextGradeHint").textContent = "";
  $("#report").hidden = $("#tools").hidden = true;
  refreshStudentDatalist();
}

function refreshStudentDatalist() {
  $("#studentAutoFill").innerHTML = Store.students().map((s) =>
    `<option value="${esc(s.roll)}" label="${esc(s.name)} — ${esc(s.department ?? s.cls ?? "")}">`
  ).join("");
}

function autoFillStudent() {
  const roll = $("#roll").value.trim().toLowerCase();
  if (!roll) return;
  const student = Store.students().find((s) => s.roll.toLowerCase() === roll);
  if (!student) return;
  editId = student.id;
  ["school", "name", "roll", "department", "year", "section", "sem", "remarks"].forEach((k) => {
    $("#" + k).value = student[k] ?? (k === "department" ? student.cls ?? "" : "");
  });
  $("#rows").innerHTML = "";
  student.subjects.forEach((subject) => addRow(subject, true));
  $("#form").dispatchEvent(new Event("input"));
  $("#live").textContent = `Loaded saved student ${student.name}. Edit any field and save.`;
}

$("#form").addEventListener("submit", (e) => {
  e.preventDefault();
  const { subjects, errors } = readSubjects();
  const student = { id: editId ?? Date.now(), subjects, savedAt: new Date().toISOString() };
  ["school", "name", "roll", "department", "year", "section", "sem", "remarks"].forEach((k) => student[k] = $("#" + k).value.trim());
  student.cls = student.department;
  const all = Store.students();
  if (!student.name || !student.roll) errors.push("Enter student name and roll number");
  if (all.some((s) => s.roll.toLowerCase() === student.roll.toLowerCase() && (s.sem ?? "") === student.sem && s.id !== student.id)) errors.push("This roll number is already saved for this semester");
  if (!subjects.length) errors.push("Add at least one subject");
  $("#errors").textContent = errors.length ? `${errors.length} error(s). ${errors.join(". ")}` : "";
  $("#nextGradeHint").textContent = "";
  if (errors.length) return;
  student.totals = compute(subjects, Store.scheme());
  $("#nextGradeHint").textContent = nextGradeSuggestion(subjects);
  const i = all.findIndex((s) => s.id === student.id);
  i < 0 ? all.push(student) : all[i] = student;
  if (!Store.set("grades:students", all)) return;
  editId = student.id;
  refreshStudentDatalist();
  renderReport(student);
});

$("#form").addEventListener("input", () => {
  $("#report").hidden = $("#tools").hidden = true;
  const { subjects, errors } = readSubjects();
  const t = !errors.length && subjects.length && compute(subjects, Store.scheme());
  $("#errors").textContent = errors.length ? `${errors.length} error(s). ${errors.join(". ")}` : "";
  $("#nextGradeHint").textContent = t ? nextGradeSuggestion(subjects) : "";
  $("#live").textContent = t ? `Live: ${t.percentage}% | GPA ${t.gpa} | Grade ${gradeLabel(t.grade)}` : "";
});

$("#add").onclick = () => {
  if (!addRow()) {
    $("#errors").textContent = "The maximum is 15 subjects per student.";
    return;
  }
  $("#form").dispatchEvent(new Event("input"));
};
$("#new").onclick = resetForm;
function moveSubjectRow(row, direction) {
  const sibling = direction < 0 ? row.previousElementSibling : row.nextElementSibling;
  if (!sibling) return;
  $("#rows").insertBefore(row, direction < 0 ? sibling : sibling.nextElementSibling);
  $("#form").dispatchEvent(new Event("input"));
}

$("#rows").onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const row = button.closest(".row");
  if (button.matches(".move-up")) moveSubjectRow(row, -1);
  else if (button.matches(".move-down")) moveSubjectRow(row, 1);
  else if (button.matches(".remove") && $("#rows").children.length > 1) {
    row.remove();
    $("#form").dispatchEvent(new Event("input"));
  }
};
$("#rows").addEventListener("keydown", (event) => {
  if (!event.altKey || event.ctrlKey || event.metaKey) return;
  const row = event.target.closest(".row");
  if (!row) return;
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    moveSubjectRow(row, event.key === "ArrowUp" ? -1 : 1);
  } else if (event.key === "Insert") {
    event.preventDefault();
    if (addRow()) {
      $("#form").dispatchEvent(new Event("input"));
      $("#rows .row:last-child input").focus();
    } else $("#errors").textContent = "The maximum is 15 subjects per student.";
  } else if (event.key === "Delete" && $("#rows").children.length > 1) {
    event.preventDefault();
    const next = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    next?.querySelector("input")?.focus();
    $("#form").dispatchEvent(new Event("input"));
  }
});
let draggedSubjectRow = null;
let draggedSubjectPointer = null;
let dragStarted = false;
let dragStartY = 0;
$("#rows").addEventListener("pointerdown", (event) => {
  const handle = event.target.closest(".drag-handle");
  if (!handle || event.button !== 0) return;
  draggedSubjectRow = handle.closest(".row");
  draggedSubjectPointer = event.pointerId;
  dragStartY = event.clientY;
  dragStarted = false;
  handle.setPointerCapture(event.pointerId);
});
$("#rows").addEventListener("pointermove", (event) => {
  if (!draggedSubjectRow || event.pointerId !== draggedSubjectPointer) return;
  if (!dragStarted && Math.abs(event.clientY - dragStartY) < 6) return;
  dragStarted = true;
  draggedSubjectRow.classList.add("dragging");
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("#rows .row");
  if (!target || target === draggedSubjectRow) return;
  event.preventDefault();
  const insertAfter = event.clientY > target.getBoundingClientRect().top + target.offsetHeight / 2;
  $("#rows").insertBefore(draggedSubjectRow, insertAfter ? target.nextElementSibling : target);
});
function finishSubjectDrag(event) {
  if (!draggedSubjectRow || event.pointerId !== draggedSubjectPointer) return;
  const moved = dragStarted;
  draggedSubjectRow?.classList.remove("dragging");
  draggedSubjectRow = null;
  draggedSubjectPointer = null;
  dragStarted = false;
  if (moved) $("#form").dispatchEvent(new Event("input"));
}
$("#rows").addEventListener("pointerup", finishSubjectDrag);
$("#rows").addEventListener("pointercancel", finishSubjectDrag);
$("#roll").oninput = autoFillStudent;

function closePrintPreview() {
  $("#printPreview").hidden = true;
  document.body.classList.remove("previewing");
}

$("#print").onclick = () => {
  if ($("#report").hidden) return;
  $("#previewReport").innerHTML = $("#report").innerHTML;
  $("#printPreview").hidden = false;
  document.body.classList.add("previewing");
};
$("#previewClose").onclick = closePrintPreview;
$("#previewPrint").onclick = () => print();
addEventListener("afterprint", closePrintPreview);

$("#dashCalculate").onclick = () => {
  const marks = Number($("#dashMarks").value);
  const max = Number($("#dashMax").value);
  if (!(marks >= 0 && max > 0 && marks <= max)) {
    $("#dashGrade").textContent = "Enter valid marks and maximum marks.";
    return;
  }
  const pct = round(marks / max * 100);
  const band = gradeFor(pct, Store.scheme());
  $("#dashGrade").innerHTML = `<span>${pct}%</span><b>${esc(gradeLabel(band.grade))}</b><small>${pct >= Store.scheme().passMark ? "Pass" : "Needs review"}</small>`;
};

$("#rank").onclick = () => {
  const list = $("#list").value.split(/[,\n]+/).map((v) => v.trim()).filter(Boolean).map(Number);
  const mine = Store.students().find((s) => s.id === editId).totals.total;
  if (!list.length || list.some((v) => !(v >= 0))) return $("#rankout").textContent = "Enter valid totals only.";
  if (!list.includes(mine)) list.push(mine);
  const rank = list.filter((v) => v > mine).length + 1;
  $("#rankout").textContent = `Rank ${rank} of ${list.length}. Class average: ${round(list.reduce((a, b) => a + b) / list.length)}`;
};

$("#search").oninput = $("#sort").onchange = $("#filter").onchange = renderRecords;
$("#records").onclick = (e) => {
  const { edit, del, view } = e.target.dataset;
  const all = Store.students();
  if (del && confirm("Delete this record?")) {
    Store.set("grades:students", all.filter((s) => s.id !== +del));
    if (editId === +del) resetForm();
    renderRecords();
  }
  if (edit || view) {
    const s = all.find((x) => x.id === +(edit ?? view));
    resetForm();
    editId = s.id;
    ["school", "name", "roll", "department", "year", "section", "sem", "remarks"].forEach((k) => $("#" + k).value = s[k] ?? "");
    if (!s.department && s.cls) $("#department").value = s.cls;
    $("#rows").innerHTML = "";
    s.subjects.forEach((subject) => addRow(subject, true));
    if (view) renderReport(s);
    go(1);
  }
};

$("#csv").onclick = () => {
  const cell = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [["Name", "Roll", "Department", "Year", "Section", "Percentage", "GPA", "Grade"],
    ...Store.students().map((s) => [s.name, s.roll, s.department ?? s.cls ?? "", s.year ?? "", s.section ?? "", s.totals.percentage, s.totals.gpa, gradeLabel(s.totals.grade)])];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  a.download = "grades.csv";
  a.click();
  URL.revokeObjectURL(a.href);
};

// Recalculate saved results whenever the rules change
function applyScheme(scheme) {
  if (!Store.set("grades:scheme", scheme)) return;
  Store.set("grades:students", Store.students().map((s) => ({ ...s, totals: compute(s.subjects, scheme) })));
  resetForm();
  renderScheme();
  $("#schemePreview").innerHTML = "";
  $("#schemeMsg").textContent = "Rules saved.";
}

function readSchemeDraft() {
  const passValue = $("#passmark").value.trim();
  const passMark = passValue ? Number(passValue) : NaN;
  const bands = [...$("#bands").children].map((row) => {
    const [grade, minimum, points] = row.querySelectorAll("input");
    return {
      grade: grade.value.trim(),
      min: minimum.value.trim() ? Number(minimum.value) : "",
      points: points.value.trim() ? Number(points.value) : ""
    };
  }).sort((a, b) => b.min - a.min);
  return normalizeScheme({ passMark, bands });
}

function previewGradeImpact() {
  const proposed = readSchemeDraft();
  if (!proposed) {
    $("#schemeMsg").textContent = "Use unique minimums from 0 to 100 (lowest must be 0) and points from 0 to 10.";
    $("#schemePreview").innerHTML = "";
    return;
  }
  $("#schemeMsg").textContent = "";
  const students = Store.students();
  const changes = students.map((student) => {
    const before = compute(student.subjects, Store.scheme());
    const after = compute(student.subjects, proposed);
    return { student, before, after };
  }).filter(({ before, after }) =>
    before.grade !== after.grade || before.gpa !== after.gpa || before.pass !== after.pass
  );
  if (!students.length) {
    $("#schemePreview").innerHTML = "<p>No saved students to preview.</p>";
    return;
  }
  $("#schemePreview").innerHTML = changes.length
    ? `<p><b>${changes.length}</b> of ${students.length} saved students would have a different grade, GPA, or pass status.</p>
      <div class="scroll"><table><thead><tr><th>Student</th><th>Grade</th><th>GPA</th><th>Result</th></tr></thead><tbody>
      ${changes.map(({ student, before, after }) => `<tr><td>${esc(student.name)} (${esc(student.roll)})</td>
        <td>${esc(gradeLabel(before.grade))} → ${esc(gradeLabel(after.grade))}</td><td>${before.gpa} → ${after.gpa}</td>
        <td>${before.pass ? "Pass" : "Fail"} → ${after.pass ? "Pass" : "Fail"}</td></tr>`).join("")}</tbody></table></div>`
    : `<p>No saved students would have a different grade, GPA, or pass status.</p>`;
}

function invalidateSchemePreview() {
  if ($("#schemePreview").innerHTML) $("#schemePreview").innerHTML = "<p>Rules changed. Preview the impact again.</p>";
}

$("#previewScheme").onclick = previewGradeImpact;
$("#passmark").addEventListener("input", invalidateSchemePreview);
$("#bands").addEventListener("input", invalidateSchemePreview);

$("#saveScheme").onclick = () => {
  const scheme = readSchemeDraft();
  if (!scheme) return $("#schemeMsg").textContent = "Use unique minimums from 0 to 100 (lowest must be 0) and points from 0 to 10.";
  applyScheme(scheme);
};
$("#resetScheme").onclick = () => applyScheme(DEFAULT_SCHEME);
$("#gradeLanguage").onchange = () => {
  const language = $("#gradeLanguage").value;
  if (!Store.set("grades:gradeLanguage", language)) {
    $("#gradeLanguage").value = Store.get("grades:gradeLanguage", "en");
    return;
  }
  document.querySelectorAll("#bands .row").forEach((row) => {
    row.querySelector(".band-localized").textContent = gradeLabel(row.querySelector("input").value, language);
  });
  const student = Store.students().find((record) => record.id === editId);
  if (student && !$("#report").hidden) renderReport(student);
};
$("#clear").onclick = () => {
  if (!confirm("Delete all student records?")) return;
  Store.set("grades:students", []);
  Store.set("grades:attendance", {});
  resetForm();
};

document.querySelectorAll("[data-page]").forEach((b) => b.onclick = () => go(+b.dataset.page));
$("#menu").onclick = () => {
  const open = $("#sidebar").classList.toggle("open");
  document.body.classList.toggle("nav-list-open", open);
};
document.addEventListener("keydown", (e) => {
  if (e.altKey && ["1", "2", "3", "4", "5", "6", "7", "8", "9"].includes(e.key)) go(e.key - 1);
});
$("#rope").onclick = () => {
  const light = document.documentElement.classList.toggle("light");
  Store.set("grades:theme", light);
  $("#rope").classList.remove("pull");
  void $("#rope").offsetWidth; // restart animation
  $("#rope").classList.add("pull");
};

document.documentElement.classList.toggle("light", Store.get("grades:theme", false));
$("#today").textContent = new Date().toDateString();
resetForm();
go(0);
