// Interactive 3D academic preview carousel.
(() => {
  const stage = $("#showcaseStage");
  if (!stage) return;
  const cards = [...stage.querySelectorAll(".showcase-card")];
  const dots = [...document.querySelectorAll(".showcase-dots i")];
  const title = $("#showcaseTitle");
  const text = $("#showcaseText");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let active = 0, timer = 0, dragStart = null;

  function wrap(index) {
    return (index + cards.length) % cards.length;
  }

  function offsetFor(index) {
    let offset = index - active;
    if (offset > cards.length / 2) offset -= cards.length;
    if (offset < -cards.length / 2) offset += cards.length;
    return offset;
  }

  function show(index, announce = true) {
    active = wrap(index);
    cards.forEach((card, i) => {
      const offset = offsetFor(i);
      card.dataset.offset = String(offset);
      card.classList.toggle("active", offset === 0);
      card.setAttribute("aria-hidden", offset === 0 ? "false" : "true");
      card.tabIndex = offset === 0 ? 0 : -1;
    });
    dots.forEach((dot, i) => dot.classList.toggle("active", i === active));
    if (announce) {
      title.textContent = cards[active].dataset.title;
      text.textContent = cards[active].dataset.text;
    }
  }

  function move(direction) {
    show(active + direction);
    restart();
  }

  function restart() {
    clearInterval(timer);
    if (!reducedMotion) timer = setInterval(() => show(active + 1), 5200);
  }

  $("#showcasePrev").onclick = () => move(-1);
  $("#showcaseNext").onclick = () => move(1);
  cards.forEach((card, i) => card.onclick = () => {
    if (i !== active) show(i);
    restart();
  });
  stage.onkeydown = (event) => {
    if (event.key === "ArrowLeft") move(-1);
    if (event.key === "ArrowRight") move(1);
  };
  stage.addEventListener("pointerdown", (event) => {
    dragStart = event.clientX;
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointerup", (event) => {
    if (dragStart === null) return;
    const distance = event.clientX - dragStart;
    if (Math.abs(distance) > 45) move(distance > 0 ? -1 : 1);
    dragStart = null;
  });
  stage.addEventListener("pointermove", (event) => {
    const box = stage.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - .5;
    const y = (event.clientY - box.top) / box.height - .5;
    stage.style.setProperty("--tilt-x", `${-y * 7}deg`);
    stage.style.setProperty("--tilt-y", `${x * 9}deg`);
  });
  stage.addEventListener("pointerleave", () => {
    stage.style.setProperty("--tilt-x", "0deg");
    stage.style.setProperty("--tilt-y", "0deg");
  });
  show(0);
  restart();
})();
