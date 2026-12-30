// Exclusive offline interactions: command palette, what-if simulator and shortcuts.
(() => {
  const commands = [
    { label: "Open dashboard", hint: "Alt 1", page: 0 },
    { label: "Enter marks and grades", hint: "Alt 2", page: 1 },
    { label: "Manage students", hint: "Alt 3", page: 2 },
    { label: "Open settings", hint: "Alt 4", page: 3 },
    { label: "Open attendance", hint: "Alt 5", page: 4 },
    { label: "Open analytics", hint: "Alt 6", page: 5 },
    { label: "Manage subjects", hint: "Alt 7", page: 6 },
    { label: "View performance rankings", hint: "Alt 8", page: 7 },
    { label: "Generate reports", hint: "Alt 9", page: 8 },
    { label: "Open schedule and examinations", hint: "", page: 9 },
    { label: "Open announcements", hint: "", page: 10 },
    { label: "Switch light or dark theme", hint: "Alt T", action: "theme" },
    { label: "Create a new student", hint: "Alt N", action: "new" },
    { label: "Surprise me", hint: "Alt R", action: "surprise" }
  ];

  const palette = $("#commandPalette");
  const search = $("#commandSearch");
  const list = $("#commandList");
  let filtered = commands;

  function renderCommands() {
    const query = search.value.toLowerCase();
    filtered = commands.filter((c) => c.label.toLowerCase().includes(query));
    list.innerHTML = filtered.map((c, i) =>
      `<button data-command="${i}" class="${i === 0 ? "selected" : ""}">
        <span>${esc(c.label)}</span><small>${esc(c.hint)}</small>
      </button>`
    ).join("") || "<p>No matching command.</p>";
  }

  function openPalette() {
    palette.hidden = false;
    search.value = "";
    renderCommands();
    requestAnimationFrame(() => search.focus());
  }

  function closePalette() {
    palette.hidden = true;
  }

  function runCommand(command) {
    closePalette();
    if (command.page !== undefined) go(command.page);
    if (command.action === "theme") $("#rope").click();
    if (command.action === "new") {
      go(1);
      resetForm();
    }
    if (command.action === "surprise") {
      const pages = [0, 1, 2, 5, 6, 7, 8, 9, 10];
      go(pages[Math.floor(Math.random() * pages.length)]);
      toast("A surprise route was opened");
    }
  }

  $("#commandButton").onclick = openPalette;
  palette.onclick = (event) => {
    if (event.target === palette) closePalette();
    const button = event.target.closest("[data-command]");
    if (button) runCommand(filtered[Number(button.dataset.command)]);
  };
  search.oninput = renderCommands;
  search.onkeydown = (event) => {
    if (event.key === "Escape") closePalette();
    if (event.key === "Enter" && filtered[0]) runCommand(filtered[0]);
  };

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openPalette();
    }
    if (event.altKey && event.key.toLowerCase() === "t") $("#rope").click();
    if (event.altKey && event.key.toLowerCase() === "n") {
      go(1);
      resetForm();
    }
    if (event.altKey && event.key.toLowerCase() === "r") {
      const pages = [0, 1, 2, 5, 6, 7, 8, 9, 10];
      go(pages[Math.floor(Math.random() * pages.length)]);
      toast("A surprise route was opened");
    }
  });

  function updateSimulator() {
    const current = Number($("#simCurrent").value);
    const upcoming = Number($("#simUpcoming").value);
    const projected = round(current * .6 + upcoming * .4);
    const band = gradeFor(projected, Store.scheme());
    $("#simResult").innerHTML =
      `<span>${projected}%</span><b>${esc(band.grade)}</b><small>Projected with 60% current + 40% upcoming marks</small>`;
  }
  $("#simCurrent").oninput = $("#simUpcoming").oninput = updateSimulator;
  updateSimulator();
})();
