// Split inline text without disturbing nested elements, then reveal it as it enters view.
(() => {
  const lineElements = new Map();
  const originalLabels = new WeakMap();
  let resizeFrame = 0;

  function graphemes(text) {
    if (Intl.Segmenter) {
      return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)]
        .map((part) => part.segment);
    }
    return [...text];
  }

  function wordParts(text, splitSpecialCharacters) {
    if (Intl.Segmenter) {
      const parts = [...new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)];
      if (!splitSpecialCharacters) {
        const words = [];
        let current = "";
        parts.forEach(({ segment }) => {
          if (/^\s+$/u.test(segment)) {
            if (current) words.push(current);
            current = "";
            words.push(segment);
          } else current += segment;
        });
        if (current) words.push(current);
        return words;
      }
      return parts.flatMap(({ segment, isWordLike }) =>
        isWordLike || /^\s+$/u.test(segment) ? [segment] : graphemes(segment));
    }
    return text.match(/\s+|[\w]+|[^\s]/g) || [text];
  }

  function textParts(text, by, delimiter, splitSpecialCharacters) {
    if (by === "character") return graphemes(text);
    if (delimiter) {
      const parts = [];
      let start = 0;
      let index = text.indexOf(delimiter);
      while (index !== -1) {
        parts.push(text.slice(start, index), delimiter);
        start = index + delimiter.length;
        index = text.indexOf(delimiter, start);
      }
      parts.push(text.slice(start));
      return parts.flatMap((part) => {
        if (part === delimiter || /^\s+$/u.test(part)) return [part];
        return splitSpecialCharacters ? wordParts(part, true) : [part];
      });
    }
    return wordParts(text, splitSpecialCharacters);
  }

  function appendPart(fragment, part) {
    if (!part) return;
    if (/^\s+$/u.test(part)) {
      fragment.append(document.createTextNode(part));
      return;
    }
    const unit = document.createElement("span");
    unit.className = "text-motion-unit";
    unit.dataset.textMotionUnit = "";
    unit.setAttribute("aria-hidden", "true");
    unit.textContent = part;
    fragment.append(unit);
  }

  function restore(element) {
    element.querySelectorAll("[data-text-motion-unit]").forEach((unit) => {
      unit.replaceWith(document.createTextNode(unit.textContent));
    });
    element.classList.remove("text-motion-ready", "text-motion-visible");
    if (lineElements.delete(element)) element.removeAttribute("data-text-motion-lines");
    const label = originalLabels.get(element);
    if (label === null) element.removeAttribute("aria-label");
    else if (label !== undefined) element.setAttribute("aria-label", label);
  }

  function assignDelays(element, by, delay) {
    const units = [...element.querySelectorAll("[data-text-motion-unit]")];
    if (by === "line") {
      const lines = new Map();
      units.forEach((unit) => {
        const top = Math.round(unit.getBoundingClientRect().top);
        if (!lines.has(top)) lines.set(top, lines.size);
        unit.style.setProperty("--text-motion-delay", `${Math.min(lines.get(top) * delay, 600)}ms`);
      });
      return;
    }
    units.forEach((unit, index) => {
      unit.style.setProperty("--text-motion-delay", `${Math.min(index * delay, 600)}ms`);
    });
  }

  function split(element, options = {}) {
    if (!(element instanceof HTMLElement)) throw new TypeError("TextMotion.split expects an HTML element.");
    const modes = { char: "character", character: "character", characters: "character", word: "word", words: "word", line: "line", lines: "line" };
    const by = modes[options.by || "word"];
    if (!by) throw new RangeError("TextMotion.split supports character, word, or line modes.");
    const delimiter = typeof options.delimiter === "string" && options.delimiter ? options.delimiter : "";
    const special = Boolean(options.splitSpecialCharacters);
    const delay = Number.isFinite(options.delay) && options.delay >= 0 ? options.delay : by === "character" ? 24 : 55;
    const animateOnScroll = options.animateOnScroll !== false;

    restore(element);
    if (!originalLabels.has(element)) originalLabels.set(element, element.getAttribute("aria-label"));
    if (!element.hasAttribute("aria-label")) element.setAttribute("aria-label", element.textContent.trim());

    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const fragment = document.createDocumentFragment();
      textParts(node.nodeValue, by === "line" ? "word" : by, delimiter, special).forEach((part) => appendPart(fragment, part));
      node.replaceWith(fragment);
    });

    element.classList.add("text-motion-ready");
    if (by === "line") {
      lineElements.set(element, delay);
      element.dataset.textMotionLines = "";
    }
    assignDelays(element, by, delay);
    if (animateOnScroll && !matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("text-motion-visible");
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
      observer.observe(element);
    } else element.classList.add("text-motion-visible");
    return element;
  }

  addEventListener("resize", () => {
    if (!lineElements.size || resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      lineElements.forEach((delay, element) => assignDelays(element, "line", delay));
    });
  });

  window.TextMotion = Object.freeze({ split });

  document.querySelectorAll("[data-text-motion], #title, .page-heading h2, .page-heading p:not(.eyebrow), .panel-title h3, .workspace-panel > h3").forEach((element) => {
    const delimiter = element.dataset.textMotionDelimiter;
    split(element, {
      by: element.dataset.textMotion || (element.id === "title" ? "character" : "word"),
      delimiter,
      splitSpecialCharacters: element.hasAttribute("data-text-motion-special"),
      animateOnScroll: !element.hasAttribute("data-text-motion-immediate")
    });
  });
})();
