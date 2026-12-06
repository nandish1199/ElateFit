const MIND_GAMES_KEY = "elatefit_mind_games_v1";
const REACTION_MAP_KEY = "elatefit_reaction_map_v1";

const ZONES = [
  { id: 1, title: "Warm-Up Sparks", subtitle: "Build baseline visual speed (Stages 1–6)" },
  { id: 2, title: "Precision Targets", subtitle: "Combine eyes and quick spatial taps (Stages 7–12)" },
  { id: 3, title: "Impulse & Direction", subtitle: "Fast directional and Go/No-Go decisions (Stages 13–18)" },
  { id: 4, title: "Color & Split-Second", subtitle: "Filter distractions at high speed (Stages 19–24)" },
  { id: 5, title: "Master Reflex Gauntlet", subtitle: "Peak speed multi-game challenges (Stages 25–30)" },
];

const GAME_META = {
  signal: { label: "Green Signal", icon: "fa-bolt" },
  grid: { label: "Target Tap", icon: "fa-bullseye" },
  gonogo: { label: "Go / No-Go", icon: "fa-traffic-light" },
  arrows: { label: "Direction Dash", icon: "fa-arrows-up-down-left-right" },
  colors: { label: "Color Key", icon: "fa-palette" },
  gauntlet: { label: "Reflex Gauntlet", icon: "fa-fire" },
};

const GAME_ROTATION = ["signal", "grid", "gonogo", "arrows", "colors"];

// Build 30 progressive increment stages (targetMs shrinks smoothly from 700ms down to 250ms)
const STAGES = Array.from({ length: 30 }, (_, idx) => {
  const id = idx + 1;
  const zoneId = Math.ceil(id / 6);
  const isMilestone = id % 6 === 0;
  const type = isMilestone ? "gauntlet" : GAME_ROTATION[idx % GAME_ROTATION.length];
  const targetMs = Math.round(700 - (idx * (450 / 29)));
  const rounds = isMilestone ? 5 : id <= 6 ? 3 : id <= 18 ? 4 : 5;
  return {
    id,
    zoneId,
    isMilestone,
    type,
    name: isMilestone ? `Zone ${zoneId} Boss` : `${GAME_META[type].label} Lv.${Math.ceil(id / 5)}`,
    targetMs,
    rounds,
    meta: GAME_META[type],
  };
});

function loadMapState() {
  try {
    const raw = localStorage.getItem(REACTION_MAP_KEY);
    if (!raw) {
      return { unlockedUpTo: 1, stageResults: {}, bestOverallMs: null };
    }
    const parsed = JSON.parse(raw);
    return {
      unlockedUpTo: Math.max(1, Math.min(30, Number(parsed.unlockedUpTo) || 1)),
      stageResults: parsed.stageResults || {},
      bestOverallMs: parsed.bestOverallMs ?? null,
    };
  } catch (e) {
    return { unlockedUpTo: 1, stageResults: {}, bestOverallMs: null };
  }
}

let mapState = loadMapState();

function syncMindGamesProgress(sessionBestMs) {
  try {
    const completedCount = Object.keys(mapState.stageResults).length;
    const raw = localStorage.getItem(MIND_GAMES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const prevReaction = parsed.reaction || { score: 0, bestMs: null, sessions: 0, stagesCompleted: 0 };

    let nextBestMs = prevReaction.bestMs;
    if (sessionBestMs !== null && (nextBestMs === null || sessionBestMs < nextBestMs)) {
      nextBestMs = sessionBestMs;
    }
    if (mapState.bestOverallMs !== null && (nextBestMs === null || mapState.bestOverallMs < nextBestMs)) {
      nextBestMs = mapState.bestOverallMs;
    }

    parsed.reaction = {
      score: Math.min(100, Math.round((completedCount / 30) * 100)),
      bestMs: nextBestMs,
      sessions: (prevReaction.sessions || 0) + 1,
      stagesCompleted: completedCount,
    };
    localStorage.setItem(MIND_GAMES_KEY, JSON.stringify(parsed));
  } catch (e) {
    // ignore storage quota errors
  }
}

function saveMapState() {
  try {
    localStorage.setItem(REACTION_MAP_KEY, JSON.stringify(mapState));
  } catch (e) {
    // ignore storage quota errors
  }
}

function renderSummaryAndMap() {
  const clearedIds = Object.keys(mapState.stageResults);
  const completedCount = clearedIds.length;
  const totalStars = clearedIds.reduce((sum, id) => sum + (mapState.stageResults[id]?.stars || 0), 0);

  document.getElementById("rcStatCleared").textContent = `${completedCount} / 30`;
  document.getElementById("rcStatStars").textContent = `${totalStars} / 90`;
  document.getElementById("rcStatBest").textContent =
    mapState.bestOverallMs !== null ? `${mapState.bestOverallMs} ms` : "—";
  document.getElementById("rcStatCurrent").textContent = `Stage ${mapState.unlockedUpTo}`;
  document.getElementById("rcPlayCurrentLabel").textContent =
    completedCount >= 30 ? "Replay Stage 30" : `Play Stage ${mapState.unlockedUpTo}`;

  const zonesContainer = document.getElementById("rcZonesList");
  zonesContainer.innerHTML = ZONES.map((zone) => {
    const zoneStages = STAGES.filter((s) => s.zoneId === zone.id);
    const zoneCleared = zoneStages.filter((s) => mapState.stageResults[s.id]).length;

    const nodesHtml = zoneStages
      .map((stage) => {
        const result = mapState.stageResults[stage.id];
        const isCompleted = Boolean(result);
        const isUnlocked = stage.id <= mapState.unlockedUpTo;
        const isCurrent = stage.id === mapState.unlockedUpTo && !isCompleted;
        const classes = ["rcStageNode"];
        if (!isUnlocked) classes.push("is-locked");
        if (isCurrent) classes.push("is-current");
        if (isCompleted) classes.push("is-completed");
        if (stage.isMilestone) classes.push("is-milestone");

        const starsCount = result ? result.stars : 0;
        const starsHtml = [1, 2, 3]
          .map(
            (n) =>
              `<i class="fa-solid fa-star ${n <= starsCount ? "" : "is-empty"}" aria-hidden="true"></i>`,
          )
          .join("");

        let rightFooter = '<i class="fa-solid fa-lock" aria-hidden="true"></i> Locked';
        if (isCompleted) {
          rightFooter = `Best ${result.bestMs} ms`;
        } else if (isUnlocked) {
          rightFooter = isCurrent ? "Play Next →" : "Replay →";
        }

        return `
          <button type="button" class="${classes.join(" ")}" data-stage="${stage.id}" ${isUnlocked ? "" : "disabled"}>
            <div class="rcNodeTop">
              <span class="rcStageNum">${stage.id}</span>
              <span class="rcGameTag"><i class="fa-solid ${stage.meta.icon}" aria-hidden="true"></i> ${stage.meta.label}</span>
            </div>
            <div>
              <h4 class="rcStageTitle">${stage.name}</h4>
              <p class="rcStageTarget">Goal: Avg ≤ ${stage.targetMs} ms (${stage.rounds} rounds)</p>
            </div>
            <div class="rcNodeBottom">
              <span class="rcStars" aria-label="${starsCount} of 3 stars">${starsHtml}</span>
              <span class="rcStageBest">${rightFooter}</span>
            </div>
          </button>
        `;
      })
      .join("");

    return `
      <section class="rcZoneCard" data-zone="${zone.id}">
        <div class="rcZoneHeader">
          <div>
            <span class="rcZoneBadge">Zone ${zone.id} • Stages ${(zone.id - 1) * 6 + 1}–${zone.id * 6}</span>
            <h3 class="rcZoneTitle">${zone.title}</h3>
          </div>
          <span class="rcZoneMeta">${zone.subtitle} • ${zoneCleared}/6 cleared</span>
        </div>
        <div class="rcStagePath">
          ${nodesHtml}
        </div>
      </section>
    `;
  }).join("");

  zonesContainer.querySelectorAll(".rcStageNode[data-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.stage);
      const stage = STAGES.find((s) => s.id === id);
      if (stage && stage.id <= mapState.unlockedUpTo) {
        launchStage(stage);
      }
    });
  });
}

// Stage Modal & 6 Reaction Mechanics
const modalBackdrop = document.getElementById("rcModalBackdrop");
const modalStagePill = document.getElementById("rcModalStagePill");
const modalTitle = document.getElementById("rcModalTitle");
const arenaRound = document.getElementById("rcArenaRound");
const arenaTarget = document.getElementById("rcArenaTarget");
const arenaAvg = document.getElementById("rcArenaAvg");
const arenaPrompt = document.getElementById("rcArenaPrompt");
const arenaBody = document.getElementById("rcArenaBody");

let stageTimer = null;
let keyHandler = null;

function clearArenaHandles() {
  clearTimeout(stageTimer);
  stageTimer = null;
  if (keyHandler) {
    window.removeEventListener("keydown", keyHandler);
    keyHandler = null;
  }
}

function closeStageModal() {
  clearArenaHandles();
  modalBackdrop.classList.remove("is-open");
  modalBackdrop.setAttribute("aria-hidden", "true");
  arenaBody.innerHTML = "";
}

function launchStage(stage) {
  clearArenaHandles();
  modalStagePill.textContent = `Stage ${stage.id} of 30 • ${stage.meta.label}`;
  modalTitle.textContent = stage.name;
  arenaTarget.textContent = `Goal: ≤ ${stage.targetMs} ms`;
  modalBackdrop.classList.add("is-open");
  modalBackdrop.setAttribute("aria-hidden", "false");

  const reactionTimes = [];
  let currentRound = 0;

  function updateArenaHeader() {
    arenaRound.textContent = `Round ${Math.min(currentRound + 1, stage.rounds)} / ${stage.rounds}`;
    if (reactionTimes.length) {
      const avg = Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length);
      arenaAvg.textContent = `Avg: ${avg} ms`;
    } else {
      arenaAvg.textContent = "Avg: —";
    }
  }

  function finishStage() {
    clearArenaHandles();
    const avgMs = Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length);
    const bestRunMs = Math.min(...reactionTimes);
    const passed = avgMs <= stage.targetMs;

    let stars = 0;
    if (passed) {
      if (avgMs <= stage.targetMs * 0.78) stars = 3;
      else if (avgMs <= stage.targetMs * 0.9) stars = 2;
      else stars = 1;

      const prev = mapState.stageResults[stage.id];
      mapState.stageResults[stage.id] = {
        bestMs: prev ? Math.min(prev.bestMs, avgMs) : avgMs,
        stars: prev ? Math.max(prev.stars, stars) : stars,
      };
      if (mapState.bestOverallMs === null || bestRunMs < mapState.bestOverallMs) {
        mapState.bestOverallMs = bestRunMs;
      }
      if (stage.id >= mapState.unlockedUpTo && stage.id < 30) {
        mapState.unlockedUpTo = stage.id + 1;
      }
      saveMapState();
      syncMindGamesProgress(bestRunMs);
      renderSummaryAndMap();
    } else {
      syncMindGamesProgress(bestRunMs);
    }

    arenaRound.textContent = "Complete";
    arenaAvg.textContent = `Avg: ${avgMs} ms`;
    arenaPrompt.textContent = passed
      ? stage.id < 30
        ? `Stage ${stage.id} cleared! Stage ${stage.id + 1} is now unlocked.`
        : "Stage 30 mastered! You completed the full reaction map."
      : `Almost there! Beat an average of ${stage.targetMs} ms to unlock the next stage.`;

    const starsMarkup = [1, 2, 3]
      .map(
        (n) =>
          `<i class="fa-solid fa-star" style="color:${n <= stars ? "#F59E0B" : "#D1D9D3"}" aria-hidden="true"></i>`,
      )
      .join(" ");

    const nextStage = STAGES.find((s) => s.id === stage.id + 1);
    arenaBody.innerHTML = `
      <div class="rcSummaryCard">
        <div class="rcSummaryStars">${starsMarkup}</div>
        <p class="rcSummaryAvg">${avgMs} ms avg</p>
        <p style="margin:0;color:#5C6B63;font-size:0.86rem;">Fastest tap: ${bestRunMs} ms • Target: ≤ ${stage.targetMs} ms</p>
        <div class="rcSummaryActions">
          <button type="button" class="rcBtnSecondary" id="rcRetryBtn">Play Again</button>
          ${passed && nextStage ? `<button type="button" class="rcBtnPrimary" id="rcNextStageBtn">Next: Stage ${nextStage.id} →</button>` : ""}
        </div>
      </div>
    `;

    document.getElementById("rcRetryBtn").addEventListener("click", () => launchStage(stage));
    const nextBtn = document.getElementById("rcNextStageBtn");
    if (nextBtn && nextStage) {
      nextBtn.addEventListener("click", () => launchStage(nextStage));
    }
  }

  function recordRoundMs(ms) {
    reactionTimes.push(Math.max(50, ms));
    currentRound += 1;
    if (currentRound >= stage.rounds) {
      finishStage();
    } else {
      runNextRound();
    }
  }

  function pickRoundMechanic() {
    if (stage.type !== "gauntlet") return stage.type;
    const pool = ["signal", "grid", "gonogo", "arrows", "colors"];
    return pool[currentRound % pool.length];
  }

  function runNextRound() {
    clearArenaHandles();
    updateArenaHeader();
    const mechanic = pickRoundMechanic();

    if (mechanic === "signal") runSignalRound();
    else if (mechanic === "grid") runGridRound();
    else if (mechanic === "gonogo") runGoNoGoRound();
    else if (mechanic === "arrows") runArrowRound();
    else if (mechanic === "colors") runColorRound();
  }

  // 1. Green Signal Burst
  function runSignalRound() {
    arenaPrompt.textContent = "Wait for the pad to turn green, then tap immediately!";
    arenaBody.innerHTML = `<button type="button" class="rcSignalPad is-wait" id="rcSigPad">Wait for Green...</button>`;
    const pad = document.getElementById("rcSigPad");
    let readyAt = 0;
    let isReady = false;

    const arm = () => {
      isReady = false;
      pad.className = "rcSignalPad is-wait";
      pad.textContent = "Wait for Green...";
      const delay = 700 + Math.random() * 1400;
      stageTimer = setTimeout(() => {
        isReady = true;
        readyAt = performance.now();
        pad.className = "rcSignalPad is-go";
        pad.innerHTML = '<span>TAP NOW!</span><small style="font-size:0.78rem;opacity:0.9;">Strike fast</small>';
      }, delay);
    };

    pad.addEventListener("click", () => {
      if (!isReady) {
        clearTimeout(stageTimer);
        arenaPrompt.textContent = "Too early! Hold until it turns green.";
        arm();
      } else {
        const ms = Math.round(performance.now() - readyAt);
        arenaPrompt.textContent = `Nice! ${ms} ms`;
        recordRoundMs(ms);
      }
    });
    arm();
  }

  // 2. Spatial Target Tap
  function runGridRound() {
    arenaPrompt.textContent = "Watch the grid and tap the glowing target orb!";
    arenaBody.innerHTML = `<div class="rcTargetGrid" id="rcTargetGrid"></div>`;
    const grid = document.getElementById("rcTargetGrid");
    const cells = [];
    for (let i = 0; i < 9; i += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rcTargetCell";
      btn.setAttribute("aria-label", `Target cell ${i + 1}`);
      btn.innerHTML = '<i class="fa-solid fa-bullseye" aria-hidden="true"></i>';
      grid.appendChild(btn);
      cells.push(btn);
    }

    let activeIdx = -1;
    let shownAt = 0;

    stageTimer = setTimeout(() => {
      activeIdx = Math.floor(Math.random() * 9);
      cells[activeIdx].classList.add("is-active");
      shownAt = performance.now();
    }, 350 + Math.random() * 750);

    cells.forEach((cell, idx) => {
      cell.addEventListener("click", () => {
        if (activeIdx === -1) {
          arenaPrompt.textContent = "Wait for the orange target to light up!";
          return;
        }
        if (idx === activeIdx) {
          const ms = Math.round(performance.now() - shownAt);
          recordRoundMs(ms);
        } else {
          arenaPrompt.textContent = "Missed! Tap the glowing orange orb.";
        }
      });
    });
  }

  // 3. Go / No-Go Signal
  function runGoNoGoRound() {
    arenaPrompt.textContent = "Tap ONLY on green GO! Do NOT tap on red NO-GO decoys.";
    arenaBody.innerHTML = `<button type="button" class="rcSignalPad is-wait" id="rcGoPad">Get Ready...</button>`;
    const pad = document.getElementById("rcGoPad");
    let phase = "idle";
    let goAt = 0;

    function triggerSignal() {
      const isGo = Math.random() < 0.65;
      if (isGo) {
        phase = "go";
        goAt = performance.now();
        pad.className = "rcSignalPad is-go";
        pad.innerHTML = '<i class="fa-solid fa-circle-check"></i><span>GO — TAP!</span>';
      } else {
        phase = "nogo";
        pad.className = "rcSignalPad is-nogo";
        pad.innerHTML = '<i class="fa-solid fa-hand"></i><span>NO-GO — HOLD!</span>';
        stageTimer = setTimeout(() => {
          pad.className = "rcSignalPad is-wait";
          pad.textContent = "Good hold! Next signal...";
          phase = "idle";
          stageTimer = setTimeout(triggerSignal, 500 + Math.random() * 600);
        }, 1050);
      }
    }

    stageTimer = setTimeout(triggerSignal, 600 + Math.random() * 700);

    pad.addEventListener("click", () => {
      if (phase === "go") {
        const ms = Math.round(performance.now() - goAt);
        recordRoundMs(ms);
      } else if (phase === "nogo") {
        clearTimeout(stageTimer);
        arenaPrompt.textContent = "False start on NO-GO! Resetting this round...";
        phase = "idle";
        pad.className = "rcSignalPad is-wait";
        pad.textContent = "Hold steady...";
        stageTimer = setTimeout(triggerSignal, 800);
      }
    });
  }

  // 4. Direction Dash
  function runArrowRound() {
    const dirs = [
      { key: "ArrowUp", label: "Up", icon: "fa-arrow-up" },
      { key: "ArrowLeft", label: "Left", icon: "fa-arrow-left" },
      { key: "ArrowRight", label: "Right", icon: "fa-arrow-right" },
      { key: "ArrowDown", label: "Down", icon: "fa-arrow-down" },
    ];
    arenaPrompt.textContent = "Tap the matching arrow (or press arrow keys) as soon as it appears!";
    arenaBody.innerHTML = `
      <div class="rcDirectionDisplay" id="rcDirDisplay"><span style="font-size:1rem;color:#CBD5CF;">Get ready...</span></div>
      <div class="rcDirectionPad">
        <span class="rcDirSpacer"></span>
        <button type="button" class="rcDirBtn" data-dir="ArrowUp" aria-label="Up"><i class="fa-solid fa-arrow-up"></i></button>
        <span class="rcDirSpacer"></span>
        <button type="button" class="rcDirBtn" data-dir="ArrowLeft" aria-label="Left"><i class="fa-solid fa-arrow-left"></i></button>
        <button type="button" class="rcDirBtn" data-dir="ArrowDown" aria-label="Down"><i class="fa-solid fa-arrow-down"></i></button>
        <button type="button" class="rcDirBtn" data-dir="ArrowRight" aria-label="Right"><i class="fa-solid fa-arrow-right"></i></button>
      </div>
    `;

    const display = document.getElementById("rcDirDisplay");
    let targetDir = null;
    let shownAt = 0;

    stageTimer = setTimeout(() => {
      targetDir = dirs[Math.floor(Math.random() * dirs.length)];
      display.innerHTML = `<i class="fa-solid ${targetDir.icon}" aria-hidden="true"></i>`;
      shownAt = performance.now();
    }, 400 + Math.random() * 650);

    function submitDir(key) {
      if (!targetDir) {
        arenaPrompt.textContent = "Wait until the arrow appears!";
        return;
      }
      if (key === targetDir.key) {
        const ms = Math.round(performance.now() - shownAt);
        recordRoundMs(ms);
      } else {
        arenaPrompt.textContent = `Wrong direction! Press ${targetDir.label}.`;
      }
    }

    arenaBody.querySelectorAll(".rcDirBtn").forEach((btn) => {
      btn.addEventListener("click", () => submitDir(btn.dataset.dir));
    });

    keyHandler = (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        submitDir(e.key);
      }
    };
    window.addEventListener("keydown", keyHandler);
  }

  // 5. Color-Key Match
  function runColorRound() {
    const palette = [
      { id: "red", name: "RED", hex: "#DC2626" },
      { id: "blue", name: "BLUE", hex: "#2563EB" },
      { id: "green", name: "GREEN", hex: "#16A34A" },
      { id: "gold", name: "GOLD", hex: "#D97706" },
    ];
    const buttonsOrder = stage.id >= 11 ? [...palette].sort(() => Math.random() - 0.5) : palette;
    const isStroop = stage.id >= 15;

    arenaPrompt.textContent = isStroop
      ? "Match the INK COLOR (ignore the word text) as fast as possible!"
      : "Tap the button matching the color signal as soon as it flashes!";

    arenaBody.innerHTML = `
      <div class="rcColorBanner" id="rcColorBanner"><span style="color:#5C6B63;font-weight:700;">Wait...</span></div>
      <div class="rcColorOptions">
        ${buttonsOrder
          .map(
            (c) =>
              `<button type="button" class="rcColorBtn" data-color="${c.id}" style="background:${c.hex}">${c.name}</button>`,
          )
          .join("")}
      </div>
    `;

    const banner = document.getElementById("rcColorBanner");
    let targetColor = null;
    let shownAt = 0;

    stageTimer = setTimeout(() => {
      targetColor = palette[Math.floor(Math.random() * palette.length)];
      const wordColor = isStroop
        ? palette[Math.floor(Math.random() * palette.length)]
        : targetColor;
      banner.innerHTML = `<p class="rcColorBannerWord" style="color:${targetColor.hex}">${wordColor.name}</p>`;
      shownAt = performance.now();
    }, 350 + Math.random() * 650);

    arenaBody.querySelectorAll(".rcColorBtn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!targetColor) {
          arenaPrompt.textContent = "Wait for the color prompt!";
          return;
        }
        if (btn.dataset.color === targetColor.id) {
          const ms = Math.round(performance.now() - shownAt);
          recordRoundMs(ms);
        } else {
          arenaPrompt.textContent = `Wrong button! Tap ${targetColor.name}.`;
        }
      });
    });
  }

  runNextRound();
}

// Event Listeners
document.getElementById("rcCloseBtn").addEventListener("click", closeStageModal);
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeStageModal();
});

document.getElementById("rcPlayCurrentBtn").addEventListener("click", () => {
  const stage = STAGES.find((s) => s.id === mapState.unlockedUpTo) || STAGES[0];
  launchStage(stage);
});

document.getElementById("rcResetMapBtn").addEventListener("click", () => {
  mapState = { unlockedUpTo: 1, stageResults: {}, bestOverallMs: null };
  saveMapState();
  try {
    const raw = localStorage.getItem(MIND_GAMES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      parsed.reaction = { score: 0, bestMs: null, sessions: 0, stagesCompleted: 0 };
      localStorage.setItem(MIND_GAMES_KEY, JSON.stringify(parsed));
    }
  } catch (e) {
    // ignore storage errors
  }
  renderSummaryAndMap();
});

renderSummaryAndMap();
