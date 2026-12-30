// localStorage helpers
const DEFAULT_SCHEME = {
  passMark: 35,
  bands: [[90,"A+",10],[80,"A",9],[70,"B+",8],[60,"B",7],[50,"C",6],[35,"D",5],[0,"F",0]]
    .map(([min, grade, points]) => ({ min, grade, points }))
};

function normalizeScheme(value) {
  if (!value || !Number.isFinite(value.passMark) || value.passMark < 0 || value.passMark > 100 ||
      !Array.isArray(value.bands) || !value.bands.length) return null;
  const bands = value.bands.map((b) => {
    if (!b || typeof b !== "object") return { grade: "", min: NaN, points: NaN };
    const rawMin = b.min, rawPoints = b.points;
    return {
      grade: typeof b.grade === "string" ? b.grade.trim() : "",
      min: rawMin === "" || rawMin === null ? NaN : Number(rawMin),
      points: rawPoints === "" || rawPoints === null ? NaN : Number(rawPoints)
    };
  });
  if (!bands.every((b) => b.grade && Number.isFinite(b.min) && b.min >= 0 && b.min <= 100 &&
      Number.isFinite(b.points) && b.points >= 0 && b.points <= 10) ||
      new Set(bands.map((b) => b.min)).size !== bands.length ||
      !bands.some((b) => b.min === 0)) return null;
  return { passMark: value.passMark, bands: bands.sort((a, b) => b.min - a.min) };
}

const Store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { alert("Could not save. Browser storage is blocked or full."); return false; }
  },
  scheme() {
    return normalizeScheme(this.get("grades:scheme", DEFAULT_SCHEME)) ?? DEFAULT_SCHEME;
  },
  students() { return this.get("grades:students", []); }
};

const localizedGradeBands = {
  "A+": { hi: "उत्कृष्ट", ta: "மிகச் சிறப்பு" },
  A: { hi: "बहुत अच्छा", ta: "மிகவும் நன்று" },
  "B+": { hi: "अच्छा", ta: "நன்று" },
  B: { hi: "संतोषजनक", ta: "திருப்திகரமான" },
  C: { hi: "औसत", ta: "சராசரி" },
  D: { hi: "उत्तीर्ण", ta: "தேர்ச்சி" },
  F: { hi: "अनुत्तीर्ण", ta: "தோல்வி" }
};

function gradeLabel(grade, language = Store.get("grades:gradeLanguage", "en")) {
  const code = String(grade);
  const translation = localizedGradeBands[code.trim().toUpperCase()]?.[language];
  return translation ? `${code} (${translation})` : code;
}
