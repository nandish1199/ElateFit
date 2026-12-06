const MIND_GAMES_KEY = "elatefit_mind_games_v1";
const MEMORY_MAP_KEY = "elatefit_memory_map_v1";

const ZONES = [
  { id: 1, title: "Spark Recall", subtitle: "Short sequences, spatial grids, and 3-pair warmups (Stages 1–10)" },
  { id: 2, title: "Pattern Matrix", subtitle: "Wider matrices, 4-digit spans, and word lists (Stages 11–20)" },
  { id: 3, title: "Dual Span", subtitle: "Reverse digit recall and denser memory grids (Stages 21–30)" },
  { id: 4, title: "Deep Retention", subtitle: "Long sequences, 6-pair grids, and rapid recall (Stages 31–40)" },
  { id: 5, title: "Master Mind Vault", subtitle: "Peak working memory endurance challenges (Stages 41–50)" },
];

const GAME_META = {
  sequence: { label: "Pattern Flash", icon: "fa-bolt" },
  matrix: { label: "Memory Matrix", icon: "fa-table-cells-large" },
  pairs: { label: "Card Pairs", icon: "fa-clone" },
  digits: { label: "Digit Span", icon: "fa-hashtag" },
  words: { label: "Word Recall", icon: "fa-font" },
  boss: { label: "Mind Vault", icon: "fa-crown" },
};

const MEMORY_ROTATION = ["sequence", "matrix", "pairs", "digits", "words"];

// Build 50 progressive increment stages across 5 zones (10 stages per zone)
const STAGES = Array.from({ length: 50 }, (_, idx) => {
  const id = idx + 1;
  const zoneId = Math.ceil(id / 10);
  const isBoss = id % 10 === 0;
  const type = isBoss ? "boss" : MEMORY_ROTATION[idx % MEMORY_ROTATION.length];
  const targetAccuracy = Math.min(90, Math.round(60 + (idx * 30) / 49));
  const rounds = type === "pairs" ? 1 : isBoss ? 4 : id <= 15 ? 2 : 3;

  return {
    id,
    zoneId,
    isBoss,
    type,
    name: isBoss ? `Zone ${zoneId} Vault` : `${GAME_META[type].label} Lv.${Math.ceil(id / 5)}`,
    targetAccuracy,
    rounds,
    meta: GAME_META[type],
  };
});

function loadMapState() {
  try {
    const raw = localStorage.getItem(MEMORY_MAP_KEY);
    if (!raw) {
      return { unlockedUpTo: 1, stageResults: {}, bestAccuracy: null };
    }
    const parsed = JSON.parse(raw);
    return {
      unlockedUpTo: Math.max(1, Math.min(50, Number(parsed.unlockedUpTo) || 1)),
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
    localStorage.setItem(MEMORY_MAP_KEY, JSON.stringify(mapState));
  } catch (e) {
    // ignore storage errors
  }
}

function syncMindGamesProgress(accuracy) {
  try {
    const completedCount = Object.keys(mapState.stageResults).length;
    const raw = localStorage.getItem(MIND_GAMES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const prevMem = parsed.memory || {
      score: 0,
      bestLevel: 0,
      bestAccuracy: null,
      sessions: 0,
      stagesCompleted: 0,
    };

    let bestAcc = prevMem.bestAccuracy ?? null;
    if (accuracy !== null && (bestAcc === null || accuracy > bestAcc)) {
      bestAcc = accuracy;
    }
    if (mapState.bestAccuracy !== null && (bestAcc === null || mapState.bestAccuracy > bestAcc)) {
      bestAcc = mapState.bestAccuracy;
    }

    parsed.memory = {
      score: Math.min(100, Math.round((completedCount / 50) * 100)),
      bestLevel: Math.max(prevMem.bestLevel || 0, completedCount),
      bestAccuracy: bestAcc,
      sessions: (prevMem.sessions || 0) + 1,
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

  document.getElementById("mcStatCleared").textContent = `${completedCount} / 50`;
  document.getElementById("mcStatStars").textContent = `${totalStars} / 150`;
  document.getElementById("mcStatBest").textContent =
    mapState.bestAccuracy !== null ? `${mapState.bestAccuracy}%` : "—";
  document.getElementById("mcStatCurrent").textContent = `Stage ${mapState.unlockedUpTo}`;
  document.getElementById("mcPlayCurrentLabel").textContent =
    completedCount >= 50 ? "Replay Stage 50" : `Play Stage ${mapState.unlockedUpTo}`;

  const zonesContainer = document.getElementById("mcZonesList");
  zonesContainer.innerHTML = ZONES.map((zone) => {
    const zoneStages = STAGES.filter((s) => s.zoneId === zone.id);
    const zoneCleared = zoneStages.filter((s) => mapState.stageResults[s.id]).length;

    const nodesHtml = zoneStages
      .map((stage) => {
        const result = mapState.stageResults[stage.id];
        const isCompleted = Boolean(result);
        const isUnlocked = stage.id <= mapState.unlockedUpTo;
        const isCurrent = stage.id === mapState.unlockedUpTo && !isCompleted;
        const classes = ["mcStageNode"];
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
            <div class="mcNodeTop">
              <span class="mcStageNum">${stage.id}</span>
              <span class="mcGameTag"><i class="fa-solid ${stage.meta.icon}" aria-hidden="true"></i> ${stage.meta.label}</span>
            </div>
            <div>
              <h4 class="mcStageTitle">${stage.name}</h4>
              <p class="mcStageTarget">Goal: ≥ ${stage.targetAccuracy}% (${stage.rounds} ${stage.rounds === 1 ? "board" : "rounds"})</p>
            </div>
            <div class="mcNodeBottom">
              <span class="mcStars" aria-label="${starsCount} of 3 stars">${starsHtml}</span>
              <span class="mcStageBest">${rightFooter}</span>
            </div>
          </button>
        `;
      })
      .join("");

    return `
      <section class="mcZoneCard" data-zone="${zone.id}">
        <div class="mcZoneHeader">
          <div>
            <span class="mcZoneBadge">Zone ${zone.id} • Stages ${(zone.id - 1) * 10 + 1}–${zone.id * 10}</span>
            <h3 class="mcZoneTitle">${zone.title}</h3>
          </div>
          <span class="mcZoneMeta">${zone.subtitle} • ${zoneCleared}/10 cleared</span>
        </div>
        <div class="mcStagePath">
          ${nodesHtml}
        </div>
      </section>
    `;
  }).join("");

  zonesContainer.querySelectorAll(".mcStageNode[data-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.stage);
      const stage = STAGES.find((s) => s.id === id);
      if (stage && stage.id <= mapState.unlockedUpTo) {
        launchStage(stage);
      }
    });
  });
}

// Modal & 6 Memory Games
const modalBackdrop = document.getElementById("mcModalBackdrop");
const modalStagePill = document.getElementById("mcModalStagePill");
const modalTitle = document.getElementById("mcModalTitle");
const arenaRound = document.getElementById("mcArenaRound");
const arenaGoal = document.getElementById("mcArenaGoal");
const arenaAcc = document.getElementById("mcArenaAcc");
const arenaPrompt = document.getElementById("mcArenaPrompt");
const arenaBody = document.getElementById("mcArenaBody");

let activeTimers = [];
let keyHandler = null;

function clearArenaHandles() {
  activeTimers.forEach((t) => clearTimeout(t));
  activeTimers = [];
  if (keyHandler) {
    window.removeEventListener("keydown", keyHandler);
    keyHandler = null;
  }
}

function addTimer(fn, ms) {
  const id = setTimeout(fn, ms);
  activeTimers.push(id);
  return id;
}

function closeStageModal() {
  clearArenaHandles();
  modalBackdrop.classList.remove("is-open");
  modalBackdrop.setAttribute("aria-hidden", "true");
  arenaBody.innerHTML = "";
}

function launchStage(stage) {
  clearArenaHandles();
  modalStagePill.textContent = `Stage ${stage.id} of 50 • ${stage.meta.label}`;
  modalTitle.textContent = stage.name;
  arenaGoal.textContent = `Goal: ≥ ${stage.targetAccuracy}%`;
  modalBackdrop.classList.add("is-open");
  modalBackdrop.setAttribute("aria-hidden", "false");

  let roundIdx = 0;
  let totalAttempts = 0;
  let correctHits = 0;

  function updateScorePill() {
    const pct = totalAttempts > 0 ? Math.round((correctHits / totalAttempts) * 100) : 100;
    arenaAcc.textContent = `Accuracy: ${pct}%`;
  }

  function finishStage() {
    clearArenaHandles();
    const accuracy = totalAttempts > 0 ? Math.round((correctHits / totalAttempts) * 100) : 0;
    const passed = accuracy >= stage.targetAccuracy;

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
      if (stage.id >= mapState.unlockedUpTo && stage.id < 50) {
        mapState.unlockedUpTo = stage.id + 1;
      }
      saveMapState();
      syncMindGamesProgress(accuracy);
      renderSummaryAndMap();
    } else {
      syncMindGamesProgress(accuracy);
    }

    arenaRound.textContent = "Complete";
    arenaAcc.textContent = `Accuracy: ${accuracy}%`;
    arenaPrompt.textContent = passed
      ? stage.id < 50
        ? `Stage ${stage.id} cleared! Stage ${stage.id + 1} is now unlocked.`
        : "Stage 50 mastered! You conquered the entire Memory Map."
      : `Scored ${accuracy}% (Need ≥ ${stage.targetAccuracy}% to unlock Stage ${stage.id + 1}).`;

    const starsMarkup = [1, 2, 3]
      .map(
        (n) =>
          `<i class="fa-solid fa-star" style="color:${n <= stars ? "#F59E0B" : "#D1D9D3"}" aria-hidden="true"></i>`,
      )
      .join(" ");

    const nextStage = STAGES.find((s) => s.id === stage.id + 1);
    arenaBody.innerHTML = `
      <div class="mcSummaryCard">
        <div class="mcSummaryStars">${starsMarkup}</div>
        <p class="mcSummaryScore">${accuracy}% accuracy</p>
        <p style="margin:0;color:#5C6B63;font-size:0.86rem;">Target: ≥ ${stage.targetAccuracy}%</p>
        <div class="mcSummaryActions">
          <button type="button" class="mcBtnSecondary" id="mcRetryBtn">Play Again</button>
          ${passed && nextStage ? `<button type="button" class="mcBtnPrimary" id="mcNextBtn">Next: Stage ${nextStage.id} →</button>` : ""}
        </div>
      </div>
    `;

    document.getElementById("mcRetryBtn").addEventListener("click", () => launchStage(stage));
    const nextBtn = document.getElementById("mcNextBtn");
    if (nextBtn && nextStage) {
      nextBtn.addEventListener("click", () => launchStage(nextStage));
    }
  }

  function nextRound() {
    roundIdx += 1;
    if (roundIdx >= stage.rounds) {
      finishStage();
    } else {
      runRound();
    }
  }

  function pickMechanic() {
    if (stage.type !== "boss") return stage.type;
    const pool = ["sequence", "matrix", "digits", "words"];
    return pool[roundIdx % pool.length];
  }

  function runRound() {
    clearArenaHandles();
    arenaRound.textContent = `Round ${roundIdx + 1} / ${stage.rounds}`;
    updateScorePill();

    const mech = pickMechanic();
    if (mech === "sequence") runSequenceRound();
    else if (mech === "matrix") runMatrixRound();
    else if (mech === "pairs") runPairsBoard();
    else if (mech === "digits") runDigitsRound();
    else if (mech === "words") runWordsRound();
  }

  // 1. Pattern Flash Sequence
  function runSequenceRound() {
    const cols = stage.id <= 25 ? 3 : 4;
    const cellCount = cols * cols;
    const seqLen = Math.min(7, 3 + Math.floor((stage.id - 1) / 10));
    const sequence = Array.from({ length: seqLen }, () => Math.floor(Math.random() * cellCount));

    arenaBody.innerHTML = `<div class="mcGrid" id="mcSeqGrid" style="grid-template-columns:repeat(${cols}, 1fr)"></div>`;
    const grid = document.getElementById("mcSeqGrid");
    const cells = [];
    for (let i = 0; i < cellCount; i += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mcCell";
      btn.setAttribute("aria-label", `Sequence cell ${i + 1}`);
      grid.appendChild(btn);
      cells.push(btn);
    }

    let stepIdx = 0;
    let accepting = false;
    arenaPrompt.textContent = `Watch the ${seqLen}-step pattern carefully...`;

    sequence.forEach((tileIdx, step) => {
      addTimer(() => {
        cells[tileIdx].classList.add("is-lit");
        addTimer(() => cells[tileIdx].classList.remove("is-lit"), 340);
        if (step === sequence.length - 1) {
          addTimer(() => {
            accepting = true;
            arenaPrompt.textContent = `Your turn! Repeat all ${seqLen} tiles in order.`;
          }, 420);
        }
      }, 450 + step * 520);
    });

    cells.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        if (!accepting) return;
        totalAttempts += 1;
        if (idx === sequence[stepIdx]) {
          correctHits += 1;
          btn.classList.add("is-lit");
          addTimer(() => btn.classList.remove("is-lit"), 180);
          stepIdx += 1;
          updateScorePill();
          if (stepIdx >= sequence.length) {
            accepting = false;
            arenaPrompt.textContent = "Sequence matched!";
            addTimer(nextRound, 420);
          }
        } else {
          btn.classList.add("is-wrong");
          addTimer(() => btn.classList.remove("is-wrong"), 220);
          updateScorePill();
        }
      });
    });
  }

  // 2. Simultaneous Memory Matrix
  function runMatrixRound() {
    const cols = stage.id <= 18 ? 3 : 4;
    const rows = stage.id <= 18 ? 3 : stage.id <= 35 ? 3 : 4;
    const cellCount = cols * rows;
    const targetCount = Math.min(7, 3 + Math.floor((stage.id - 1) / 9));

    const indices = Array.from({ length: cellCount }, (_, i) => i).sort(() => Math.random() - 0.5);
    const targets = new Set(indices.slice(0, targetCount));
    const found = new Set();

    arenaBody.innerHTML = `<div class="mcGrid" id="mcMatrixGrid" style="grid-template-columns:repeat(${cols}, 1fr)"></div>`;
    const grid = document.getElementById("mcMatrixGrid");
    const cells = [];
    for (let i = 0; i < cellCount; i += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mcCell";
      btn.setAttribute("aria-label", `Matrix cell ${i + 1}`);
      if (targets.has(i)) btn.classList.add("is-lit");
      grid.appendChild(btn);
      cells.push(btn);
    }

    let accepting = false;
    arenaPrompt.textContent = `Memorize all ${targetCount} highlighted positions...`;

    addTimer(() => {
      cells.forEach((c) => c.classList.remove("is-lit"));
      accepting = true;
      arenaPrompt.textContent = `Tap all ${targetCount} tiles you memorized!`;
    }, 1400);

    cells.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        if (!accepting || found.has(idx)) return;
        totalAttempts += 1;
        if (targets.has(idx)) {
          correctHits += 1;
          found.add(idx);
          btn.classList.add("is-found");
          updateScorePill();
          if (found.size === targets.size) {
            accepting = false;
            arenaPrompt.textContent = "All tiles found!";
            addTimer(nextRound, 400);
          }
        } else {
          btn.classList.add("is-wrong");
          addTimer(() => btn.classList.remove("is-wrong"), 220);
          updateScorePill();
        }
      });
    });
  }

  // 3. Card Flip Pairs
  function runPairsBoard() {
    const icons = [
      "fa-spa",
      "fa-sun",
      "fa-moon",
      "fa-leaf",
      "fa-fire",
      "fa-droplet",
      "fa-bolt",
      "fa-apple-whole",
    ];
    const pairCount = stage.id <= 12 ? 3 : stage.id <= 24 ? 4 : stage.id <= 38 ? 6 : 8;
    const cols = pairCount === 3 ? 3 : 4;
    const deck = [...icons.slice(0, pairCount), ...icons.slice(0, pairCount)].sort(() => Math.random() - 0.5);

    arenaBody.innerHTML = `<div class="mcPairsGrid" id="mcPairsGrid" style="grid-template-columns:repeat(${cols}, 1fr)"></div>`;
    const grid = document.getElementById("mcPairsGrid");
    const cards = deck.map((icon, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mcPairCard is-open";
      btn.innerHTML = `<i class="fa-solid ${icon}" aria-hidden="true"></i>`;
      btn.setAttribute("aria-label", `Memory card ${idx + 1}`);
      grid.appendChild(btn);
      return btn;
    });

    let locked = true;
    let firstIdx = null;
    let matchedCount = 0;

    arenaPrompt.textContent = "Take a quick glance at the cards...";
    addTimer(() => {
      cards.forEach((btn) => {
        btn.classList.remove("is-open");
        btn.innerHTML = '<i class="fa-solid fa-question" aria-hidden="true"></i>';
      });
      locked = false;
      arenaPrompt.textContent = `Match all ${pairCount} pairs!`;
    }, 1500);

    cards.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        if (locked || btn.classList.contains("is-matched") || idx === firstIdx) return;

        btn.classList.add("is-open");
        btn.innerHTML = `<i class="fa-solid ${deck[idx]}" aria-hidden="true"></i>`;

        if (firstIdx === null) {
          firstIdx = idx;
          return;
        }

        const prevIdx = firstIdx;
        firstIdx = null;
        totalAttempts += 1;

        if (deck[prevIdx] === deck[idx]) {
          correctHits += 1;
          matchedCount += 1;
          cards[prevIdx].classList.add("is-matched");
          btn.classList.add("is-matched");
          updateScorePill();
          if (matchedCount === pairCount) {
            locked = true;
            arenaPrompt.textContent = "All pairs matched!";
            addTimer(nextRound, 450);
          }
        } else {
          locked = true;
          updateScorePill();
          addTimer(() => {
            [prevIdx, idx].forEach((i) => {
              cards[i].classList.remove("is-open");
              cards[i].innerHTML = '<i class="fa-solid fa-question" aria-hidden="true"></i>';
            });
            locked = false;
          }, 600);
        }
      });
    });
  }

  // 4. Digit Span (Forward & Reverse)
  function runDigitsRound() {
    const span = Math.min(7, 3 + Math.floor((stage.id - 1) / 9));
    const isReverse = stage.id >= 21 && roundIdx % 2 === 1;
    const rawDigits = Array.from({ length: span }, () => Math.floor(Math.random() * 10)).join("");
    const expected = isReverse ? rawDigits.split("").reverse().join("") : rawDigits;
    let typed = "";

    arenaPrompt.textContent = "Memorize the digit sequence...";
    arenaBody.innerHTML = `
      <div class="mcSpanBox">
        <span class="mcRulePill">${isReverse ? "Reverse Span: Enter BACKWARDS" : "Forward Span: Enter in Order"}</span>
        <p class="mcDigitsBig" id="mcDigitsDisplay">${rawDigits}</p>
      </div>
      <div class="mcKeypad" id="mcKeypad" style="display:none;">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button type="button" class="mcKeyBtn" data-key="${d}">${d}</button>`).join("")}
        <button type="button" class="mcKeyBtn" data-key="clear">CLR</button>
        <button type="button" class="mcKeyBtn" data-key="0">0</button>
        <button type="button" class="mcKeyBtn" data-key="back">⌫</button>
        <button type="button" class="mcKeyBtn is-submit" id="mcSubmitSpan">Verify Digits</button>
      </div>
    `;

    const display = document.getElementById("mcDigitsDisplay");
    const keypad = document.getElementById("mcKeypad");

    function refreshTyped() {
      const blanks = Math.max(0, span - typed.length);
      display.textContent = `${typed}${"_".repeat(blanks)}`;
    }

    function submitDigits() {
      if (typed.length === 0) return;
      for (let i = 0; i < span; i += 1) {
        totalAttempts += 1;
        if (typed[i] === expected[i]) correctHits += 1;
      }
      updateScorePill();
      nextRound();
    }

    addTimer(() => {
      keypad.style.display = "grid";
      refreshTyped();
      arenaPrompt.textContent = isReverse
        ? "Now type the digits in REVERSE order!"
        : "Now type the digits in exact order!";
    }, 1800);

    keypad.querySelectorAll("[data-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.key;
        if (k === "clear") typed = "";
        else if (k === "back") typed = typed.slice(0, -1);
        else if (typed.length < span) typed += k;
        refreshTyped();
      });
    });

    document.getElementById("mcSubmitSpan").addEventListener("click", submitDigits);

    keyHandler = (e) => {
      if (keypad.style.display === "none") return;
      if (/^[0-9]$/.test(e.key) && typed.length < span) {
        typed += e.key;
        refreshTyped();
      } else if (e.key === "Backspace") {
        typed = typed.slice(0, -1);
        refreshTyped();
      } else if (e.key === "Enter") {
        submitDigits();
      }
    };
    window.addEventListener("keydown", keyHandler);
  }

  // 5. Word Recall
  function runWordsRound() {
    const bank = [
      "Lotus", "Cedar", "River", "Amber", "Zenith", "Breeze", "Pebble", "Meadow",
      "Cloud", "Willow", "Quartz", "Lagoon", "Solstice", "Horizon", "Bamboo", "Forest",
    ];
    const shuffled = [...bank].sort(() => Math.random() - 0.5);
    const listLen = Math.min(5, 3 + Math.floor((stage.id - 1) / 16));
    const targets = shuffled.slice(0, listLen);
    const distractors = shuffled.slice(listLen, listLen * 2);
    const pool = [...targets, ...distractors].sort(() => Math.random() - 0.5);
    const selected = new Set();

    arenaPrompt.textContent = `Memorize these ${listLen} words...`;
    arenaBody.innerHTML = `
      <div class="mcSpanBox">
        <div class="mcWordBank" id="mcTargetWords">
          ${targets.map((w) => `<span class="mcWordChip is-selected">${w}</span>`).join("")}
        </div>
      </div>
      <div id="mcWordChoicesWrap" style="display:none;text-align:center;">
        <div class="mcWordBank" id="mcWordChoices">
          ${pool.map((w) => `<button type="button" class="mcWordChip" data-word="${w}">${w}</button>`).join("")}
        </div>
        <button type="button" class="mcBtnPrimary" id="mcSubmitWords">Verify Words</button>
      </div>
    `;

    addTimer(() => {
      document.getElementById("mcTargetWords").parentElement.style.display = "none";
      document.getElementById("mcWordChoicesWrap").style.display = "block";
      arenaPrompt.textContent = `Select the exact ${listLen} words you saw!`;
    }, 2200);

    document.querySelectorAll("#mcWordChoices .mcWordChip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const w = chip.dataset.word;
        if (selected.has(w)) {
          selected.delete(w);
          chip.classList.remove("is-selected");
        } else if (selected.size < listLen) {
          selected.add(w);
          chip.classList.add("is-selected");
        }
      });
    });

    document.getElementById("mcSubmitWords").addEventListener("click", () => {
      targets.forEach((w) => {
        totalAttempts += 1;
        if (selected.has(w)) correctHits += 1;
      });
      updateScorePill();
      nextRound();
    });
  }

  runRound();
}

document.getElementById("mcCloseBtn").addEventListener("click", closeStageModal);
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeStageModal();
});

document.getElementById("mcPlayCurrentBtn").addEventListener("click", () => {
  const stage = STAGES.find((s) => s.id === mapState.unlockedUpTo) || STAGES[0];
  launchStage(stage);
});

document.getElementById("mcResetMapBtn").addEventListener("click", () => {
  mapState = { unlockedUpTo: 1, stageResults: {}, bestAccuracy: null };
  saveMapState();
  try {
    const raw = localStorage.getItem(MIND_GAMES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      parsed.memory = { score: 0, bestLevel: 0, bestAccuracy: null, sessions: 0, stagesCompleted: 0 };
      localStorage.setItem(MIND_GAMES_KEY, JSON.stringify(parsed));
    }
  } catch (e) {
    // ignore storage errors
  }
  renderSummaryAndMap();
});

renderSummaryAndMap();
