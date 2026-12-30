(() => {
  const cardSelector = ".dashboard-panel,.workspace-panel,.stat,.performer-card,.announcement,#report";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const counterValues = new Map();
  let revealObserver = null;
  let activeTilt = null;
  let pointerFrame = 0;
  let lastPointer = null;
  let mutationFrame = 0;
  const addedNodes = new Set();

  function animateCounter(element, card) {
    const raw = element.textContent.trim();
    const match = raw.match(/[-+]?(?:\d{1,3}(?:,\d{3})+|\d+\.?\d*|\.\d+)/);
    if (!match) return;
    const valueText = match[0].replace(/,/g, "");
    const end = Number(valueText);
    if (!Number.isFinite(end)) return;
    const decimals = (valueText.split(".")[1] || "").length;
    const key = `${card.closest("#classStats") ? "analytics" : "dashboard"}:${card.querySelector("small")?.textContent.trim() || card.textContent.replace(raw, "").trim()}`;
    const startValue = counterValues.get(key) ?? 0;
    counterValues.set(key, end);
    if (reducedMotion.matches || startValue === end) return;

    const prefix = raw.slice(0, match.index);
    const suffix = raw.slice(match.index + match[0].length);
    const started = performance.now();
    element.textContent = `${prefix}${startValue.toFixed(decimals)}${suffix}`;
    const step = (now) => {
      if (!element.isConnected) return;
      const progress = Math.min((now - started) / 650, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = startValue + (end - startValue) * eased;
      element.textContent = progress < 1 ? `${prefix}${value.toFixed(decimals)}${suffix}` : raw;
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function animateProgress(root) {
    if (reducedMotion.matches) return;
    const bars = [...(root.matches(".progress-track>i,.bar") ? [root] : []), ...root.querySelectorAll(".progress-track>i,.bar")];
    bars.forEach((bar) => {
      if (bar.dataset.motionProgress === "true" || !bar.style.width) return;
      const width = bar.style.width;
      bar.dataset.motionProgress = "true";
      bar.style.transition = "none";
      bar.style.width = "0";
      requestAnimationFrame(() => {
        if (!bar.isConnected) return;
        bar.style.removeProperty("transition");
        bar.style.width = width;
      });
    });
  }

  function finishReveal(card) {
    card.classList.remove("motion-pending");
    card.classList.add("motion-entered");
    if (!reducedMotion.matches) {
      let cleanupTimer = 0;
      const cleanup = () => {
        clearTimeout(cleanupTimer);
        card.classList.remove("motion-playing");
        card.removeEventListener("animationend", onAnimationEnd);
      };
      const onAnimationEnd = (event) => {
        if (event.target === card && event.animationName === "motionReveal") cleanup();
      };
      card.addEventListener("animationend", onAnimationEnd);
      card.classList.add("motion-playing");
      cleanupTimer = setTimeout(cleanup, 1000);
    }
    const stats = card.matches(".stat") ? [card] : card.querySelectorAll(".stat");
    stats.forEach((stat) => stat.querySelectorAll("strong").forEach((value) => animateCounter(value, stat)));
    animateProgress(card);
  }

  function registerCard(card) {
    if (card.dataset.motionReady === "true") return;
    card.dataset.motionReady = "true";
    card.classList.add("motion-reveal", "motion-tilt");
    const siblings = [...card.parentElement.children].filter((item) => item.matches(cardSelector));
    card.style.setProperty("--motion-delay", `${Math.min(Math.max(0, siblings.indexOf(card)), 5) * 55}ms`);
    if (reducedMotion.matches || !revealObserver) {
      finishReveal(card);
      return;
    }
    card.classList.add("motion-pending");
    revealObserver.observe(card);
  }

  function scan(node) {
    if (!(node instanceof Element)) return;
    if (node.matches(cardSelector)) registerCard(node);
    node.querySelectorAll(cardSelector).forEach(registerCard);
    const owner = node.closest(".motion-reveal");
    if (owner?.classList.contains("motion-entered")) animateProgress(node);
  }

  if ("IntersectionObserver" in window) {
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        finishReveal(entry.target);
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -3% 0px" });
  }

  scan(document.body);
  const contentObserver = new MutationObserver((changes) => {
    changes.forEach((change) => change.addedNodes.forEach((node) => {
      if (node instanceof Element) addedNodes.add(node);
    }));
    if (mutationFrame || !addedNodes.size) return;
    mutationFrame = requestAnimationFrame(() => {
      mutationFrame = 0;
      addedNodes.forEach((node) => { if (node.isConnected) scan(node); });
      addedNodes.clear();
    });
  });
  contentObserver.observe(document.body, { childList: true, subtree: true });

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest("button");
    if (!button || button.id === "rope" || button.disabled || button.getAttribute("aria-busy") === "true") return;
    const bounds = button.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    ripple.style.left = `${event.detail ? event.clientX - bounds.left : bounds.width / 2}px`;
    ripple.style.top = `${event.detail ? event.clientY - bounds.top : bounds.height / 2}px`;
    button.append(ripple);
    setTimeout(() => ripple.remove(), 600);
  });

  function resetTilt(card) {
    if (!card) return;
    card.style.removeProperty("--motion-tilt-x");
    card.style.removeProperty("--motion-tilt-y");
  }

  document.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    lastPointer = event;
    if (pointerFrame) return;
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      if (!lastPointer) return;
      const pointer = lastPointer;
      document.body.style.setProperty("--mx", `${pointer.clientX}px`);
      document.body.style.setProperty("--my", `${pointer.clientY}px`);
      if (!finePointer.matches || reducedMotion.matches || !(pointer.target instanceof Element)) return;
      const card = pointer.target.closest(".motion-tilt");
      if (card !== activeTilt) {
        resetTilt(activeTilt);
        activeTilt = card;
      }
      if (!card) return;
      const bounds = card.getBoundingClientRect();
      const x = (pointer.clientX - bounds.left) / bounds.width - 0.5;
      const y = (pointer.clientY - bounds.top) / bounds.height - 0.5;
      card.style.setProperty("--motion-tilt-x", `${Math.max(-4, Math.min(4, -y * 8))}deg`);
      card.style.setProperty("--motion-tilt-y", `${Math.max(-4, Math.min(4, x * 8))}deg`);
    });
  }, { passive: true });

  document.addEventListener("pointerout", (event) => {
    if (!activeTilt || !(event.target instanceof Element)) return;
    const card = event.target.closest(".motion-tilt");
    if (card === activeTilt && !card.contains(event.relatedTarget)) {
      resetTilt(card);
      activeTilt = null;
    }
  });

  reducedMotion.addEventListener?.("change", (event) => {
    if (!event.matches || !revealObserver) return;
    document.querySelectorAll(".motion-pending").forEach((card) => {
      finishReveal(card);
      revealObserver.unobserve(card);
    });
    resetTilt(activeTilt);
    activeTilt = null;
  });

  window.MotionSystem = Object.freeze({
    refresh: () => scan(document.body),
    reveal: (element) => {
      if (element instanceof Element && element.matches(cardSelector)) registerCard(element);
    }
  });
})();
