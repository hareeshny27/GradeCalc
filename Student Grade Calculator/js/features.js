// Badges, bulk entry, undo, custom report and visual effects
let snapshot = null;
let toastTimer = 0;

function toast(message) {
  const t = $("#toast");
  t.classList.remove("show");
  void t.offsetWidth;
  t.textContent = message;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2000);
}

// runs after the save handler in app.js
$("#form").addEventListener("submit", () => {
  if ($("#report").hidden) return;
  const me = Store.students().find((s) => s.id === editId);
  const top = Math.max(...Store.students().map((s) => s.totals.percentage));
  const badges = [
    [me.totals.percentage === top, "🏆 Topper"],
    [me.totals.pass, "✅ All Clear"],
    [me.totals.percentage >= 90, "⭐ 90+ Club"]
  ].filter(([earned]) => earned).map(([, name]) => name);
  $("#report").insertAdjacentHTML("beforeend", `<p>${badges.join("  ")}</p>`);
  toast("Result saved");
});

$("#bulkAdd").onclick = () => {
  const lines = $("#bulk").value.split("\n").filter((l) => l.trim());
  // drop empty rows first
  [...$("#rows").children].forEach((row) => { if (!row.querySelector("input").value) row.remove(); });
  let skipped = 0;
  lines.forEach((line) => {
    const [name, marks, max = 100, credit = 1] = line.split(",").map((v) => v.trim());
    if (!addRow({ name, marks, max, credit })) skipped++;
  });
  if (!$("#rows").children.length) addRow();
  $("#form").dispatchEvent(new Event("input"));
  if (skipped) $("#errors").textContent += ` ${skipped} subject row${skipped === 1 ? "" : "s"} skipped; the limit is 15.`;
  $("#bulk").value = "";
};

// remember records before a delete (capture phase runs first)
document.addEventListener("click", (e) => {
  if (e.target.matches("[data-del], #clear")) snapshot = { students: Store.students(), attendance: attendance() };
}, true);

$("#undo").onclick = () => {
  if (!snapshot) return toast("Nothing to undo");
  Store.set("grades:students", snapshot.students);
  Store.set("grades:attendance", snapshot.attendance);
  snapshot = null;
  renderRecords();
  toast("Delete undone");
};

$("#printSelected").onclick = () => {
  const boxes = [...document.querySelectorAll(".pick")];
  if (!boxes.some((b) => b.checked)) return toast("Tick at least one record");
  boxes.forEach((b) => b.closest("tr").classList.toggle("skip", !b.checked));
  document.body.classList.add("print-records");
  print();
};
$("#printSelectedReports").onclick = () => {
  const selected = [...document.querySelectorAll(".pick:checked")].map((box) => {
    const id = box.closest("tr").querySelector("[data-profile]")?.dataset.profile;
    return Store.students().find((student) => String(student.id) === String(id));
  }).filter(Boolean);
  if (!selected.length) return toast("Select at least one student to print report cards");

  const report = $("#report");
  const reportHTML = report.innerHTML;
  const reportHidden = report.hidden;
  const toolsHidden = $("#tools").hidden;
  try {
    const cards = selected.map((student) => {
      renderReport(student);
      return report.innerHTML;
    });
    $("#batchReportPrint").innerHTML = cards.join("");
  } finally {
    report.innerHTML = reportHTML;
    report.hidden = reportHidden;
    $("#tools").hidden = toolsHidden;
  }
  document.body.classList.add("print-batch-report-cards");
  print();
};
addEventListener("afterprint", () => document.body.classList.remove("print-records"));
addEventListener("afterprint", () => {
  document.body.classList.remove("print-batch-report-cards");
  $("#batchReportPrint").innerHTML = "";
});

renderDashboard();
$("#recent").addEventListener("click", (event) => {
  const record = event.target.closest("[data-recent-profile]");
  if (record) window.openStudentProfile?.(record.dataset.recentProfile);
});
