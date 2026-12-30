// Local academic workspace modules beyond the original calculator workflows.
(() => {
  const pages = [
    { page: 0, label: "Dashboard", group: "Overview" },
    { page: 1, label: "Marks & Grades", group: "Academic" },
    { page: 2, label: "Students", group: "Academic" },
    { page: 3, label: "Settings", group: "System" },
    { page: 4, label: "Attendance", group: "Academic" },
    { page: 5, label: "Analytics", group: "Overview" },
    { page: 6, label: "Subjects", group: "Academic" },
    { page: 7, label: "Performance", group: "Performance" },
    { page: 8, label: "Reports", group: "Performance" },
    { page: 9, label: "Schedule & Exams", group: "Schedule & Communication" },
    { page: 10, label: "Communications", group: "Schedule & Communication" }
  ];
  const collection = (key) => {
    const data = Store.get(key, []);
    return Array.isArray(data) ? data : [];
  };
  const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const studentById = (id) => Store.students().find((student) => String(student.id) === String(id));
  const averageAttendance = (id) => {
    const values = Object.values(attendance()[id] ?? {}).filter((value) => value !== "holiday");
    return values.length ? round(values.filter(Boolean).length / values.length * 100) : null;
  };
  let latestReport = null;

  function updateHeaderProfile() {
    const profile = Store.get("grades:profile", {});
    const name = profile.name || "Admin";
    $("#profileName").textContent = name;
    $("#profileDropdownName").textContent = profile.name || "Administrator";
    $("#profileDropdownEmail").textContent = profile.email || "Local workspace";
    $("#profileInitial").textContent = name.trim().charAt(0).toUpperCase() || "A";
    $("#adminName").value = profile.name || "";
    $("#adminEmail").value = profile.email || "";
    $("#institutionName").value = profile.institution || "";
  }

  function saveProfile(event) {
    event.preventDefault();
    const profile = {
      name: $("#adminName").value.trim(),
      email: $("#adminEmail").value.trim(),
      institution: $("#institutionName").value.trim()
    };
    if (!profile.name) {
      $("#profileMessage").textContent = "Enter a display name.";
      $("#adminName").focus();
      return;
    }
    if (!Store.set("grades:profile", profile)) return;
    updateHeaderProfile();
    $("#profileMessage").textContent = "Profile saved.";
    toast("Profile saved");
  }

  function renderSubjects() {
    const subjects = collection("grades:subjects").sort((a, b) => a.name.localeCompare(b.name));
    $("#subjectCatalog").innerHTML = subjects.map((subject) => `<option value="${esc(subject.name)}" label="${esc(subject.code)} · ${esc(subject.department)}">`).join("");
    $("#subjects").innerHTML = subjects.map((subject) => `<tr>
      <td>${esc(subject.code)}</td><td>${esc(subject.name)}</td><td>${esc(subject.department || "-")}</td>
      <td>${esc(subject.semester || "-")}</td><td>${subject.max}</td><td>${subject.pass}</td><td>${subject.credits}</td>
      <td><button type="button" data-subject-edit="${esc(subject.id)}">Edit</button><button type="button" data-subject-delete="${esc(subject.id)}">Delete</button></td>
    </tr>`).join("") || `<tr><td colspan="8">No subjects yet. Add your first subject above.</td></tr>`;
  }

  function resetSubjectForm() {
    $("#subjectForm").reset();
    $("#subjectId").value = "";
    $("#subjectMax").value = "100";
    $("#subjectPass").value = "35";
    $("#subjectCredits").value = "1";
    $("#subjectCancel").hidden = true;
  }

  function saveSubject(event) {
    event.preventDefault();
    const subject = {
      id: $("#subjectId").value || makeId(),
      code: $("#subjectCode").value.trim(),
      name: $("#subjectName").value.trim(),
      department: $("#subjectDepartment").value.trim(),
      semester: $("#subjectSemester").value.trim(),
      max: Number($("#subjectMax").value),
      pass: Number($("#subjectPass").value),
      credits: Number($("#subjectCredits").value)
    };
    if (!subject.code || !subject.name || !(subject.max > 0) || !(subject.pass >= 0 && subject.pass <= subject.max) || !(subject.credits > 0)) {
      toast("Check the subject details and marks limits");
      return;
    }
    const subjects = collection("grades:subjects");
    const duplicate = subjects.find((item) => item.code.toLowerCase() === subject.code.toLowerCase() && item.id !== subject.id);
    if (duplicate) {
      toast("Subject code must be unique");
      $("#subjectCode").focus();
      return;
    }
    const index = subjects.findIndex((item) => item.id === subject.id);
    if (index < 0) subjects.push(subject);
    else subjects[index] = subject;
    if (!Store.set("grades:subjects", subjects)) return;
    resetSubjectForm();
    renderSubjects();
    toast(index < 0 ? "Subject added" : "Subject updated");
  }

  function handleSubjectActions(event) {
    const edit = event.target.closest("[data-subject-edit]");
    const remove = event.target.closest("[data-subject-delete]");
    const subjects = collection("grades:subjects");
    if (edit) {
      const subject = subjects.find((item) => item.id === edit.dataset.subjectEdit);
      if (!subject) return;
      ["code", "name", "department", "semester", "max", "pass", "credits"].forEach((key) => {
        const field = key === "code" ? "subjectCode" : key === "name" ? "subjectName" :
          key === "department" ? "subjectDepartment" : key === "semester" ? "subjectSemester" :
          key === "max" ? "subjectMax" : key === "pass" ? "subjectPass" : "subjectCredits";
        $("#" + field).value = subject[key] ?? "";
      });
      $("#subjectId").value = subject.id;
      $("#subjectCancel").hidden = false;
      $("#subjectCode").focus();
    }
    if (remove) {
      const subject = subjects.find((item) => item.id === remove.dataset.subjectDelete);
      if (!subject || !confirm(`Delete subject "${subject.name}" from the catalog? Existing student results will not be changed.`)) return;
      if (!Store.set("grades:subjects", subjects.filter((item) => item.id !== subject.id))) return;
      renderSubjects();
      toast("Subject deleted");
    }
  }

  function fillStudentSelect(select, includeAll = false) {
    const previous = select.value;
    const students = Store.students();
    select.innerHTML = `${includeAll ? `<option value="all">All students</option>` : ""}` +
      students.map((student) => `<option value="${esc(student.id)}">${esc(student.name)} (${esc(student.roll)})</option>`).join("");
    if ([...select.options].some((option) => option.value === previous)) select.value = previous;
  }

  function fillSemesterSelect(select, students, includeAll = true) {
    const previous = select.value;
    const semesters = [...new Set(students.map((student) => student.sem).filter(Boolean))]
      .sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
    select.innerHTML = `${includeAll ? `<option value="all">All semesters</option>` : ""}` +
      semesters.map((semester) => `<option value="${esc(semester)}">Semester ${esc(semester)}</option>`).join("");
    if ([...select.options].some((option) => option.value === previous)) select.value = previous;
  }

  function renderPerformance() {
    const all = Store.students();
    fillSemesterSelect($("#performanceSemester"), all);
    fillStudentSelect($("#progressStudent"));
    fillStudentSelect($("#goalStudent"));
    loadStudentGoal();
    const semester = $("#performanceSemester").value;
    const students = all.filter((student) => semester === "all" || String(student.sem) === semester)
      .sort((a, b) => b.totals.percentage - a.totals.percentage);
    $("#topPerformers").innerHTML = students.slice(0, 3).map((student, index) => `
      <article class="performer-card rank-${index + 1}">
        <span class="rank-number">#${index + 1}</span><strong>${esc(student.name)}</strong>
        <small>${esc(student.department || student.cls || "Student")} · GPA ${student.totals.gpa}</small>
        <b>${student.totals.percentage}%</b>
      </article>`).join("") || `<p class="empty-state">Save student results to see rankings.</p>`;
    $("#rankingTable").innerHTML = students.map((student, index) => `<tr>
      <td>${index + 1}</td><td>${esc(student.name)}</td><td>${esc(student.sem || "-")}</td>
      <td>${student.totals.percentage}%</td><td>${student.totals.gpa}</td><td>${esc(gradeLabel(student.totals.grade))}</td>
    </tr>`).join("") || `<tr><td colspan="6">No performance data yet.</td></tr>`;
    renderStudentProgress();
  }

  function renderStudentProgress() {
    const roll = $("#progressStudent").value;
    const history = Store.students().filter((student) => student.roll === roll)
      .sort((a, b) => String(a.sem).localeCompare(String(b.sem), undefined, { numeric: true }));
    $("#progress").innerHTML = history.map((student) => `
      <div class="progress-entry"><div><strong>Semester ${esc(student.sem || "-")}</strong><span>${student.totals.percentage}% · GPA ${student.totals.gpa}</span></div>
      <div class="progress-track"><i style="width:${Math.max(0, Math.min(100, student.totals.percentage))}%"></i></div></div>
    `).join("") || `<p class="empty-state">Select a student with saved results to view progress.</p>`;
  }

  function storedGoals() {
    const goals = Store.get("grades:goals", {});
    return goals && typeof goals === "object" && !Array.isArray(goals) ? goals : {};
  }

  function configureGoalTarget() {
    const isGpa = $("#goalType").value === "gpa";
    $("#goalTarget").max = isGpa ? "10" : "100";
    $("#goalTarget").step = "0.1";
    $("#goalTarget").placeholder = isGpa ? "e.g. 8.5" : "e.g. 85";
  }

  function loadStudentGoal() {
    const student = studentById($("#goalStudent").value);
    const goal = student ? storedGoals()[student.id] : null;
    $("#goalSaveMessage").textContent = "";
    $("#goalType").value = goal?.type === "percentage" ? "percentage" : "gpa";
    $("#goalTarget").value = goal && Number.isFinite(Number(goal.target)) ? goal.target : "";
    configureGoalTarget();
    renderStudentGoal();
  }

  function renderStudentGoal() {
    const student = studentById($("#goalStudent").value);
    const target = Number($("#goalTarget").value);
    const type = $("#goalType").value;
    const maximum = type === "gpa" ? 10 : 100;
    if (!student) {
      $("#goalMessage").textContent = "Save a student result to start tracking a goal.";
      $("#goalProgress").innerHTML = "";
      return;
    }
    if (!$("#goalTarget").value || !(target > 0 && target <= maximum)) {
      $("#goalMessage").textContent = "Enter a target to see progress and marks needed.";
      $("#goalProgress").innerHTML = "";
      return;
    }
    const current = type === "gpa" ? student.totals.gpa : student.totals.percentage;
    const reached = current >= target;
    let targetPercentage = target;
    if (type === "gpa") {
      const band = [...Store.scheme().bands].sort((a, b) => a.min - b.min).find((item) => item.points >= target);
      if (!band) {
        $("#goalMessage").textContent = "This GPA target is outside the current grading scheme.";
        $("#goalProgress").innerHTML = "";
        return;
      }
      targetPercentage = Math.max(band.min, Store.scheme().passMark);
    }
    const marksNeeded = reached ? 0 : additionalMarksToReach(student.subjects, targetPercentage);
    const progress = Math.max(0, Math.min(100, current / target * 100));
    $("#goalMessage").textContent = reached
      ? "Goal reached."
      : marksNeeded === null
        ? `This target is not reachable with the current maximum marks; ${targetPercentage}% is required.`
        : `About ${marksNeeded} additional marks across subjects are needed to reach ${targetPercentage}%.`;
    $("#goalProgress").innerHTML = `<div class="goal-progress-copy"><span>Current ${type === "gpa" ? "GPA" : "percentage"}: ${current}${type === "percentage" ? "%" : ""}</span><b>Target: ${target}${type === "percentage" ? "%" : ""}</b></div>
      <div class="progress-track" role="progressbar" aria-label="Goal progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><i style="width:${progress}%"></i></div>`;
  }

  function saveStudentGoal() {
    const student = studentById($("#goalStudent").value);
    const type = $("#goalType").value;
    const target = Number($("#goalTarget").value);
    const maximum = type === "gpa" ? 10 : 100;
    if (!student || !Number.isFinite(target) || !(target > 0 && target <= maximum)) {
      $("#goalSaveMessage").textContent = `Choose a student and enter a ${type === "gpa" ? "GPA from 0.1 to 10" : "percentage from 0.1 to 100"}.`;
      return;
    }
    const goals = { ...storedGoals(), [student.id]: { type, target } };
    if (!Store.set("grades:goals", goals)) return;
    renderStudentGoal();
    $("#goalSaveMessage").textContent = "Goal saved.";
  }

  function renderSchedule() {
    const timetable = collection("grades:timetable").sort((a, b) => a.day.localeCompare(b.day) || a.start.localeCompare(b.start));
    const exams = collection("grades:exams").sort((a, b) => a.date.localeCompare(b.date));
    $("#timetableRows").innerHTML = timetable.map((slot) => `<tr>
      <td>${esc(slot.day)}</td><td>${esc(slot.start)}–${esc(slot.end)}</td><td>${esc(slot.subject)}</td>
      <td>${esc(slot.location || "-")}</td><td>${esc(slot.faculty || "-")}</td><td><button type="button" data-slot-delete="${esc(slot.id)}">Remove</button></td>
    </tr>`).join("") || `<tr><td colspan="6">No timetable slots added yet.</td></tr>`;
    $("#examRows").innerHTML = exams.map((exam) => `<tr>
      <td>${esc(exam.name)}</td><td>${esc(exam.subject)}</td><td>${esc(exam.date)}</td>
      <td>${esc(exam.resultDate || "-")}</td><td><span class="status-pill">${esc(exam.status)}</span></td>
      <td><button type="button" data-exam-delete="${esc(exam.id)}">Remove</button></td>
    </tr>`).join("") || `<tr><td colspan="6">No examinations scheduled.</td></tr>`;
  }

  function addTimetableSlot(event) {
    event.preventDefault();
    const slot = {
      id: makeId(),
      subject: $("#scheduleSubject").value.trim(),
      day: $("#scheduleDay").value.trim(),
      start: $("#scheduleStart").value,
      end: $("#scheduleEnd").value,
      location: $("#scheduleLocation").value.trim(),
      faculty: $("#scheduleFaculty").value.trim()
    };
    if (!slot.subject || !slot.day || !slot.start || !slot.end || slot.end <= slot.start) {
      toast("Enter a subject, day, and valid time range");
      return;
    }
    const slots = collection("grades:timetable");
    slots.push(slot);
    if (!Store.set("grades:timetable", slots)) return;
    $("#timetableForm").reset();
    renderSchedule();
    toast("Timetable slot added");
  }

  function addExam(event) {
    event.preventDefault();
    const exam = {
      id: makeId(),
      name: $("#examName").value.trim(),
      subject: $("#examSubject").value.trim(),
      date: $("#examDate").value,
      resultDate: $("#examResultDate").value,
      status: $("#examStatus").value
    };
    if (!exam.name || !exam.subject || !exam.date) {
      toast("Enter an examination name, subject, and date");
      return;
    }
    const exams = collection("grades:exams");
    exams.push(exam);
    if (!Store.set("grades:exams", exams)) return;
    $("#examForm").reset();
    renderSchedule();
    renderDashboardWorkspace();
    toast("Examination added");
  }

  function handleScheduleActions(event) {
    const slot = event.target.closest("[data-slot-delete]");
    const exam = event.target.closest("[data-exam-delete]");
    if (slot) {
      if (!confirm("Remove this timetable slot?")) return;
      if (!Store.set("grades:timetable", collection("grades:timetable").filter((item) => item.id !== slot.dataset.slotDelete))) return;
      renderSchedule();
    }
    if (exam) {
      if (!confirm("Remove this examination?")) return;
      if (!Store.set("grades:exams", collection("grades:exams").filter((item) => item.id !== exam.dataset.examDelete))) return;
      renderSchedule();
      renderDashboardWorkspace();
    }
  }

  function renderCommunications() {
    const announcements = collection("grades:announcements").sort((a, b) => b.date.localeCompare(a.date));
    const readIds = new Set(collection("grades:notificationRead"));
    const unread = announcements.filter((item) => !readIds.has(item.id));
    $("#notificationCount").textContent = unread.length > 9 ? "9+" : String(unread.length);
    $("#notificationCount").hidden = unread.length === 0;
    $("#announcements").innerHTML = announcements.map((item) => `<article class="announcement">
      <div class="announcement-meta"><span class="status-pill priority-${item.priority.toLowerCase()}">${esc(item.priority)}</span><time>${esc(item.date)}</time></div>
      <h4>${esc(item.title)}</h4><p>${esc(item.description)}</p><small>${esc(item.audience)}</small>
      <button type="button" data-announcement-delete="${esc(item.id)}">Delete</button>
    </article>`).join("") || `<p class="empty-state">No announcements published yet.</p>`;
    $("#notifications").innerHTML = announcements.slice(0, 8).map((item) => `<button type="button" class="notification-item${readIds.has(item.id) ? "" : " unread"}" data-notification-read="${esc(item.id)}">
      <span>${esc(item.title)}</span><small>${esc(item.date)} · ${esc(item.priority)}</small>
    </button>`).join("") || `<p class="empty-state">No notifications yet.</p>`;
  }

  function publishAnnouncement(event) {
    event.preventDefault();
    const item = {
      id: makeId(),
      title: $("#announcementTitle").value.trim(),
      description: $("#announcementDescription").value.trim(),
      audience: $("#announcementAudience").value,
      priority: $("#announcementPriority").value,
      date: $("#announcementDate").value
    };
    if (!item.title || !item.description || !item.date) {
      toast("Complete the announcement details");
      return;
    }
    const announcements = collection("grades:announcements");
    announcements.push(item);
    if (!Store.set("grades:announcements", announcements)) return;
    $("#announcementForm").reset();
    $("#announcementDate").value = new Date().toISOString().slice(0, 10);
    renderCommunications();
    renderDashboardWorkspace();
    toast("Announcement published");
  }

  function handleAnnouncementActions(event) {
    const notification = event.target.closest("[data-notification-read]");
    const remove = event.target.closest("[data-announcement-delete]");
    if (notification) {
      const readIds = new Set(collection("grades:notificationRead"));
      readIds.add(notification.dataset.notificationRead);
      if (!Store.set("grades:notificationRead", [...readIds])) return;
      renderCommunications();
    }
    if (remove) {
      if (!confirm("Delete this announcement?")) return;
      if (!Store.set("grades:announcements", collection("grades:announcements").filter((item) => item.id !== remove.dataset.announcementDelete))) return;
      renderCommunications();
      renderDashboardWorkspace();
    }
  }

  function announcementReadAll() {
    const ids = collection("grades:announcements").map((item) => item.id);
    if (!Store.set("grades:notificationRead", ids)) return;
    renderCommunications();
    toast("All notifications marked as read");
  }

  function setReportRows(headers, rows, title) {
    latestReport = { headers, rows, title };
    $("#reportOutput").innerHTML = `<h3>${esc(title)}</h3><div class="scroll"><table><thead><tr>${headers.map((header) => `<th>${esc(header)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell ?? "-")}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${headers.length}">No matching data.</td></tr>`}</tbody></table></div>`;
  }

  function generateReport(event) {
    if (event) event.preventDefault();
    fillStudentSelect($("#reportStudent"));
    fillSemesterSelect($("#reportSemester"), Store.students());
    const type = $("#reportType").value;
    const semester = $("#reportSemester").value;
    const students = Store.students().filter((student) => semester === "all" || String(student.sem) === semester);
    if (type === "student") {
      const student = studentById($("#reportStudent").value);
      if (!student) return setReportRows(["Student"], [], "Individual student report");
      const rows = student.subjects.map((subject) => [
        student.name, student.roll, student.sem || "-", subject.name, `${subject.marks} / ${subject.max}`,
        `${round(subject.marks / subject.max * 100)}%`, student.totals.gpa, gradeLabel(student.totals.grade)
      ]);
      return setReportRows(["Student", "ID", "Semester", "Subject", "Marks", "Percent", "GPA", "Grade"], rows, `Student report: ${student.name}`);
    }
    if (type === "subject") {
      const subjects = new Map();
      students.flatMap((student) => student.subjects.map((subject) => ({ student, subject }))).forEach(({ student, subject }) => {
        const key = subject.name.toLowerCase();
        if (!subjects.has(key)) subjects.set(key, { name: subject.name, results: [] });
        subjects.get(key).results.push({ student, subject });
      });
      const rows = [...subjects.values()].map(({ name, results }) => [
        name, results.length, `${average(results.map(({ subject }) => subject.marks / subject.max * 100))}%`,
        `${average(results.map(({ student }) => student.totals.gpa))}`
      ]);
      return setReportRows(["Subject", "Entries", "Average marks", "Average student GPA"], rows, "Subject performance report");
    }
    if (type === "attendance") {
      const data = attendance();
      const rows = Store.students().map((student) => {
        const entries = Object.entries(data[student.id] ?? {}).filter(([, value]) => value !== "holiday");
        const present = entries.filter(([, value]) => value).length;
        return [student.name, student.roll, entries.length, present, entries.length - present, averageAttendance(student.id) === null ? "No data" : `${averageAttendance(student.id)}%`];
      });
      return setReportRows(["Student", "ID", "Sessions", "Present", "Absent", "Attendance"], rows, "Attendance report");
    }
    const rows = students.map((student) => [
      student.name, student.roll, student.department || student.cls || "-", student.sem || "-",
      student.totals.total, student.totals.max, `${student.totals.percentage}%`, student.totals.gpa,
      gradeLabel(student.totals.grade), student.totals.pass ? "Pass" : "Fail"
    ]);
    setReportRows(["Student", "ID", "Department", "Semester", "Marks", "Maximum", "Percent", "GPA", "Grade", "Result"], rows, "Class performance report");
  }

  const average = (values) => values.length ? round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;

  function exportReport() {
    generateReport();
    if (!latestReport) return;
    const cell = (value) => `"${String(value ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const csv = [latestReport.headers, ...latestReport.rows].map((row) => row.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${latestReport.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function printReport() {
    generateReport();
    document.body.classList.add("print-workspace-report");
    print();
  }

  function renderDashboardWorkspace() {
    const students = [...Store.students()];
    const top = students.sort((a, b) => b.totals.percentage - a.totals.percentage).slice(0, 5);
    $("#dashboardLeaders").innerHTML = top.map((student, index) => `<div class="leader-row">
      <span>#${index + 1}</span><strong>${esc(student.name)}</strong><small>GPA ${student.totals.gpa}</small><b>${student.totals.percentage}%</b>
    </div>`).join("") || `<p class="empty-state">Student rankings appear after results are saved.</p>`;
    const exams = collection("grades:exams").filter((exam) => exam.status !== "Completed" && exam.status !== "Results published")
      .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
    $("#dashboardEvents").innerHTML = exams.map((exam) => `<div class="event-row"><time>${esc(exam.date)}</time><span><strong>${esc(exam.name)}</strong><small>${esc(exam.subject)} · ${esc(exam.status)}</small></span></div>`)
      .join("") || `<p class="empty-state">No upcoming examinations. Add an exam from Schedule.</p>`;
    const activity = students.map((student) => ({
      timestamp: Date.parse(student.savedAt || ""),
      text: `${student.name} · marks updated`,
      label: `${student.totals.percentage}%`
    }));
    collection("grades:announcements").forEach((item) => activity.push({
      timestamp: Date.parse(item.date || ""),
      text: `Announcement · ${item.title}`,
      label: item.priority
    }));
    Object.entries(attendance()).forEach(([id, entries]) => {
      const student = studentById(id);
      if (!student) return;
      Object.entries(entries).forEach(([date, value]) => {
        if (value === "holiday") return;
        activity.push({
          timestamp: Date.parse(date),
          text: `${student.name} · attendance ${value ? "present" : "absent"}`,
          label: date
        });
      });
    });
    const recent = activity.filter((item) => Number.isFinite(item.timestamp))
      .sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);
    $("#recent").innerHTML = recent.map((item) => `<li>${esc(item.text)} <b>${esc(item.label)}</b></li>`).join("")
      || `<li>No activity yet. Save results, mark attendance, or publish an announcement.</li>`;
  }

  function renderDashboard() {
    renderDashboardWorkspace();
  }

  function renderAllWorkspacePages() {
    seedSubjectCatalog();
    updateHeaderProfile();
    renderSubjects();
    renderPerformance();
    renderSchedule();
    renderCommunications();
    fillStudentSelect($("#reportStudent"));
    fillSemesterSelect($("#reportSemester"), Store.students());
    $("#reportStudent").disabled = true;
    $("#announcementDate").value = $("#announcementDate").value || new Date().toISOString().slice(0, 10);
    renderDashboardWorkspace();
  }

  function seedSubjectCatalog() {
    if (collection("grades:subjects").length) return;
    const subjects = new Map();
    Store.students().forEach((student) => student.subjects.forEach((subject) => {
      const key = subject.name.trim().toLowerCase();
      if (!key || subjects.has(key)) return;
      const base = subject.name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 12) || "SUB";
      let code = base;
      let suffix = 2;
      while ([...subjects.values()].some((item) => item.code === code)) code = `${base.slice(0, 12 - String(suffix).length)}-${suffix++}`;
      subjects.set(key, {
        id: makeId(),
        code,
        name: subject.name,
        department: student.department ?? student.cls ?? "",
        semester: student.sem || "",
        max: Number(subject.max),
        pass: Store.scheme().passMark,
        credits: Number(subject.credit)
      });
    }));
    if (subjects.size) Store.set("grades:subjects", [...subjects.values()]);
  }

  function globalSearch(event) {
    const query = event.target.value.trim().toLowerCase();
    const results = $("#globalSearchResults");
    if (!query) {
      results.hidden = true;
      results.innerHTML = "";
      return;
    }
    const found = [];
    pages.filter((page) => page.label.toLowerCase().includes(query)).forEach((page) =>
      found.push({ page: page.page, label: page.label, detail: `${page.group} page` }));
    Store.students().filter((student) => `${student.name} ${student.roll} ${student.department ?? student.cls ?? ""}`.toLowerCase().includes(query))
      .slice(0, 5).forEach((student) => found.push({ page: 2, label: student.name, detail: `Student · ${student.roll}`, id: student.id }));
    collection("grades:subjects").filter((subject) => `${subject.name} ${subject.code}`.toLowerCase().includes(query))
      .slice(0, 4).forEach((subject) => found.push({ page: 6, label: subject.name, detail: `Subject · ${subject.code}` }));
    collection("grades:announcements").filter((item) => `${item.title} ${item.description}`.toLowerCase().includes(query))
      .slice(0, 3).forEach((item) => found.push({ page: 10, label: item.title, detail: "Announcement" }));
    results.innerHTML = found.slice(0, 8).map((item) => `<button type="button" role="option" data-search-page="${item.page}" ${item.id ? `data-search-student="${esc(item.id)}"` : ""}>
      <span>${esc(item.label)}</span><small>${esc(item.detail)}</small>
    </button>`).join("") || `<p>No matches found.</p>`;
    results.hidden = false;
  }

  function parseCsv(text) {
      const rows = [];
      let row = [], cell = "", quoted = false;
      for (let index = 0; index < text.length; index += 1) {
        const character = text[index];
        if (quoted) {
          if (character === '"' && text[index + 1] === '"') {
            cell += '"';
            index += 1;
          } else if (character === '"') quoted = false;
          else cell += character;
        } else if (character === '"' && !cell) quoted = true;
        else if (character === ",") {
          row.push(cell);
          cell = "";
        } else if (character === "\n" || character === "\r") {
          if (character === "\r" && text[index + 1] === "\n") index += 1;
          row.push(cell);
          if (row.some((value) => value.trim())) rows.push(row);
          row = [];
          cell = "";
        } else cell += character;
      }
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      return rows;
  }

  async function importStudents(event) {
      const input = event.target;
      const file = input.files[0];
      if (!file) return;
      try {
        const rows = parseCsv(await file.text());
        if (rows.length < 2) throw new Error("The CSV must include a header and at least one subject row.");
        const headers = rows[0].map((value, index) => value.trim().replace(/^\uFEFF/, "").toLowerCase().replace(/[\s_-]+/g, "") || `column${index}`);
        const column = (name) => headers.indexOf(name);
        const required = ["name", "roll", "subject", "marks", "max"];
        const missing = required.filter((name) => column(name) < 0);
        if (column("credits") < 0 && column("credit") < 0) missing.push("credits");
        if (missing.length) throw new Error(`Missing CSV columns: ${missing.join(", ")}.`);
        const records = new Map();
        rows.slice(1).forEach((values, index) => {
          const get = (name, alternate) => {
            const position = column(name) >= 0 ? column(name) : alternate ? column(alternate) : -1;
            return position < 0 ? "" : (values[position] ?? "").trim();
          };
          const name = get("name"), roll = get("roll"), semester = get("semester", "sem");
          const subjectName = get("subject"), rawMarks = get("marks"), marks = Number(rawMarks), max = Number(get("max"));
          const credits = Number(get("credits", "credit") || 1);
          if (!name || !roll || !subjectName || !rawMarks || !(max > 0) || !(marks >= 0 && marks <= max) || !(credits > 0)) {
            throw new Error(`Invalid student or marks data on CSV row ${index + 2}.`);
          }
          const key = `${roll.toLowerCase()}|${semester.toLowerCase()}`;
          if (!records.has(key)) records.set(key, {
            id: null, name, roll, department: get("department", "cls"), cls: get("department", "cls"), year: get("year"), section: get("section"),
            sem: semester, school: get("school"), remarks: get("remarks"), subjects: []
          });
          const student = records.get(key);
          if (student.name.toLowerCase() !== name.toLowerCase()) throw new Error(`Student name mismatch for ID ${roll} on CSV row ${index + 2}.`);
          if (student.subjects.some((subject) => subject.name.toLowerCase() === subjectName.toLowerCase())) {
            throw new Error(`Duplicate subject for ${roll} on CSV row ${index + 2}.`);
          }
          if (student.subjects.length >= 15) throw new Error(`Student ${roll} exceeds the 15-subject limit on CSV row ${index + 2}.`);
          student.subjects.push({ name: subjectName, marks, max, credit: credits });
        });

        const existing = Store.students();
        const keyFor = (student) => `${student.roll.toLowerCase()}|${String(student.sem || "").toLowerCase()}`;
        const existingByKey = new Map(existing.map((student) => [keyFor(student), student]));
        const overwrites = [...records.keys()].filter((key) => existingByKey.has(key));
        if (overwrites.length && !confirm(`This CSV will replace ${overwrites.length} existing student record${overwrites.length === 1 ? "" : "s"}. Continue?`)) return;
        let nextId = Date.now();
        const imported = [...records.entries()].map(([key, student]) => {
          const previous = existingByKey.get(key);
          return {
            ...student,
            id: previous?.id ?? nextId++,
            savedAt: new Date().toISOString(),
            totals: compute(student.subjects, Store.scheme())
          };
        });
        const replacedKeys = new Set(records.keys());
        const result = [...existing.filter((student) => !replacedKeys.has(keyFor(student))), ...imported];
        if (!Store.set("grades:students", result)) return;
        refreshStudentDatalist();
        $("#studentImportMessage").textContent = `Imported ${imported.length} student record${imported.length === 1 ? "" : "s"}.`;
        renderRecords();
        renderDashboard();
        renderDashboardWorkspace();
        renderPerformance();
        toast("Student CSV imported");
      } catch (error) {
        $("#studentImportMessage").textContent = error.message || "Could not import this CSV.";
      } finally {
        input.value = "";
      }
  }

  function downloadStudentTemplate() {
      const csv = "name,roll,department,year,section,semester,subject,marks,max,credits,remarks\r\n";
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "eduly-student-import-template.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function runGlobalSearch(event) {
    const result = event.target.closest("[data-search-page]");
    if (!result) return;
    const page = Number(result.dataset.searchPage);
    $("#globalSearchResults").hidden = true;
    $("#globalSearch").value = "";
    go(page);
    if (result.dataset.searchStudent) {
      const student = studentById(result.dataset.searchStudent);
      if (student) {
        $("#studentDepartment").value = "all";
        $("#filter").value = "all";
        $("#search").value = student.roll;
        renderRecords();
        openStudentProfile(student.id);
      }
    }
  }

  function openStudentProfile(id) {
    const student = studentById(id);
    if (!student) return;
    const subjects = student.subjects.map((subject) => `<tr><td>${esc(subject.name)}</td><td>${subject.marks} / ${subject.max}</td><td>${round(subject.marks / subject.max * 100)}%</td></tr>`).join("");
    const attendancePct = averageAttendance(student.id);
    $("#studentProfileContent").innerHTML = `<p class="eyebrow">Student profile</p><h2 id="studentProfileTitle">${esc(student.name)}</h2>
      <div class="profile-facts"><span><small>Student ID</small><b>${esc(student.roll)}</b></span><span><small>Department</small><b>${esc(student.department || student.cls || "-")}</b></span>
      <span><small>Semester</small><b>${esc(student.sem || "-")}</b></span><span><small>Year / Section</small><b>${esc(student.year || "-")} / ${esc(student.section || "-")}</b></span>
      <span><small>Attendance</small><b>${attendancePct === null ? "No data" : attendancePct + "%"}</b></span><span><small>Overall GPA</small><b>${student.totals.gpa}</b></span></div>
      <div class="table-actions"><button type="button" class="primary" data-profile-edit="${esc(student.id)}">Edit student</button><button type="button" data-profile-report="${esc(student.id)}">View report card</button></div>
      <div class="scroll"><table><thead><tr><th>Subject</th><th>Marks</th><th>Percentage</th></tr></thead><tbody>${subjects}</tbody></table></div>
      <p>${esc(student.remarks || "No teacher remarks recorded.")}</p>`;
    $("#studentProfile").hidden = false;
    $("#studentProfileClose").focus();
  }

  function profileActions(event) {
    const edit = event.target.closest("[data-profile-edit]");
    const report = event.target.closest("[data-profile-report]");
    if (edit) {
      const button = document.querySelector(`#records [data-edit="${CSS.escape(edit.dataset.profileEdit)}"]`);
      $("#studentProfile").hidden = true;
      button?.click();
    }
    if (report) {
      const button = document.querySelector(`#records [data-view="${CSS.escape(report.dataset.profileReport)}"]`);
      $("#studentProfile").hidden = true;
      button?.click();
    }
  }

  function toggleProfileMenu() {
    const open = $("#profileDropdown").hidden;
    $("#profileDropdown").hidden = !open;
    $("#profileButton").setAttribute("aria-expanded", String(open));
  }

  function toggleSidebar(event) {
    const collapsed = document.body.classList.toggle("sidebar-collapsed");
    document.body.classList.toggle("nav-list-open", !collapsed);
    $("#sidebarCollapse").setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
    $("#sidebarCollapse").title = collapsed ? "Expand sidebar" : "Collapse sidebar";
    document.querySelectorAll("#sidebar .nav-group-toggle").forEach((button) => {
      button.nextElementSibling.inert = !collapsed && button.getAttribute("aria-expanded") !== "true";
    });
  }

  function updateNavGroup(event) {
    const button = event.target.closest(".nav-group-toggle");
    if (!button) return;
    const expanded = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(expanded));
    button.nextElementSibling.inert = !expanded && !document.body.classList.contains("sidebar-collapsed");
  }

  function navUpdates() {
    const currentPage = pages.find((item) => item.label === $("#title").textContent);
    const button = document.querySelector(`#sidebar [data-page="${currentPage?.page ?? 0}"]`);
    $("#breadcrumbCurrent").textContent = currentPage?.label || $("#title").textContent;
    const group = currentPage?.group || "Overview";
    document.querySelector(".breadcrumbs>span:first-child").textContent = group;
    if (button) {
      document.querySelectorAll("#sidebar [data-page]").forEach((item) => {
        if (item === button) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
    }
  }

  $("#profileForm").addEventListener("submit", saveProfile);
  $("#profileSettings").onclick = () => {
    $("#profileDropdown").hidden = true;
    $("#profileButton").setAttribute("aria-expanded", "false");
    go(3);
    $("#adminName").focus();
  };
  $("#profileButton").onclick = toggleProfileMenu;
  $("#sidebarCollapse").onclick = toggleSidebar;
  $("#sidebar").addEventListener("click", updateNavGroup);
  $("#subjectForm").addEventListener("submit", saveSubject);
  $("#subjectCancel").onclick = resetSubjectForm;
  $("#subjects").addEventListener("click", handleSubjectActions);
  $("#rows").addEventListener("change", (event) => {
    if (event.target.dataset.key !== "name") return;
    const subject = collection("grades:subjects").find((item) => item.name.toLowerCase() === event.target.value.trim().toLowerCase());
    if (!subject) return;
    const fields = event.target.closest(".row").querySelectorAll("input");
    fields[2].value = subject.max;
    fields[3].value = subject.credits;
    $("#form").dispatchEvent(new Event("input"));
  });
  $("#performanceSemester").onchange = renderPerformance;
  $("#progressStudent").onchange = renderStudentProgress;
  $("#goalStudent").onchange = loadStudentGoal;
  $("#goalType").onchange = () => { $("#goalSaveMessage").textContent = ""; configureGoalTarget(); renderStudentGoal(); };
  $("#goalTarget").oninput = () => { $("#goalSaveMessage").textContent = ""; renderStudentGoal(); };
  $("#saveGoal").onclick = saveStudentGoal;
  $("#timetableForm").addEventListener("submit", addTimetableSlot);
  $("#examForm").addEventListener("submit", addExam);
  $("#timetableRows").addEventListener("click", handleScheduleActions);
  $("#examRows").addEventListener("click", handleScheduleActions);
  $("#announcementForm").addEventListener("submit", publishAnnouncement);
  $("#announcements").addEventListener("click", handleAnnouncementActions);
  $("#notifications").addEventListener("click", handleAnnouncementActions);
  $("#markAllRead").onclick = announcementReadAll;
  $("#notificationButton").onclick = () => {
    go(10);
    $("#notifications").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  $("#reportForm").addEventListener("submit", generateReport);
  $("#reportType").onchange = () => {
    fillStudentSelect($("#reportStudent"));
    $("#reportStudent").disabled = $("#reportType").value !== "student";
  };
  $("#reportCsv").onclick = exportReport;
  $("#reportPrint").onclick = printReport;
  $("#globalSearch").addEventListener("input", globalSearch);
  $("#globalSearchResults").addEventListener("click", runGlobalSearch);
  $("#studentProfileClose").onclick = () => { $("#studentProfile").hidden = true; };
  $("#studentProfile").addEventListener("click", (event) => {
    if (event.target === $("#studentProfile")) $("#studentProfile").hidden = true;
  });
  $("#studentProfileContent").addEventListener("click", profileActions);
  $("#studentImport").addEventListener("change", importStudents);
  $("#studentImportTemplate").onclick = downloadStudentTemplate;
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".profile-menu")) {
      $("#profileDropdown").hidden = true;
      $("#profileButton").setAttribute("aria-expanded", "false");
    }
    if (!event.target.closest(".global-search")) $("#globalSearchResults").hidden = true;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      $("#studentProfile").hidden = true;
      $("#profileDropdown").hidden = true;
      $("#globalSearchResults").hidden = true;
      const drawerOpen = $("#sidebar").classList.contains("open");
      $("#sidebar").classList.remove("open");
      if (drawerOpen) document.body.classList.remove("nav-list-open");
    }
  });
  $("#records").addEventListener("click", (event) => {
    const button = event.target.closest("[data-profile]");
    if (button) openStudentProfile(button.dataset.profile);
  });
  document.querySelectorAll("#sidebar [data-page], [data-page]:not(#sidebar [data-page])").forEach((button) => {
    button.addEventListener("click", () => {
      $("#sidebar").classList.remove("open");
      setTimeout(navUpdates, 0);
    });
  });
  addEventListener("afterprint", () => document.body.classList.remove("print-workspace-report"));

  window.renderSubjects = renderSubjects;
  window.renderPerformance = renderPerformance;
  window.renderSchedule = renderSchedule;
  window.renderCommunications = renderCommunications;
  window.renderDashboardWorkspace = renderDashboard;
  window.renderReports = generateReport;
  window.openStudentProfile = openStudentProfile;
  window.updateWorkspaceNavigation = navUpdates;
  renderAllWorkspacePages();
  navUpdates();
})();
