const MIND_GAMES_KEY = "elatefit_mind_games_v1";
const REACTION_MAP_KEY = "elatefit_reaction_map_v1";

const DEFAULT_PROGRESS = {
  reaction: { score: 0, bestMs: null, sessions: 0, stagesCompleted: 0 },
  concentration: { score: 0, bestAccuracy: null, sessions: 0 },
  memory: { score: 0, bestLevel: 0, sessions: 0 },
  math: { score: 0, bestSolved: 0, sessions: 0 },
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
        meta.textContent =
          progress.concentration.bestAccuracy !== null
            ? `Best accuracy: ${progress.concentration.bestAccuracy}% • ${progress.concentration.sessions} runs`
            : "No runs yet — start a focus drill";
      } else if (skill === "memory") {
        meta.textContent =
          progress.memory.bestLevel > 0
            ? `Best sequence: ${progress.memory.bestLevel} tiles • ${progress.memory.sessions} runs`
            : "No runs yet — train pattern recall";
      } else if (skill === "math") {
        meta.textContent =
          progress.math.bestSolved > 0
            ? `Best sprint: ${progress.math.bestSolved}/5 • ${progress.math.sessions} runs`
            : "No runs yet — start a math sprint";
      }
    }
  });
}

// Modal Arena (for Concentration, Memory, Math)
const modalBackdrop = document.getElementById("mgModalBackdrop");
const modalTitle = document.getElementById("mgModalTitle");
const arenaBody = document.getElementById("mgArenaBody");
const arenaStatus = document.getElementById("mgArenaStatus");
const arenaFooter = document.getElementById("mgArenaFooter");
let activeTimer = null;

function closeModal() {
  clearTimeout(activeTimer);
  activeTimer = null;
  modalBackdrop.classList.remove("is-open");
  modalBackdrop.setAttribute("aria-hidden", "true");
  arenaBody.innerHTML = "";
}

function openModal(title) {
  clearTimeout(activeTimer);
  activeTimer = null;
  modalTitle.textContent = title;
  arenaFooter.textContent = "";
  modalBackdrop.classList.add("is-open");
  modalBackdrop.setAttribute("aria-hidden", "false");
}

// Concentration Game (Stroop Color-Word Match)
function startConcentrationGame() {
  openModal("Improve Concentration");
  const colors = [
    { name: "GREEN", hex: "#16A34A" },
    { name: "BLUE", hex: "#2563EB" },
    { name: "RED", hex: "#DC2626" },
    { name: "PURPLE", hex: "#7C3AED" },
  ];
  let round = 0;
  let correct = 0;
  const totalRounds = 5;

  function nextRound() {
    if (round >= totalRounds) {
      const acc = Math.round((correct / totalRounds) * 100);
      const gain = Math.max(8, Math.round(acc * 0.25));
      progress.concentration.score = Math.min(
        100,
        progress.concentration.score + gain,
      );
      progress.concentration.sessions += 1;
      if (
        progress.concentration.bestAccuracy === null ||
        acc > progress.concentration.bestAccuracy
      ) {
        progress.concentration.bestAccuracy = acc;
      }
      saveProgress();
      renderProgress();
      arenaStatus.textContent = `Drill complete! +${gain}% Concentration progress.`;
      arenaBody.innerHTML = `<div class="mgPromptBox"><p class="mgPromptBig">${correct} / ${totalRounds}</p><p>Accuracy: ${acc}%</p></div><button type="button" class="mgStartBtn" id="mgRetryFocus">Play Again</button>`;
      document
        .getElementById("mgRetryFocus")
        .addEventListener("click", startConcentrationGame);
      return;
    }

    round += 1;
    const word = colors[Math.floor(Math.random() * colors.length)];
    const shouldMatch = Math.random() < 0.5;
    let ink = word;
    if (!shouldMatch) {
      const others = colors.filter((c) => c.name !== word.name);
      ink = others[Math.floor(Math.random() * others.length)];
    }

    arenaStatus.textContent = `Round ${round} of ${totalRounds}: Does the word match its ink color?`;
    arenaBody.innerHTML = `
      <div class="mgPromptBox">
        <p class="mgPromptBig" style="color:${ink.hex}">${word.name}</p>
      </div>
      <div class="mgOptionRow">
        <button type="button" class="mgOptionBtn" data-ans="yes">Yes, Match</button>
        <button type="button" class="mgOptionBtn" data-ans="no">No, Different</button>
      </div>
    `;
    arenaFooter.textContent = `Score: ${correct}/${round - 1}`;

    arenaBody.querySelectorAll(".mgOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pickedYes = btn.dataset.ans === "yes";
        if (pickedYes === shouldMatch) correct += 1;
        nextRound();
      });
    });
  }

  nextRound();
}

// Memory Game (Pattern Sequence)
function startMemoryGame() {
  openModal("Improve Memory");
  let level = 3;
  let sequence = [];
  let userIndex = 0;
  let accepting = false;

  arenaBody.innerHTML = '<div class="mgMemoryGrid" id="mgMemoryGrid"></div>';
  const grid = document.getElementById("mgMemoryGrid");
  const tiles = [];
  for (let i = 0; i < 9; i += 1) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mgMemoryTile";
    btn.setAttribute("aria-label", `Memory tile ${i + 1}`);
    btn.addEventListener("click", () => handleTileClick(i));
    grid.appendChild(btn);
    tiles.push(btn);
  }

  function flashTile(idx, duration = 420) {
    tiles[idx].classList.add("is-lit");
    setTimeout(() => tiles[idx].classList.remove("is-lit"), duration);
  }

  function playSequence() {
    accepting = false;
    userIndex = 0;
    sequence = Array.from({ length: level }, () =>
      Math.floor(Math.random() * 9),
    );
    arenaStatus.textContent = `Watch the ${level}-tile pattern...`;
    arenaFooter.textContent = `Current sequence length: ${level}`;

    sequence.forEach((tileIdx, step) => {
      activeTimer = setTimeout(
        () => {
          flashTile(tileIdx, 360);
          if (step === sequence.length - 1) {
            setTimeout(() => {
              accepting = true;
              arenaStatus.textContent = "Your turn! Repeat the sequence.";
            }, 420);
          }
        },
        450 + step * 560,
      );
    });
  }

  function handleTileClick(idx) {
    if (!accepting) return;
    flashTile(idx, 200);
    if (idx === sequence[userIndex]) {
      userIndex += 1;
      if (userIndex === sequence.length) {
        accepting = false;
        const gain = 18;
        progress.memory.score = Math.min(100, progress.memory.score + gain);
        progress.memory.sessions += 1;
        if (level > progress.memory.bestLevel) {
          progress.memory.bestLevel = level;
        }
        saveProgress();
        renderProgress();
        level = Math.min(7, level + 1);
        arenaStatus.textContent = `Correct! +${gain}% Memory progress. Next level...`;
        activeTimer = setTimeout(playSequence, 900);
      }
    } else {
      accepting = false;
      arenaStatus.textContent = `Missed at step ${userIndex + 1}. Restarting at 3 tiles...`;
      level = 3;
      activeTimer = setTimeout(playSequence, 1000);
    }
  }

  playSequence();
}

// Math Game (Mental Arithmetic Sprint)
function startMathGame() {
  openModal("Improve Math");
  let round = 0;
  let solved = 0;
  const totalRounds = 5;

  function makeQuestion() {
    const ops = ["+", "-", "×"];
    const op = ops[Math.floor(Math.random() * ops.length)];
    let a = Math.floor(Math.random() * 25) + 5;
    let b = Math.floor(Math.random() * 18) + 2;
    let ans = 0;
    if (op === "+") ans = a + b;
    else if (op === "-") {
      if (b > a) [a, b] = [b, a];
      ans = a - b;
    } else {
      a = Math.floor(Math.random() * 11) + 2;
      b = Math.floor(Math.random() * 11) + 2;
      ans = a * b;
    }
    const choices = new Set([ans]);
    while (choices.size < 4) {
      const offset = Math.floor(Math.random() * 11) - 5;
      if (offset !== 0 && ans + offset >= 0) choices.add(ans + offset);
    }
    return {
      text: `${a} ${op} ${b} = ?`,
      ans,
      options: [...choices].sort(() => Math.random() - 0.5),
    };
  }

  function nextQuestion() {
    if (round >= totalRounds) {
      const gain = Math.max(8, solved * 5);
      progress.math.score = Math.min(100, progress.math.score + gain);
      progress.math.sessions += 1;
      if (solved > progress.math.bestSolved) {
        progress.math.bestSolved = solved;
      }
      saveProgress();
      renderProgress();
      arenaStatus.textContent = `Sprint complete! +${gain}% Math progress.`;
      arenaBody.innerHTML = `<div class="mgPromptBox"><p class="mgPromptBig">${solved} / ${totalRounds}</p><p>Questions solved accurately</p></div><button type="button" class="mgStartBtn" id="mgRetryMath">Play Again</button>`;
      document
        .getElementById("mgRetryMath")
        .addEventListener("click", startMathGame);
      return;
    }

    round += 1;
    const q = makeQuestion();
    arenaStatus.textContent = `Question ${round} of ${totalRounds}`;
    arenaBody.innerHTML = `
      <div class="mgPromptBox">
        <p class="mgPromptBig">${q.text}</p>
      </div>
      <div class="mgOptionRow">
        ${q.options.map((opt) => `<button type="button" class="mgOptionBtn" data-val="${opt}">${opt}</button>`).join("")}
      </div>
    `;
    arenaFooter.textContent = `Solved: ${solved}/${round - 1}`;

    arenaBody.querySelectorAll(".mgOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (Number(btn.dataset.val) === q.ans) solved += 1;
        nextQuestion();
      });
    });
  }

  nextQuestion();
}

// Wire up buttons
document.getElementById("mgCloseBtn").addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeModal();
});

document.querySelectorAll("[data-game]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const game = btn.dataset.game;
    if (game === "concentration") startConcentrationGame();
    else if (game === "memory") startMemoryGame();
    else if (game === "math") startMathGame();
  });
});

const reactionCard = document.querySelector(".mgGameCard--reaction");
if (reactionCard) {
  reactionCard.addEventListener("click", (e) => {
    if (!e.target.closest("a")) {
      window.location.href = "reactionCalculate.html";
    }
  });
}

document.getElementById("mgResetProgress").addEventListener("click", () => {
  progress = structuredClone(DEFAULT_PROGRESS);
  saveProgress();
  try {
    localStorage.removeItem(REACTION_MAP_KEY);
  } catch (e) {
    // ignore storage errors
  }
  renderProgress();
});

renderProgress();
