// Attendance, target GPA planner, backup and restore
const attendance = () => Store.get("grades:attendance", {});
const DEFAULT_GOVERNMENT_HOLIDAYS = [
  "2026-01-26", "2026-03-04", "2026-04-03", "2026-04-14",
  "2026-05-01", "2026-08-15", "2026-09-04", "2026-10-02",
  "2026-10-20", "2026-11-08", "2026-11-24", "2026-12-25"
];
const governmentHolidays = () => {
  const saved = Store.get("grades:holidays", DEFAULT_GOVERNMENT_HOLIDAYS);
  return Array.isArray(saved) ? saved : DEFAULT_GOVERNMENT_HOLIDAYS;
};
let attendanceCalendarMonth = null;
let attendanceCalendarStudent = null;

function isAutomaticHoliday(date) {
  if (!date) return false;
  const day = new Date(date + "T00:00:00").getDay();
  return day === 0 || governmentHolidays().includes(date);
}

function renderAttendanceCalendar() {
  const studentId = $("#who").value;
  if (!attendanceCalendarMonth || attendanceCalendarStudent !== studentId) {
    const selected = $("#date").value ? new Date($("#date").value + "T00:00:00") : new Date();
    attendanceCalendarMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
    attendanceCalendarStudent = studentId;
  }
  const year = attendanceCalendarMonth.getFullYear();
  const month = attendanceCalendarMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const entries = attendance()[studentId] ?? {};
  $("#attendanceMonthLabel").textContent = attendanceCalendarMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    .map((day) => `<span class="attendance-weekday" aria-hidden="true">${day}</span>`);
  const blanks = Array.from({ length: firstDay }, () => `<span class="attendance-calendar-empty" aria-hidden="true"></span>`);
  const dates = Array.from({ length: days }, (_, index) => {
    const day = index + 1;
    const value = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const stored = entries[value];
    const status = stored === "holiday" || (stored === undefined && isAutomaticHoliday(value))
      ? "holiday"
      : stored === true ? "present" : stored === false ? "absent" : "unmarked";
    const selected = $("#date").value === value;
    const label = new Date(year, month, day).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
    return `<button type="button" class="attendance-day attendance-${status}${selected ? " selected" : ""}" data-attendance-date="${value}" aria-pressed="${selected}" aria-label="${label}: ${status}" title="${label}: ${status}" ${studentId ? "" : "disabled"}>${day}</button>`;
  });
  $("#attendanceCalendar").innerHTML = [...weekdays, ...blanks, ...dates].join("");
}

function changeAttendanceMonth(offset) {
  if (!attendanceCalendarMonth) {
    const selected = $("#date").value ? new Date($("#date").value + "T00:00:00") : new Date();
    attendanceCalendarMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
  }
  attendanceCalendarMonth = new Date(attendanceCalendarMonth.getFullYear(), attendanceCalendarMonth.getMonth() + offset, 1);
  attendanceCalendarStudent = $("#who").value;
  renderAttendanceCalendar();
}

function renderAttendance() {
  const students = Store.students();
  const chosen = $("#who").value;
  $("#who").innerHTML = students.map((s) => `<option value="${s.id}">${esc(s.name)} (${esc(s.roll)})</option>`).join("");
  if (students.length) {
    $("#who").value = students.some((s) => String(s.id) === chosen) ? chosen : String(students[0].id);
  }
  const data = attendance();
  const date = $("#date").value;
  const today = students.map((student) => data[student.id]?.[date]).filter((value) => value !== undefined && value !== "holiday");
  const presentToday = today.filter(Boolean).length;
  const percent = (id) => {
    const days = Object.values(data[id] ?? {}).filter((value) => value !== "holiday");
    return days.length ? round(days.filter(Boolean).length / days.length * 100) : null;
  };
  const attendanceRates = students.map((student) => percent(student.id)).filter((value) => value !== null);
  $("#attendanceOverview").innerHTML = [
    ["Students", students.length],
    ["Present today", presentToday],
    ["Absent today", today.length - presentToday],
    ["Average attendance", attendanceRates.length ? `${round(attendanceRates.reduce((sum, value) => sum + value, 0) / attendanceRates.length)}%` : "—"]
  ].map(([label, value]) => `<div class="stat mini-stat"><small>${label}</small><strong>${value}</strong></div>`).join("");
  $("#attendanceRoster").innerHTML = students.map((student) => {
    const value = data[student.id]?.[date];
    const status = value === "holiday" ? "Holiday" : value === true ? "Present" : value === false ? "Absent" : "Not marked";
    return `<tr><td>${esc(student.name)}</td><td>${esc(student.roll)}</td><td>${status}</td><td>
      <button type="button" data-attendance-student="${esc(student.id)}" data-attendance-value="present">Present</button>
      <button type="button" data-attendance-student="${esc(student.id)}" data-attendance-value="absent">Absent</button></td></tr>`;
  }).join("") || `<tr><td colspan="4">Save students in Marks &amp; Grades before taking attendance.</td></tr>`;
  const history = Object.entries(data[$("#who").value] ?? {}).sort().reverse();
  $("#holiday").checked = data[$("#who").value]?.[$("#date").value] === "holiday";
  $("#history").innerHTML = history.map(([date, value]) =>
    `<li><b>${esc(date)}</b><span>${value === "holiday" ? "Holiday" : value ? "Present" : "Absent"}</span></li>`
  ).join("") || "<li>No attendance marked yet.</li>";
  $("#summary").innerHTML = students.map((s) => {
    const p = percent(s.id);
    return `<p>${esc(s.name)}: ${p === null ? "no data" : p + "%" + (p < 75 ? " (low attendance)" : "")}</p>`;
  }).join("") || "<p>Save a student in the Calculator first.</p>";
  renderAttendanceCalendar();
}

function mark(present) {
  const id = $("#who").value, date = $("#date").value;
  if (!id || !date) return alert("Choose a student and a date.");
  const data = attendance();
  data[id] = { ...data[id], [date]: present };
  if (!Store.set("grades:attendance", data)) return;
  $("#attendanceStatus").textContent = present === "holiday" ? "Date marked as a holiday." : present ? "Date marked present." : "Date marked absent.";
  renderAttendance();
}

function markAllAttendance(present) {
  const students = Store.students();
  const date = $("#date").value;
  if (!students.length || !date) {
    $("#attendanceStatus").textContent = "Save students and choose a date first.";
    return;
  }
  const data = attendance();
  students.forEach((student) => {
    data[student.id] = { ...(data[student.id] ?? {}), [date]: present };
  });
  if (!Store.set("grades:attendance", data)) return;
  $("#attendanceStatus").textContent = `Marked ${students.length} student${students.length === 1 ? "" : "s"} ${present ? "present" : "absent"}.`;
  renderAttendance();
}

function syncAttendanceDate() {
  const id = $("#who").value, date = $("#date").value;
  if (!id || !date) return;
  const data = attendance();
  const automaticHoliday = isAutomaticHoliday(date);
  const existing = data[id]?.[date];
  if (!(date in (data[id] ?? {})) || (automaticHoliday && existing !== "holiday")) {
    data[id] = { ...(data[id] ?? {}), [date]: automaticHoliday ? "holiday" : true };
    if (!Store.set("grades:attendance", data)) return;
  }
  renderAttendance();
}

function openAttendance() {
  renderAttendance();
  syncAttendanceDate();
}

$("#present").onclick = () => mark(true);
$("#absent").onclick = () => mark(false);
$("#markAllPresent").onclick = () => markAllAttendance(true);
$("#markAllAbsent").onclick = () => markAllAttendance(false);
$("#attendanceRoster").onclick = (event) => {
  const button = event.target.closest("[data-attendance-student]");
  if (!button) return;
  const data = attendance();
  const student = Store.students().find((item) => String(item.id) === button.dataset.attendanceStudent);
  if (!student) return;
  data[student.id] = { ...(data[student.id] ?? {}), [$("#date").value]: button.dataset.attendanceValue === "present" };
  if (!Store.set("grades:attendance", data)) return;
  renderAttendance();
};
$("#who").onchange = syncAttendanceDate;
$("#attendancePrevMonth").onclick = () => changeAttendanceMonth(-1);
$("#attendanceNextMonth").onclick = () => changeAttendanceMonth(1);
$("#attendanceCalendar").addEventListener("click", (event) => {
  const button = event.target.closest("[data-attendance-date]");
  if (!button || button.disabled) return;
  const date = button.dataset.attendanceDate;
  const studentId = $("#who").value;
  $("#date").value = date;
  attendanceCalendarMonth = new Date(date + "T00:00:00");
  attendanceCalendarMonth = new Date(attendanceCalendarMonth.getFullYear(), attendanceCalendarMonth.getMonth(), 1);
  attendanceCalendarStudent = studentId;
  const stored = attendance()[studentId]?.[date];
  if (stored === "holiday" || (stored === undefined && isAutomaticHoliday(date))) {
    if (stored !== "holiday") {
      const data = attendance();
      data[studentId] = { ...(data[studentId] ?? {}), [date]: "holiday" };
      if (!Store.set("grades:attendance", data)) return;
    }
    $("#attendanceStatus").textContent = "Date is marked as a holiday.";
    renderAttendance();
    return;
  }
  mark(stored !== true);
});
$("#holiday").onchange = () => {
  if ($("#holiday").checked) mark("holiday");
  else mark(true);
};
$("#date").valueAsDate = new Date();
$("#date").onchange = () => {
  const selected = new Date($("#date").value + "T00:00:00");
  if (!Number.isNaN(selected.getTime())) attendanceCalendarMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
  attendanceCalendarStudent = $("#who").value;
  syncAttendanceDate();
  const value = attendance()[$("#who").value]?.[$("#date").value];
  $("#holiday").checked = value === "holiday";
};

$("#holidayDates").value = governmentHolidays().join("\n");
$("#saveHolidays").onclick = () => {
  const dates = $("#holidayDates").value.split(/[\n,]+/).map((v) => v.trim()).filter(Boolean);
  const valid = dates.every((date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(date + "T00:00:00");
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
  });
  if (!valid) return $("#attendanceStatus").textContent = "Use valid YYYY-MM-DD dates only.";
  if (!Store.set("grades:holidays", [...new Set(dates)].sort())) return;
  syncAttendanceDate();
  $("#attendanceStatus").textContent = "Government holiday dates saved.";
};

$("#plan").onclick = () => {
  const target = Number($("#target").value);
  const scheme = Store.scheme();
  const band = [...scheme.bands].reverse().find((b) => b.points >= target);
  $("#planout").textContent = !(target > 0) || !band
    ? "Enter a GPA your grading rules can reach."
    : `Score at least ${Math.max(band.min, scheme.passMark)}% in every subject (grade ${band.grade}).`;
};

$("#backup").onclick = () => {
  const data = {
    students: Store.students(),
    attendance: attendance(),
    holidays: governmentHolidays(),
    scheme: Store.scheme(),
    subjects: Store.get("grades:subjects", []),
    timetable: Store.get("grades:timetable", []),
    exams: Store.get("grades:exams", []),
    announcements: Store.get("grades:announcements", []),
    notificationRead: Store.get("grades:notificationRead", []),
    profile: Store.get("grades:profile", {}),
    gradeLanguage: Store.get("grades:gradeLanguage", "en"),
    goals: Store.get("grades:goals", {})
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = "eduly-backup.json";
  a.click();
  URL.revokeObjectURL(a.href);
};

$("#restore").onchange = async (e) => {
  try {
    const data = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(data.students)) throw new Error("bad backup");
    const scheme = data.scheme ? normalizeScheme(data.scheme) : null;
    if (data.scheme && !scheme) throw new Error("bad scheme");
    ["subjects", "timetable", "exams", "announcements", "notificationRead"].forEach((key) => {
      if (data[key] !== undefined && !Array.isArray(data[key])) throw new Error(`bad ${key}`);
    });
    if (data.profile !== undefined && (!data.profile || typeof data.profile !== "object" || Array.isArray(data.profile))) throw new Error("bad profile");
    if (data.gradeLanguage !== undefined && !["en", "hi", "ta"].includes(data.gradeLanguage)) throw new Error("bad grade language");
    if (data.goals !== undefined && (!data.goals || typeof data.goals !== "object" || Array.isArray(data.goals))) throw new Error("bad goals");
    Object.entries(data.goals ?? {}).forEach(([, goal]) => {
      if (!goal || !["gpa", "percentage"].includes(goal.type) || !Number.isFinite(goal.target) ||
          goal.target <= 0 || goal.target > (goal.type === "gpa" ? 10 : 100)) throw new Error("bad goal");
    });
    const students = data.students.map((s) => {
      const subjects = s.subjects.map((x) => {
        const sub = { name: String(x.name), marks: Number(x.marks), max: Number(x.max), credit: Number(x.credit) };
        if (!(sub.max > 0 && sub.marks >= 0 && sub.marks <= sub.max && sub.credit > 0)) throw new Error("bad marks");
        return sub;
      });
      if (!subjects.length || subjects.length > 15 || !Number.isFinite(s.id)) throw new Error("bad record");
      return {
        id: s.id,
        school: String(s.school ?? ""),
        name: String(s.name),
        roll: String(s.roll),
        department: String(s.department ?? s.cls ?? ""),
        cls: String(s.cls ?? s.department ?? ""),
        year: String(s.year ?? ""),
        section: String(s.section ?? ""),
        sem: String(s.sem ?? ""),
        remarks: String(s.remarks ?? ""),
        subjects,
        savedAt: s.savedAt ?? new Date().toISOString(),
        totals: compute(subjects, scheme ?? Store.scheme())
      };
    });
    if (confirm("Replace all current records with this backup?")) {
      Store.set("grades:students", students);
      Store.set("grades:attendance", data.attendance ?? {});
      if (Array.isArray(data.holidays)) Store.set("grades:holidays", data.holidays);
      if (scheme) Store.set("grades:scheme", scheme);
      ["subjects", "timetable", "exams", "announcements", "notificationRead"].forEach((key) => {
        if (Array.isArray(data[key])) Store.set(`grades:${key}`, data[key]);
      });
      if (data.profile) Store.set("grades:profile", data.profile);
      if (data.gradeLanguage) Store.set("grades:gradeLanguage", data.gradeLanguage);
      Store.set("grades:goals", data.goals ?? {});
      resetForm();
      renderScheme();
      window.renderSubjects?.();
      window.renderSchedule?.();
      window.renderCommunications?.();
      window.renderPerformance?.();
      alert("Backup restored.");
    }
  } catch {
    alert("This file is not a valid Eduly backup.");
  }
  e.target.value = "";
};
