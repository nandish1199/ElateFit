const MIND_GAMES_KEY = "elatefit_mind_games_v1";
const MATH_MAP_KEY = "elatefit_math_map_v1";

const CHAPTERS = [
  { id: 1, title: "Arithmetic Sparks", subtitle: "Quick sums & differences (Stages 1–10)" },
  { id: 2, title: "Table Builders", subtitle: "Multiplication & exact division (Stages 11–20)" },
  { id: 3, title: "Number Patterns", subtitle: "Sequences & operator mastery (Stages 21–30)" },
  { id: 4, title: "Speed Balance", subtitle: "Expression comparisons & equations (Stages 31–40)" },
  { id: 5, title: "Mental Chain", subtitle: "Multi-step arithmetic chains (Stages 41–50)" },
  { id: 6, title: "Percent Bridge", subtitle: "Mental percentages & mixed sums (Stages 51–60)" },
  { id: 7, title: "Algebraic Sense", subtitle: "Solve for unknowns rapidly (Stages 61–70)" },
  { id: 8, title: "Squares & Growth", subtitle: "Squares, geometric steps & chains (Stages 71–80)" },
  { id: 9, title: "High-Speed Sprint", subtitle: "Tight timers & 3-term arithmetic (Stages 81–90)" },
  { id: 10, title: "Grandmaster Olympiad", subtitle: "Peak multi-skill math gauntlets (Stages 91–100)" },
];

const GAME_META = {
  sprint: { label: "Quick Sprint", icon: "fa-calculator" },
  missing: { label: "Missing Value", icon: "fa-circle-question" },
  operator: { label: "Find Operator", icon: "fa-plus-minus" },
  compare: { label: "Compare Duel", icon: "fa-scale-balanced" },
  sequence: { label: "Number Series", icon: "fa-arrow-trend-up" },
  chain: { label: "Mental Chain", icon: "fa-link" },
  boss: { label: "Chapter Boss", icon: "fa-trophy" },
};

const MATH_ROTATION = ["sprint", "missing", "operator", "compare", "sequence", "chain"];

// Build 100 progressive increment stages across 10 chapters (10 stages per chapter)
const STAGES = Array.from({ length: 100 }, (_, idx) => {
  const id = idx + 1;
  const chapterId = Math.ceil(id / 10);
  const isBoss = id % 10 === 0;
  const type = isBoss ? "boss" : MATH_ROTATION[idx % MATH_ROTATION.length];
  const targetAccuracy = Math.min(90, Math.round(60 + (idx * 30) / 99));
  const timeLimitSec = Math.max(24, Math.round(58 - idx * 0.34));
  const rounds = isBoss ? 6 : id <= 25 ? 4 : 5;

  return {
    id,
    chapterId,
    isBoss,
    type,
    name: isBoss ? `Chapter ${chapterId} Boss` : `${GAME_META[type].label} Lv.${chapterId}`,
    targetAccuracy,
    timeLimitSec,
    rounds,
    meta: GAME_META[type],
  };
});

function loadMapState() {
  try {
    const raw = localStorage.getItem(MATH_MAP_KEY);
    if (!raw) {
      return { unlockedUpTo: 1, stageResults: {}, bestAccuracy: null };
    }
    const parsed = JSON.parse(raw);
    return {
      unlockedUpTo: Math.max(1, Math.min(100, Number(parsed.unlockedUpTo) || 1)),
      stageResults: parsed.stageResults || {},
      bestAccuracy: parsed.bestAccuracy ?? null,
    };
  } catch (e) {
    return { unlockedUpTo: 1, stageResults: {}, bestAccuracy: null };
  }
}

let mapState = loadMapState();
let selectedChapterFilter = "all";

function saveMapState() {
  try {
    localStorage.setItem(MATH_MAP_KEY, JSON.stringify(mapState));
  } catch (e) {
    // ignore storage errors
  }
}

function syncMindGamesProgress(accuracy) {
  try {
    const completedCount = Object.keys(mapState.stageResults).length;
    const raw = localStorage.getItem(MIND_GAMES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const prevMath = parsed.math || {
      score: 0,
      bestSolved: 0,
      bestAccuracy: null,
      sessions: 0,
      stagesCompleted: 0,
    };

    let bestAcc = prevMath.bestAccuracy ?? null;
    if (accuracy !== null && (bestAcc === null || accuracy > bestAcc)) {
      bestAcc = accuracy;
    }
    if (mapState.bestAccuracy !== null && (bestAcc === null || mapState.bestAccuracy > bestAcc)) {
      bestAcc = mapState.bestAccuracy;
    }

    parsed.math = {
      score: Math.min(100, Math.round((completedCount / 100) * 100)),
      bestSolved: Math.max(prevMath.bestSolved || 0, completedCount),
      bestAccuracy: bestAcc,
      sessions: (prevMath.sessions || 0) + 1,
      stagesCompleted: completedCount,
    };
    localStorage.setItem(MIND_GAMES_KEY, JSON.stringify(parsed));
  } catch (e) {
    // ignore storage errors
  }
}

function renderChapterFilter() {
  const nav = document.getElementById("mtChapterNav");
  const pills = [
    `<button type="button" class="mtChapterPill ${selectedChapterFilter === "all" ? "active" : ""}" data-ch="all">All Chapters (1–100)</button>`,
    ...CHAPTERS.map(
      (ch) =>
        `<button type="button" class="mtChapterPill ${selectedChapterFilter === ch.id ? "active" : ""}" data-ch="${ch.id}">Ch.${ch.id} (${(ch.id - 1) * 10 + 1}–${ch.id * 10})</button>`,
    ),
  ];
  nav.innerHTML = pills.join("");
  nav.querySelectorAll(".mtChapterPill").forEach((pill) => {
    pill.addEventListener("click", () => {
      const ch = pill.dataset.ch;
      selectedChapterFilter = ch === "all" ? "all" : Number(ch);
      renderSummaryAndMap();
    });
  });
}

function renderSummaryAndMap() {
  const clearedIds = Object.keys(mapState.stageResults);
  const completedCount = clearedIds.length;
  const totalStars = clearedIds.reduce((sum, id) => sum + (mapState.stageResults[id]?.stars || 0), 0);

  document.getElementById("mtStatCleared").textContent = `${completedCount} / 100`;
  document.getElementById("mtStatStars").textContent = `${totalStars} / 300`;
  document.getElementById("mtStatBest").textContent =
    mapState.bestAccuracy !== null ? `${mapState.bestAccuracy}%` : "—";
  document.getElementById("mtStatCurrent").textContent = `Stage ${mapState.unlockedUpTo}`;
  document.getElementById("mtPlayCurrentLabel").textContent =
    completedCount >= 100 ? "Replay Stage 100" : `Play Stage ${mapState.unlockedUpTo}`;

  renderChapterFilter();

  const zonesContainer = document.getElementById("mtZonesList");
  zonesContainer.innerHTML = CHAPTERS.map((chapter) => {
    const chStages = STAGES.filter((s) => s.chapterId === chapter.id);
    const chCleared = chStages.filter((s) => mapState.stageResults[s.id]).length;
    const isHidden = selectedChapterFilter !== "all" && selectedChapterFilter !== chapter.id;

    const nodesHtml = chStages
      .map((stage) => {
        const result = mapState.stageResults[stage.id];
        const isCompleted = Boolean(result);
        const isUnlocked = stage.id <= mapState.unlockedUpTo;
        const isCurrent = stage.id === mapState.unlockedUpTo && !isCompleted;
        const classes = ["mtStageNode"];
        if (!isUnlocked) classes.push("is-locked");
        if (isCurrent) classes.push("is-current");
        if (isCompleted) classes.push("is-completed");

        const starsCount = result ? result.stars : 0;
        const starsHtml = [1, 2, 3]
          .map(
            (n) =>
              `<i class="fa-solid fa-star ${n <= starsCount ? "" : "is-empty"}" aria-hidden="true"></i>`,
          )
          .join("");

        let rightFooter = '<i class="fa-solid fa-lock" aria-hidden="true"></i> Locked';
        if (isCompleted) {
          rightFooter = `Best ${result.bestAcc}%`;
        } else if (isUnlocked) {
          rightFooter = isCurrent ? "Play Next →" : "Replay →";
        }

        return `
          <button type="button" class="${classes.join(" ")}" data-stage="${stage.id}" ${isUnlocked ? "" : "disabled"}>
            <div class="mtNodeTop">
              <span class="mtStageNum">${stage.id}</span>
              <span class="mtGameTag"><i class="fa-solid ${stage.meta.icon}" aria-hidden="true"></i> ${stage.meta.label}</span>
            </div>
            <div>
              <h4 class="mtStageTitle">${stage.name}</h4>
              <p class="mtStageTarget">Goal: ≥ ${stage.targetAccuracy}% (${stage.rounds} q)</p>
            </div>
            <div class="mtNodeBottom">
              <span class="mtStars" aria-label="${starsCount} of 3 stars">${starsHtml}</span>
              <span class="mtStageBest">${rightFooter}</span>
            </div>
          </button>
        `;
      })
      .join("");

    return `
      <section class="mtZoneCard ${isHidden ? "is-hidden" : ""}" data-chapter="${chapter.id}">
        <div class="mtZoneHeader">
          <div>
            <span class="mtZoneBadge">Chapter ${chapter.id} • Stages ${(chapter.id - 1) * 10 + 1}–${chapter.id * 10}</span>
            <h3 class="mtZoneTitle">${chapter.title}</h3>
          </div>
          <span class="mtZoneMeta">${chapter.subtitle} • ${chCleared}/10 cleared</span>
        </div>
        <div class="mtStagePath">
          ${nodesHtml}
        </div>
      </section>
    `;
  }).join("");

  zonesContainer.querySelectorAll(".mtStageNode[data-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.stage);
      const stage = STAGES.find((s) => s.id === id);
      if (stage && stage.id <= mapState.unlockedUpTo) {
        launchStage(stage);
      }
    });
  });
}

// Utilities for numeric option generation
function makeNumericChoices(correct, count = 4, minVal = 0) {
  const choices = new Set([correct]);
  const spread = Math.max(6, Math.round(Math.abs(correct) * 0.25) + 4);
  let attempts = 0;
  while (choices.size < count && attempts < 80) {
    attempts += 1;
    const offset = Math.floor(Math.random() * (spread * 2 + 1)) - spread;
    const cand = correct + offset;
    if (offset !== 0 && cand >= minVal) {
      choices.add(cand);
    }
  }
  let bump = 1;
  while (choices.size < count) {
    choices.add(Math.max(minVal, correct + bump));
    bump += 1;
  }
  return [...choices].sort(() => Math.random() - 0.5);
}

// Modal & 7 Math Increment Games
const modalBackdrop = document.getElementById("mtModalBackdrop");
const modalStagePill = document.getElementById("mtModalStagePill");
const modalTitle = document.getElementById("mtModalTitle");
const arenaRound = document.getElementById("mtArenaRound");
const arenaGoal = document.getElementById("mtArenaGoal");
const arenaTimer = document.getElementById("mtArenaTimer");
const timerBarFill = document.getElementById("mtTimerBarFill");
const arenaPrompt = document.getElementById("mtArenaPrompt");
const arenaBody = document.getElementById("mtArenaBody");

let countdownInterval = null;

function stopTimers() {
  clearInterval(countdownInterval);
  countdownInterval = null;
}

function closeStageModal() {
  stopTimers();
  modalBackdrop.classList.remove("is-open");
  modalBackdrop.setAttribute("aria-hidden", "true");
  arenaBody.innerHTML = "";
}

function launchStage(stage) {
  stopTimers();
  modalStagePill.textContent = `Stage ${stage.id} of 100 • ${stage.meta.label}`;
  modalTitle.textContent = stage.name;
  arenaGoal.textContent = `Goal: ≥ ${stage.targetAccuracy}%`;
  modalBackdrop.classList.add("is-open");
  modalBackdrop.setAttribute("aria-hidden", "false");

  let roundIdx = 0;
  let correctCount = 0;
  let answeredCount = 0;
  let secondsLeft = stage.timeLimitSec;
  let stageEnded = false;

  function updateTimerUi() {
    arenaTimer.textContent = `Time: ${secondsLeft}s`;
    const pct = Math.max(0, (secondsLeft / stage.timeLimitSec) * 100);
    timerBarFill.style.width = `${pct}%`;
    timerBarFill.classList.toggle("is-low", secondsLeft <= 8);
  }

  updateTimerUi();
  countdownInterval = setInterval(() => {
    if (stageEnded) return;
    secondsLeft -= 1;
    updateTimerUi();
    if (secondsLeft <= 0) {
      finishStage(true);
    }
  }, 1000);

  function finishStage(timedOut = false) {
    if (stageEnded) return;
    stageEnded = true;
    stopTimers();

    const accuracy = answeredCount > 0 ? Math.round((correctCount / stage.rounds) * 100) : 0;
    const passed = !timedOut && accuracy >= stage.targetAccuracy;

    let stars = 0;
    if (passed) {
      if (accuracy >= 95) stars = 3;
      else if (accuracy >= 80) stars = 2;
      else stars = 1;

      const prev = mapState.stageResults[stage.id];
      mapState.stageResults[stage.id] = {
        bestAcc: prev ? Math.max(prev.bestAcc, accuracy) : accuracy,
        stars: prev ? Math.max(prev.stars, stars) : stars,
      };
      if (mapState.bestAccuracy === null || accuracy > mapState.bestAccuracy) {
        mapState.bestAccuracy = accuracy;
      }
      if (stage.id >= mapState.unlockedUpTo && stage.id < 100) {
        mapState.unlockedUpTo = stage.id + 1;
      }
      saveMapState();
      syncMindGamesProgress(accuracy);
      renderSummaryAndMap();
    } else {
      syncMindGamesProgress(accuracy);
    }

    arenaRound.textContent = timedOut ? "Time's Up" : "Complete";
    arenaPrompt.textContent = timedOut
      ? `Timer ran out! Finish within ${stage.timeLimitSec}s to advance.`
      : passed
        ? stage.id < 100
          ? `Stage ${stage.id} cleared! Stage ${stage.id + 1} is now unlocked.`
          : "Stage 100 conquered! You completed the full 100-stage Math Map."
        : `Scored ${accuracy}% (Need ≥ ${stage.targetAccuracy}% to unlock Stage ${stage.id + 1}).`;

    const starsMarkup = [1, 2, 3]
      .map(
        (n) =>
          `<i class="fa-solid fa-star" style="color:${n <= stars ? "#F59E0B" : "#D1D9D3"}" aria-hidden="true"></i>`,
      )
      .join(" ");

    const nextStage = STAGES.find((s) => s.id === stage.id + 1);
    arenaBody.innerHTML = `
      <div class="mtSummaryCard">
        <div class="mtSummaryStars">${starsMarkup}</div>
        <p class="mtSummaryScore">${accuracy}% accuracy</p>
        <p style="margin:0;color:#5C6B63;font-size:0.86rem;">${correctCount}/${stage.rounds} solved • Target: ≥ ${stage.targetAccuracy}%</p>
        <div class="mtSummaryActions">
          <button type="button" class="mtBtnSecondary" id="mtRetryBtn">Play Again</button>
          ${passed && nextStage ? `<button type="button" class="mtBtnPrimary" id="mtNextBtn">Next: Stage ${nextStage.id} →</button>` : ""}
        </div>
      </div>
    `;

    document.getElementById("mtRetryBtn").addEventListener("click", () => launchStage(stage));
    const nextBtn = document.getElementById("mtNextBtn");
    if (nextBtn && nextStage) {
      nextBtn.addEventListener("click", () => launchStage(nextStage));
    }
  }

  function submitChoice(isCorrect) {
    if (stageEnded) return;
    answeredCount += 1;
    if (isCorrect) correctCount += 1;
    roundIdx += 1;
    if (roundIdx >= stage.rounds) {
      finishStage(false);
    } else {
      runRound();
    }
  }

  function pickMechanic() {
    if (stage.type !== "boss") return stage.type;
    return MATH_ROTATION[roundIdx % MATH_ROTATION.length];
  }

  function runRound() {
    arenaRound.textContent = `Question ${roundIdx + 1} / ${stage.rounds}`;
    const mech = pickMechanic();
    if (mech === "sprint") renderSprint();
    else if (mech === "missing") renderMissing();
    else if (mech === "operator") renderOperator();
    else if (mech === "compare") renderCompare();
    else if (mech === "sequence") renderSequence();
    else if (mech === "chain") renderChain();
  }

  // 1. Quick Sprint (+, -, ×, ÷, %, squares scaled by stage)
  function renderSprint() {
    const lvl = stage.chapterId;
    let text = "";
    let ans = 0;

    if (lvl >= 6 && Math.random() < 0.35) {
      const pctChoices = [10, 20, 25, 50];
      const pct = pctChoices[Math.floor(Math.random() * pctChoices.length)];
      const base = (Math.floor(Math.random() * 12) + 2) * 20;
      text = `${pct}% of ${base} = ?`;
      ans = Math.round((pct / 100) * base);
    } else if (lvl >= 8 && Math.random() < 0.35) {
      const base = Math.floor(Math.random() * 14) + 5;
      text = `${base}² = ?`;
      ans = base * base;
    } else if (lvl >= 2 && Math.random() < 0.45) {
      const maxMul = Math.min(16, 6 + lvl);
      const a = Math.floor(Math.random() * (maxMul - 1)) + 2;
      const b = Math.floor(Math.random() * 11) + 2;
      if (Math.random() < 0.35) {
        const prod = a * b;
        text = `${prod} ÷ ${a} = ?`;
        ans = b;
      } else {
        text = `${a} × ${b} = ?`;
        ans = a * b;
      }
    } else {
      const maxAdd = 15 + lvl * 12;
      const a = Math.floor(Math.random() * maxAdd) + 4;
      const b = Math.floor(Math.random() * maxAdd) + 3;
      if (Math.random() < 0.5) {
        text = `${a} + ${b} = ?`;
        ans = a + b;
      } else {
        const hi = Math.max(a, b);
        const lo = Math.min(a, b);
        text = `${hi} − ${lo} = ?`;
        ans = hi - lo;
      }
    }

    const opts = makeNumericChoices(ans, 4, 0);
    arenaPrompt.textContent = "Calculate accurately and pick the right answer:";
    arenaBody.innerHTML = `
      <div class="mtPromptCard"><p class="mtExprBig">${text}</p></div>
      <div class="mtOptionRow">
        ${opts.map((o) => `<button type="button" class="mtOptionBtn" data-val="${o}">${o}</button>`).join("")}
      </div>
    `;
    arenaBody.querySelectorAll(".mtOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => submitChoice(Number(btn.dataset.val) === ans));
    });
  }

  // 2. Missing Value / Equation
  function renderMissing() {
    const lvl = stage.chapterId;
    let text = "";
    let missing = 0;

    if (lvl >= 4) {
      const a = Math.floor(Math.random() * Math.min(12, 4 + lvl)) + 2;
      missing = Math.floor(Math.random() * 12) + 2;
      const rhs = a * missing;
      text = `${a} × ? = ${rhs}`;
    } else {
      const a = Math.floor(Math.random() * (14 + lvl * 8)) + 3;
      missing = Math.floor(Math.random() * (12 + lvl * 6)) + 2;
      text = `${a} + ? = ${a + missing}`;
    }

    const opts = makeNumericChoices(missing, 4, 1);
    arenaPrompt.textContent = "Find the missing value (?) that balances the equation:";
    arenaBody.innerHTML = `
      <div class="mtPromptCard"><p class="mtExprBig">${text}</p></div>
      <div class="mtOptionRow">
        ${opts.map((o) => `<button type="button" class="mtOptionBtn" data-val="${o}">${o}</button>`).join("")}
      </div>
    `;
    arenaBody.querySelectorAll(".mtOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => submitChoice(Number(btn.dataset.val) === missing));
    });
  }

  // 3. Find Operator (+, −, ×, ÷) with guaranteed unique solution
  function renderOperator() {
    const ops = ["+", "−", "×", "÷"];
    let a = 0;
    let b = 0;
    let rhs = 0;
    let chosenOp = "+";

    for (let tries = 0; tries < 50; tries += 1) {
      chosenOp = ops[Math.floor(Math.random() * (stage.chapterId >= 2 ? 4 : 2))];
      const cap = 8 + stage.chapterId * 4;
      if (chosenOp === "+") {
        a = Math.floor(Math.random() * cap) + 3;
        b = Math.floor(Math.random() * cap) + 3;
        rhs = a + b;
      } else if (chosenOp === "−") {
        a = Math.floor(Math.random() * cap) + 8;
        b = Math.floor(Math.random() * (a - 2)) + 2;
        rhs = a - b;
      } else if (chosenOp === "×") {
        a = Math.floor(Math.random() * 11) + 3;
        b = Math.floor(Math.random() * 11) + 3;
        rhs = a * b;
      } else {
        b = Math.floor(Math.random() * 10) + 2;
        const q = Math.floor(Math.random() * 11) + 2;
        a = b * q;
        rhs = q;
      }

      const matches = ops.filter((op) => {
        if (op === "+") return a + b === rhs;
        if (op === "−") return a - b === rhs;
        if (op === "×") return a * b === rhs;
        return b !== 0 && a / b === rhs;
      });
      if (matches.length === 1) break;
    }

    arenaPrompt.textContent = "Which operator makes the statement true?";
    arenaBody.innerHTML = `
      <div class="mtPromptCard"><p class="mtExprBig">${a} [ ? ] ${b} = ${rhs}</p></div>
      <div class="mtOptionRow">
        ${ops.map((op) => `<button type="button" class="mtOptionBtn" data-op="${op}">${op}</button>`).join("")}
      </div>
    `;
    arenaBody.querySelectorAll(".mtOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => submitChoice(btn.dataset.op === chosenOp));
    });
  }

  // 4. Compare Expressions (<, =, >)
  function renderCompare() {
    const mkSide = () => {
      const lvl = stage.chapterId;
      if (lvl >= 2 && Math.random() < 0.5) {
        const a = Math.floor(Math.random() * (5 + lvl)) + 2;
        const b = Math.floor(Math.random() * 10) + 2;
        return { text: `${a} × ${b}`, val: a * b };
      }
      const a = Math.floor(Math.random() * (12 + lvl * 6)) + 5;
      const b = Math.floor(Math.random() * (10 + lvl * 5)) + 3;
      return Math.random() < 0.5
        ? { text: `${a} + ${b}`, val: a + b }
        : { text: `${Math.max(a, b) + 4} − ${Math.min(a, b)}`, val: Math.max(a, b) + 4 - Math.min(a, b) };
    };

    const left = mkSide();
    const right = mkSide();
    const correctRel = left.val < right.val ? "<" : left.val > right.val ? ">" : "=";

    arenaPrompt.textContent = "Compare the two sides carefully:";
    arenaBody.innerHTML = `
      <div class="mtPromptCard">
        <div class="mtCompareBox">
          <span class="mtCompareSide">${left.text}</span>
          <span style="font-size:1.5rem;font-weight:900;color:#65A30D;">?</span>
          <span class="mtCompareSide">${right.text}</span>
        </div>
      </div>
      <div class="mtOptionRow is-triple">
        <button type="button" class="mtOptionBtn" data-rel="<">&lt; Less</button>
        <button type="button" class="mtOptionBtn" data-rel="=">= Equal</button>
        <button type="button" class="mtOptionBtn" data-rel=">">&gt; Greater</button>
      </div>
    `;
    arenaBody.querySelectorAll(".mtOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => submitChoice(btn.dataset.rel === correctRel));
    });
  }

  // 5. Number Pattern Sequence
  function renderSequence() {
    const start = Math.floor(Math.random() * 15) + 2;
    let terms = [];
    let nextVal = 0;

    if (stage.chapterId >= 5 && Math.random() < 0.35) {
      // Exponential or growing difference
      const ratio = 2;
      let cur = Math.floor(Math.random() * 4) + 2;
      terms = Array.from({ length: 4 }, (_, i) => cur * Math.pow(ratio, i));
      nextVal = cur * Math.pow(ratio, 4);
    } else {
      const step = Math.floor(Math.random() * (4 + stage.chapterId * 2)) + 2;
      terms = Array.from({ length: 4 }, (_, i) => start + i * step);
      nextVal = start + 4 * step;
    }

    const opts = makeNumericChoices(nextVal, 4, 1);
    arenaPrompt.textContent = "Spot the rule and find the next number in the sequence:";
    arenaBody.innerHTML = `
      <div class="mtPromptCard"><p class="mtExprBig">${terms.join(", ")}, ?</p></div>
      <div class="mtOptionRow">
        ${opts.map((o) => `<button type="button" class="mtOptionBtn" data-val="${o}">${o}</button>`).join("")}
      </div>
    `;
    arenaBody.querySelectorAll(".mtOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => submitChoice(Number(btn.dataset.val) === nextVal));
    });
  }

  // 6. Mental Arithmetic Chain
  function renderChain() {
    const stepCount = stage.chapterId <= 4 ? 2 : stage.chapterId <= 7 ? 3 : 4;
    let current = Math.floor(Math.random() * 15) + 5;
    const startVal = current;
    const opsHtml = [`<span class="mtChainStep is-start">Start ${startVal}</span>`];

    for (let i = 0; i < stepCount; i += 1) {
      const roll = Math.random();
      if (roll < 0.35 && stage.chapterId >= 3 && current <= 25) {
        const mult = Math.floor(Math.random() * 3) + 2;
        current *= mult;
        opsHtml.push(`<span class="mtChainStep">× ${mult}</span>`);
      } else if (roll < 0.65 || current < 10) {
        const add = Math.floor(Math.random() * 12) + 3;
        current += add;
        opsHtml.push(`<span class="mtChainStep">+ ${add}</span>`);
      } else {
        const sub = Math.floor(Math.random() * Math.min(12, current - 1)) + 2;
        current -= sub;
        opsHtml.push(`<span class="mtChainStep">− ${sub}</span>`);
      }
    }
    opsHtml.push(`<span class="mtChainStep">= ?</span>`);

    const opts = makeNumericChoices(current, 4, 0);
    arenaPrompt.textContent = "Follow the chain from left to right and compute the final result:";
    arenaBody.innerHTML = `
      <div class="mtPromptCard"><div class="mtChainRow">${opsHtml.join("")}</div></div>
      <div class="mtOptionRow">
        ${opts.map((o) => `<button type="button" class="mtOptionBtn" data-val="${o}">${o}</button>`).join("")}
      </div>
    `;
    arenaBody.querySelectorAll(".mtOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => submitChoice(Number(btn.dataset.val) === current));
    });
  }

  runRound();
}

document.getElementById("mtCloseBtn").addEventListener("click", closeStageModal);
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeStageModal();
});

document.getElementById("mtPlayCurrentBtn").addEventListener("click", () => {
  const stage = STAGES.find((s) => s.id === mapState.unlockedUpTo) || STAGES[0];
  launchStage(stage);
});

document.getElementById("mtJumpCurrentBtn").addEventListener("click", () => {
  selectedChapterFilter = "all";
  renderSummaryAndMap();
  const node = document.querySelector(`.mtStageNode[data-stage="${mapState.unlockedUpTo}"]`);
  if (node) node.scrollIntoView({ behavior: "smooth", block: "center" });
});

document.getElementById("mtResetMapBtn").addEventListener("click", () => {
  mapState = { unlockedUpTo: 1, stageResults: {}, bestAccuracy: null };
  saveMapState();
  try {
    const raw = localStorage.getItem(MIND_GAMES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      parsed.math = { score: 0, bestSolved: 0, bestAccuracy: null, sessions: 0, stagesCompleted: 0 };
      localStorage.setItem(MIND_GAMES_KEY, JSON.stringify(parsed));
    }
  } catch (e) {
    // ignore storage errors
  }
  renderSummaryAndMap();
});

renderSummaryAndMap();
