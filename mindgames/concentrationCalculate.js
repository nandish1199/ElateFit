const MIND_GAMES_KEY = "elatefit_mind_games_v1";
const CONCENTRATION_MAP_KEY = "elatefit_concentration_map_v1";

const ZONES = [
  { id: 1, title: "Deepening Focus", subtitle: "Gentle scanning, spot-the-diff, and focus tables (Stages 1–8)" },
  { id: 2, title: "Interference Shield", subtitle: "Resist lookalike distractors and color interference (Stages 9–16)" },
  { id: 3, title: "Sustained Attention", subtitle: "Conjunction counting, dual-rule Stroop, and longer grids (Stages 17–24)" },
  { id: 4, title: "High-Density Filter", subtitle: "Dense visual arrays and tight timing tolerance (Stages 25–32)" },
  { id: 5, title: "Zenith Flow Gauntlet", subtitle: "Master multi-discipline concentration endurance (Stages 33–40)" },
];

const GAME_META = {
  oddity: { label: "Odd One Out", icon: "fa-magnifying-glass" },
  schulte: { label: "Schulte Grid", icon: "fa-table-cells" },
  stroop: { label: "Dual Stroop", icon: "fa-eye" },
  count: { label: "Target Count", icon: "fa-layer-group" },
  compare: { label: "Twin Check", icon: "fa-code-compare" },
  gauntlet: { label: "Zen Gauntlet", icon: "fa-compass" },
};

const FOCUS_ROTATION = ["oddity", "schulte", "stroop", "count", "compare"];

// Build 40 progressive increment stages across 5 zones (8 stages per zone)
const STAGES = Array.from({ length: 40 }, (_, idx) => {
  const id = idx + 1;
  const zoneId = Math.ceil(id / 8);
  const isBoss = id % 8 === 0;
  const type = isBoss ? "gauntlet" : FOCUS_ROTATION[idx % FOCUS_ROTATION.length];
  const targetAccuracy = Math.min(90, Math.round(60 + (idx * 30) / 39));
  const timeLimitSec = Math.max(22, Math.round(52 - idx * 0.65));
  const rounds = type === "schulte" ? 1 : isBoss ? 5 : id <= 12 ? 3 : 4;

  return {
    id,
    zoneId,
    isBoss,
    type,
    name: isBoss ? `Zone ${zoneId} Mastery` : `${GAME_META[type].label} Lv.${Math.ceil(id / 5)}`,
    targetAccuracy,
    timeLimitSec,
    rounds,
    meta: GAME_META[type],
  };
});

function loadMapState() {
  try {
    const raw = localStorage.getItem(CONCENTRATION_MAP_KEY);
    if (!raw) {
      return { unlockedUpTo: 1, stageResults: {}, bestAccuracy: null };
    }
    const parsed = JSON.parse(raw);
    return {
      unlockedUpTo: Math.max(1, Math.min(40, Number(parsed.unlockedUpTo) || 1)),
      stageResults: parsed.stageResults || {},
      bestAccuracy: parsed.bestAccuracy ?? null,
    };
  } catch (e) {
    return { unlockedUpTo: 1, stageResults: {}, bestAccuracy: null };
  }
}

let mapState = loadMapState();

function saveMapState() {
  try {
    localStorage.setItem(CONCENTRATION_MAP_KEY, JSON.stringify(mapState));
  } catch (e) {
    // ignore storage quota errors
  }
}

function syncMindGamesProgress(accuracy) {
  try {
    const completedCount = Object.keys(mapState.stageResults).length;
    const raw = localStorage.getItem(MIND_GAMES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const prevConc = parsed.concentration || {
      score: 0,
      bestAccuracy: null,
      sessions: 0,
      stagesCompleted: 0,
    };

    let bestAcc = prevConc.bestAccuracy;
    if (accuracy !== null && (bestAcc === null || accuracy > bestAcc)) {
      bestAcc = accuracy;
    }
    if (mapState.bestAccuracy !== null && (bestAcc === null || mapState.bestAccuracy > bestAcc)) {
      bestAcc = mapState.bestAccuracy;
    }

    parsed.concentration = {
      score: Math.min(100, Math.round((completedCount / 40) * 100)),
      bestAccuracy: bestAcc,
      sessions: (prevConc.sessions || 0) + 1,
      stagesCompleted: completedCount,
    };
    localStorage.setItem(MIND_GAMES_KEY, JSON.stringify(parsed));
  } catch (e) {
    // ignore storage errors
  }
}

function renderSummaryAndMap() {
  const clearedIds = Object.keys(mapState.stageResults);
  const completedCount = clearedIds.length;
  const totalStars = clearedIds.reduce((sum, id) => sum + (mapState.stageResults[id]?.stars || 0), 0);

  document.getElementById("ccStatCleared").textContent = `${completedCount} / 40`;
  document.getElementById("ccStatStars").textContent = `${totalStars} / 120`;
  document.getElementById("ccStatBest").textContent =
    mapState.bestAccuracy !== null ? `${mapState.bestAccuracy}%` : "—";
  document.getElementById("ccStatCurrent").textContent = `Stage ${mapState.unlockedUpTo}`;
  document.getElementById("ccPlayCurrentLabel").textContent =
    completedCount >= 40 ? "Replay Stage 40" : `Play Stage ${mapState.unlockedUpTo}`;

  const zonesContainer = document.getElementById("ccZonesList");
  zonesContainer.innerHTML = ZONES.map((zone) => {
    const zoneStages = STAGES.filter((s) => s.zoneId === zone.id);
    const zoneCleared = zoneStages.filter((s) => mapState.stageResults[s.id]).length;

    const nodesHtml = zoneStages
      .map((stage) => {
        const result = mapState.stageResults[stage.id];
        const isCompleted = Boolean(result);
        const isUnlocked = stage.id <= mapState.unlockedUpTo;
        const isCurrent = stage.id === mapState.unlockedUpTo && !isCompleted;
        const classes = ["ccStageNode"];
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
            <div class="ccNodeTop">
              <span class="ccStageNum">${stage.id}</span>
              <span class="ccGameTag"><i class="fa-solid ${stage.meta.icon}" aria-hidden="true"></i> ${stage.meta.label}</span>
            </div>
            <div>
              <h4 class="ccStageTitle">${stage.name}</h4>
              <p class="ccStageTarget">Goal: ≥ ${stage.targetAccuracy}% • ${stage.timeLimitSec}s</p>
            </div>
            <div class="ccNodeBottom">
              <span class="ccStars" aria-label="${starsCount} of 3 stars">${starsHtml}</span>
              <span class="ccStageBest">${rightFooter}</span>
            </div>
          </button>
        `;
      })
      .join("");

    return `
      <section class="ccZoneCard" data-zone="${zone.id}">
        <div class="ccZoneHeader">
          <div>
            <span class="ccZoneBadge">Zone ${zone.id} • Stages ${(zone.id - 1) * 8 + 1}–${zone.id * 8}</span>
            <h3 class="ccZoneTitle">${zone.title}</h3>
          </div>
          <span class="ccZoneMeta">${zone.subtitle} • ${zoneCleared}/8 cleared</span>
        </div>
        <div class="ccStagePath">
          ${nodesHtml}
        </div>
      </section>
    `;
  }).join("");

  zonesContainer.querySelectorAll(".ccStageNode[data-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.stage);
      const stage = STAGES.find((s) => s.id === id);
      if (stage && stage.id <= mapState.unlockedUpTo) {
        launchStage(stage);
      }
    });
  });
}

// Modal & 6 Concentration Mechanics
const modalBackdrop = document.getElementById("ccModalBackdrop");
const modalStagePill = document.getElementById("ccModalStagePill");
const modalTitle = document.getElementById("ccModalTitle");
const arenaRound = document.getElementById("ccArenaRound");
const arenaGoal = document.getElementById("ccArenaGoal");
const arenaTimer = document.getElementById("ccArenaTimer");
const timerBarFill = document.getElementById("ccTimerBarFill");
const arenaPrompt = document.getElementById("ccArenaPrompt");
const arenaBody = document.getElementById("ccArenaBody");

let countdownInterval = null;
let roundTimeout = null;

function stopTimers() {
  clearInterval(countdownInterval);
  clearTimeout(roundTimeout);
  countdownInterval = null;
  roundTimeout = null;
}

function closeStageModal() {
  stopTimers();
  modalBackdrop.classList.remove("is-open");
  modalBackdrop.setAttribute("aria-hidden", "true");
  arenaBody.innerHTML = "";
}

function launchStage(stage) {
  stopTimers();
  modalStagePill.textContent = `Stage ${stage.id} of 40 • ${stage.meta.label}`;
  modalTitle.textContent = stage.name;
  arenaGoal.textContent = `Goal: ≥ ${stage.targetAccuracy}%`;
  modalBackdrop.classList.add("is-open");
  modalBackdrop.setAttribute("aria-hidden", "false");

  let roundIndex = 0;
  let totalAttempts = 0;
  let correctHits = 0;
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

    const accuracy =
      totalAttempts > 0 ? Math.round((correctHits / totalAttempts) * 100) : 0;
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
      if (stage.id >= mapState.unlockedUpTo && stage.id < 40) {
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
      ? `Timer ran out! Complete all rounds before ${stage.timeLimitSec}s expires.`
      : passed
        ? stage.id < 40
          ? `Stage ${stage.id} cleared! Stage ${stage.id + 1} is now unlocked.`
          : "Stage 40 mastered! You completed all 40 concentration stages."
        : `Scored ${accuracy}% (Need ≥ ${stage.targetAccuracy}% to unlock Stage ${stage.id + 1}).`;

    const starsMarkup = [1, 2, 3]
      .map(
        (n) =>
          `<i class="fa-solid fa-star" style="color:${n <= stars ? "#F59E0B" : "#D1D9D3"}" aria-hidden="true"></i>`,
      )
      .join(" ");

    const nextStage = STAGES.find((s) => s.id === stage.id + 1);
    arenaBody.innerHTML = `
      <div class="ccSummaryCard">
        <div class="ccSummaryStars">${starsMarkup}</div>
        <p class="ccSummaryScore">${accuracy}% accuracy</p>
        <p style="margin:0;color:#5C6B63;font-size:0.86rem;">Target: ≥ ${stage.targetAccuracy}% • Time left: ${secondsLeft}s</p>
        <div class="ccSummaryActions">
          <button type="button" class="ccBtnSecondary" id="ccRetryBtn">Play Again</button>
          ${passed && nextStage ? `<button type="button" class="ccBtnPrimary" id="ccNextBtn">Next: Stage ${nextStage.id} →</button>` : ""}
        </div>
      </div>
    `;

    document.getElementById("ccRetryBtn").addEventListener("click", () => launchStage(stage));
    const nextBtn = document.getElementById("ccNextBtn");
    if (nextBtn && nextStage) {
      nextBtn.addEventListener("click", () => launchStage(nextStage));
    }
  }

  function advanceRound() {
    roundIndex += 1;
    if (roundIndex >= stage.rounds) {
      finishStage(false);
    } else {
      runNextRound();
    }
  }

  function pickMechanic() {
    if (stage.type !== "gauntlet") return stage.type;
    const bossPool = ["oddity", "stroop", "count", "compare", "schulte"];
    return bossPool[roundIndex % bossPool.length];
  }

  function runNextRound() {
    if (stageEnded) return;
    arenaRound.textContent = `Round ${roundIndex + 1} / ${stage.rounds}`;
    const mechanic = pickMechanic();
    if (mechanic === "oddity") runOddityRound();
    else if (mechanic === "schulte") runSchulteRound();
    else if (mechanic === "stroop") runStroopRound();
    else if (mechanic === "count") runCountRound();
    else if (mechanic === "compare") runCompareRound();
  }

  // 1. Odd One Out
  function runOddityRound() {
    const easyPairs = [["O", "Q"], ["E", "F"], ["8", "B"], ["5", "S"], ["C", "G"]];
    const midPairs = [["M", "W"], ["p", "q"], ["b", "d"], ["6", "9"], ["X", "K"]];
    const hardPairs = [["I", "l"], ["O", "0"], ["rn", "m"], ["vv", "w"], ["Z", "2"]];
    const pool = stage.id <= 12 ? easyPairs : stage.id <= 26 ? midPairs : hardPairs;
    const pair = pool[Math.floor(Math.random() * pool.length)];

    const cols = stage.id <= 12 ? 3 : stage.id <= 28 ? 4 : 5;
    const rows = stage.id <= 12 ? 3 : 4;
    const count = cols * rows;
    const oddIdx = Math.floor(Math.random() * count);

    arenaPrompt.textContent = `Spot and tap the one "${pair[1]}" hidden among "${pair[0]}" tiles.`;
    arenaBody.innerHTML = `<div class="ccFocusGrid" id="ccOddGrid" style="grid-template-columns:repeat(${cols}, 1fr)"></div>`;
    const grid = document.getElementById("ccOddGrid");

    for (let i = 0; i < count; i += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ccFocusTile";
      btn.textContent = i === oddIdx ? pair[1] : pair[0];
      btn.addEventListener("click", () => {
        if (stageEnded) return;
        totalAttempts += 1;
        if (i === oddIdx) {
          correctHits += 1;
          btn.classList.add("is-done");
          roundTimeout = setTimeout(advanceRound, 180);
        } else {
          btn.classList.add("is-wrong");
          setTimeout(() => btn.classList.remove("is-wrong"), 220);
        }
      });
      grid.appendChild(btn);
    }
  }

  // 2. Schulte Sequential Grid
  function runSchulteRound() {
    const cols = stage.id <= 16 ? 3 : stage.id <= 30 ? 4 : 5;
    const rows = stage.id <= 16 ? 3 : 4;
    const totalNums = cols * rows;
    const nums = Array.from({ length: totalNums }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
    let expected = 1;

    arenaPrompt.textContent = `Tap numbers 1 through ${totalNums} in exact ascending order without breaking focus.`;
    arenaBody.innerHTML = `
      <div class="ccSchulteBanner" id="ccSchulteBanner">Find next: <strong>1</strong> of ${totalNums}</div>
      <div class="ccFocusGrid" id="ccSchulteGrid" style="grid-template-columns:repeat(${cols}, 1fr)"></div>
    `;
    const grid = document.getElementById("ccSchulteGrid");
    const banner = document.getElementById("ccSchulteBanner");

    nums.forEach((num) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ccFocusTile";
      btn.textContent = String(num);
      btn.addEventListener("click", () => {
        if (stageEnded || btn.classList.contains("is-done")) return;
        totalAttempts += 1;
        if (num === expected) {
          correctHits += 1;
          btn.classList.add("is-done");
          expected += 1;
          if (expected > totalNums) {
            roundTimeout = setTimeout(advanceRound, 200);
          } else {
            banner.innerHTML = `Find next: <strong>${expected}</strong> of ${totalNums}`;
          }
        } else {
          btn.classList.add("is-wrong");
          setTimeout(() => btn.classList.remove("is-wrong"), 220);
        }
      });
      grid.appendChild(btn);
    });
  }

  // 3. Dual-Rule Stroop Filter
  function runStroopRound() {
    const colors = [
      { id: "RED", hex: "#DC2626" },
      { id: "BLUE", hex: "#2563EB" },
      { id: "GREEN", hex: "#16A34A" },
      { id: "PURPLE", hex: "#7C3AED" },
    ];
    const word = colors[Math.floor(Math.random() * colors.length)];
    const ink = colors[Math.floor(Math.random() * colors.length)];
    const askWordRule = stage.id >= 14 && Math.random() < 0.45;
    const targetAnswer = askWordRule ? word.id : ink.id;

    arenaPrompt.textContent = "Follow the active rule carefully and avoid cognitive interference.";
    arenaBody.innerHTML = `
      <div class="ccPromptCard">
        <span class="ccRulePill">${askWordRule ? "Rule: Tap the WRITTEN WORD" : "Rule: Tap the INK COLOR"}</span>
        <p class="ccStroopWord" style="color:${ink.hex}">${word.id}</p>
      </div>
      <div class="ccOptionRow">
        ${colors.map((c) => `<button type="button" class="ccOptionBtn" data-ans="${c.id}">${c.id}</button>`).join("")}
      </div>
    `;

    arenaBody.querySelectorAll(".ccOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (stageEnded) return;
        totalAttempts += 1;
        if (btn.dataset.ans === targetAnswer) {
          correctHits += 1;
        }
        advanceRound();
      });
    });
  }

  // 4. Target Symbol Counter
  function runCountRound() {
    const shapes = [
      { id: "leaf", label: "Leaf", icon: "fa-leaf" },
      { id: "bolt", label: "Bolt", icon: "fa-bolt" },
      { id: "sun", label: "Sun", icon: "fa-sun" },
      { id: "drop", label: "Droplet", icon: "fa-droplet" },
    ];
    const palette = [
      { id: "green", label: "GREEN", hex: "#16A34A" },
      { id: "orange", label: "ORANGE", hex: "#EA580C" },
      { id: "blue", label: "BLUE", hex: "#2563EB" },
    ];

    const conjunctionMode = stage.id >= 16;
    const totalTokens = stage.id <= 12 ? 12 : stage.id <= 24 ? 16 : 20;
    const targetShape = shapes[Math.floor(Math.random() * shapes.length)];
    const targetColor = palette[Math.floor(Math.random() * palette.length)];

    const tokens = [];
    let matchCount = 0;
    for (let i = 0; i < totalTokens; i += 1) {
      const sh = shapes[Math.floor(Math.random() * shapes.length)];
      const col = palette[Math.floor(Math.random() * palette.length)];
      const isMatch = conjunctionMode
        ? sh.id === targetShape.id && col.id === targetColor.id
        : sh.id === targetShape.id;
      if (isMatch) matchCount += 1;
      tokens.push({ sh, col });
    }

    // Ensure at least 1 match exists
    if (matchCount === 0) {
      tokens[0] = { sh: targetShape, col: targetColor };
      matchCount = 1;
    }

    const choices = new Set([matchCount]);
    while (choices.size < 4) {
      const cand = matchCount + (Math.floor(Math.random() * 5) - 2);
      if (cand >= 0) choices.add(cand);
    }

    arenaPrompt.textContent = conjunctionMode
      ? `Count ONLY the ${targetColor.label} ${targetShape.label} icons below.`
      : `Count how many ${targetShape.label} icons appear below.`;

    arenaBody.innerHTML = `
      <div class="ccCountField">
        ${tokens
          .map(
            (t) =>
              `<span class="ccCountToken" style="color:${t.col.hex}"><i class="fa-solid ${t.sh.icon}" aria-hidden="true"></i></span>`,
          )
          .join("")}
      </div>
      <div class="ccOptionRow">
        ${[...choices]
          .sort((a, b) => a - b)
          .map((n) => `<button type="button" class="ccOptionBtn" data-count="${n}">${n}</button>`)
          .join("")}
      </div>
    `;

    arenaBody.querySelectorAll(".ccOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (stageEnded) return;
        totalAttempts += 1;
        if (Number(btn.dataset.count) === matchCount) {
          correctHits += 1;
        }
        advanceRound();
      });
    });
  }

  // 5. Twin Detail Comparison
  function runCompareRound() {
    const chars = "ABDFHKMNQRSW235789";
    const confusables = { A: "4", B: "8", D: "O", F: "E", M: "N", Q: "O", S: "5", "2": "Z", "8": "B" };
    const len = stage.id <= 12 ? 5 : stage.id <= 26 ? 6 : 8;
    const seq = Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]);
    const identical = Math.random() < 0.5;
    const seq2 = [...seq];

    if (!identical) {
      const mutIdx = Math.floor(Math.random() * len);
      const orig = seq2[mutIdx];
      seq2[mutIdx] = confusables[orig] || (orig === "K" ? "X" : "K");
    }

    arenaPrompt.textContent = "Inspect every character closely. Are these two sequences identical?";
    arenaBody.innerHTML = `
      <div class="ccPromptCard">
        <div class="ccCompareRow">
          <div class="ccCodeBox">${seq.join("")}</div>
          <div class="ccCodeBox">${seq2.join("")}</div>
        </div>
      </div>
      <div class="ccOptionRow">
        <button type="button" class="ccOptionBtn" data-same="yes">Exact Match</button>
        <button type="button" class="ccOptionBtn" data-same="no">Different</button>
      </div>
    `;

    arenaBody.querySelectorAll(".ccOptionBtn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (stageEnded) return;
        totalAttempts += 1;
        const pickedSame = btn.dataset.same === "yes";
        if (pickedSame === identical) {
          correctHits += 1;
        }
        advanceRound();
      });
    });
  }

  runNextRound();
}

document.getElementById("ccCloseBtn").addEventListener("click", closeStageModal);
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeStageModal();
});

document.getElementById("ccPlayCurrentBtn").addEventListener("click", () => {
  const stage = STAGES.find((s) => s.id === mapState.unlockedUpTo) || STAGES[0];
  launchStage(stage);
});

document.getElementById("ccResetMapBtn").addEventListener("click", () => {
  mapState = { unlockedUpTo: 1, stageResults: {}, bestAccuracy: null };
  saveMapState();
  try {
    const raw = localStorage.getItem(MIND_GAMES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      parsed.concentration = { score: 0, bestAccuracy: null, sessions: 0, stagesCompleted: 0 };
      localStorage.setItem(MIND_GAMES_KEY, JSON.stringify(parsed));
    }
  } catch (e) {
    // ignore storage errors
  }
  renderSummaryAndMap();
});

renderSummaryAndMap();
