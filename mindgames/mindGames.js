const MIND_GAMES_KEY = "elatefit_mind_games_v1";
const REACTION_MAP_KEY = "elatefit_reaction_map_v1";
const CONCENTRATION_MAP_KEY = "elatefit_concentration_map_v1";
const MEMORY_MAP_KEY = "elatefit_memory_map_v1";
const MATH_MAP_KEY = "elatefit_math_map_v1";

const DEFAULT_PROGRESS = {
  reaction: { score: 0, bestMs: null, sessions: 0, stagesCompleted: 0 },
  concentration: { score: 0, bestAccuracy: null, sessions: 0, stagesCompleted: 0 },
  memory: { score: 0, bestLevel: 0, bestAccuracy: null, sessions: 0, stagesCompleted: 0 },
  math: { score: 0, bestSolved: 0, bestAccuracy: null, sessions: 0, stagesCompleted: 0 },
};

function loadProgress() {
  try {
    const raw = localStorage.getItem(MIND_GAMES_KEY);
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw);
    return {
      reaction: { ...DEFAULT_PROGRESS.reaction, ...(parsed.reaction || {}) },
      concentration: {
        ...DEFAULT_PROGRESS.concentration,
        ...(parsed.concentration || {}),
      },
      memory: { ...DEFAULT_PROGRESS.memory, ...(parsed.memory || {}) },
      math: { ...DEFAULT_PROGRESS.math, ...(parsed.math || {}) },
    };
  } catch (e) {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

let progress = loadProgress();

function saveProgress() {
  try {
    localStorage.setItem(MIND_GAMES_KEY, JSON.stringify(progress));
  } catch (e) {
    // ignore storage quota issues
  }
}

function renderProgress() {
  const skills = ["reaction", "concentration", "memory", "math"];
  skills.forEach((skill) => {
    const pct = Math.max(0, Math.min(100, Math.round(progress[skill].score)));
    const bar = document.getElementById(`bar-${skill}`);
    const val = document.getElementById(`val-${skill}`);
    const meta = document.getElementById(`meta-${skill}`);
    if (bar) bar.style.width = `${pct}%`;
    if (val) val.textContent = `${pct}%`;

    if (meta) {
      if (skill === "reaction") {
        const stages = progress.reaction.stagesCompleted || 0;
        const bestTxt =
          progress.reaction.bestMs !== null
            ? `Best: ${progress.reaction.bestMs} ms • `
            : "";
        meta.textContent =
          stages > 0 || progress.reaction.bestMs !== null
            ? `${bestTxt}Stage ${stages}/30 completed`
            : "Click to open 30-stage Reaction Map";
      } else if (skill === "concentration") {
        const stages = progress.concentration.stagesCompleted || 0;
        const bestTxt =
          progress.concentration.bestAccuracy !== null
            ? `Best: ${progress.concentration.bestAccuracy}% • `
            : "";
        meta.textContent =
          stages > 0 || progress.concentration.bestAccuracy !== null
            ? `${bestTxt}Stage ${stages}/40 completed`
            : "Click to open 40-stage Concentration Map";
      } else if (skill === "memory") {
        const stages = progress.memory.stagesCompleted || 0;
        const bestTxt =
          progress.memory.bestAccuracy !== null && progress.memory.bestAccuracy !== undefined
            ? `Best: ${progress.memory.bestAccuracy}% • `
            : "";
        meta.textContent =
          stages > 0 || (progress.memory.bestAccuracy !== null && progress.memory.bestAccuracy !== undefined)
            ? `${bestTxt}Stage ${stages}/50 completed`
            : "Click to open 50-stage Memory Map";
      } else if (skill === "math") {
        const stages = progress.math.stagesCompleted || 0;
        const bestTxt =
          progress.math.bestAccuracy !== null && progress.math.bestAccuracy !== undefined
            ? `Best: ${progress.math.bestAccuracy}% • `
            : "";
        meta.textContent =
          stages > 0 || (progress.math.bestAccuracy !== null && progress.math.bestAccuracy !== undefined)
            ? `${bestTxt}Stage ${stages}/100 completed`
            : "Click to open 100-stage Math Map";
      }
    }
  });
}

const cardRoutes = [
  [".mgGameCard--reaction", "reactionCalculate.html"],
  [".mgGameCard--concentration", "concentrationCalculate.html"],
  [".mgGameCard--memory", "memoryCalculate.html"],
  [".mgGameCard--math", "mathCalculate.html"],
];

cardRoutes.forEach(([selector, url]) => {
  const card = document.querySelector(selector);
  if (card) {
    card.addEventListener("click", (e) => {
      if (!e.target.closest("a")) {
        window.location.href = url;
      }
    });
  }
});

document.getElementById("mgResetProgress").addEventListener("click", () => {
  progress = structuredClone(DEFAULT_PROGRESS);
  saveProgress();
  try {
    localStorage.removeItem(REACTION_MAP_KEY);
    localStorage.removeItem(CONCENTRATION_MAP_KEY);
    localStorage.removeItem(MEMORY_MAP_KEY);
    localStorage.removeItem(MATH_MAP_KEY);
  } catch (e) {
    // ignore storage errors
  }
  renderProgress();
});

renderProgress();
