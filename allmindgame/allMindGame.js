const AMG_STORAGE_KEY = "elatefit_all_mind_game_v1";

const LANES = [-2.6, 0, 2.6];
const BIOMES = [
  { sky: 0x0f172a, fog: 0x162436, ground: 0x1e293b, strip: "#10b981" },
  { sky: 0x132a2e, fog: 0x16383d, ground: 0x1c3136, strip: "#38bdf8" },
  { sky: 0x1f1635, fog: 0x2a1f47, ground: 0x261c3d, strip: "#a78bfa" },
  { sky: 0x192818, fog: 0x21351f, ground: 0x1e2b1d, strip: "#a3e635" },
];

// DOM elements
const canvas = document.getElementById("amgCanvas");
const stageWrap = document.getElementById("amgStageWrap");
const overlay = document.getElementById("amgOverlay");
const startBtn = document.getElementById("amgStartBtn");
const pauseBtn = document.getElementById("amgPauseBtn");
const resetBtn = document.getElementById("amgResetRunBtn");
const hudDist = document.getElementById("hudDist");
const hudReact = document.getElementById("hudReact");
const hudFocus = document.getElementById("hudFocus");
const hudMem = document.getElementById("hudMem");
const taskBanner = document.getElementById("amgTaskBanner");
const taskTag = document.getElementById("amgTaskTag");
const taskText = document.getElementById("amgTaskText");
const toastEl = document.getElementById("amgToast");
const statTasks = document.getElementById("statTasks");
const statStreak = document.getElementById("statStreak");
const statAvgReact = document.getElementById("statAvgReact");
const statCognitiveScore = document.getElementById("statCognitiveScore");

const btnLeft = document.getElementById("btnLeft");
const btnJump = document.getElementById("btnJump");
const btnRight = document.getElementById("btnRight");

// Game State (Unlimited time!)
const state = {
  started: false,
  paused: false,
  distance: 0,
  speed: 14,
  targetLane: 1, // 0=left, 1=center, 2=right
  jumpY: 0,
  jumpVel: 0,
  isGrounded: true,
  flipAngle: 0,
  stride: 0,
  tasksCleared: 0,
  streak: 0,
  bestStreak: 0,
  score: 0,
  reactionTimes: [],
  focusAttempts: 0,
  focusHits: 0,
  memoryAttempts: 0,
  memoryHits: 0,
  nextTaskCooldown: 2.2,
  taskCycleIdx: 0,
  activeTask: null,
  memoryEncodeTimer: 0,
  pendingMemoryTarget: null,
};

let toastTimer = null;
function showToast(msg, isMiss = false) {
  clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.className = `amgToast ${isMiss ? "is-miss" : ""} is-visible`;
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("is-visible");
  }, 1700);
}

function setBanner(modeClass, tag, text) {
  taskBanner.className = `amgTaskBanner ${modeClass}`;
  taskTag.textContent = tag;
  taskText.textContent = text;
}

function updateStatsUi() {
  hudDist.textContent = `${Math.floor(state.distance)} m`;
  statTasks.textContent = String(state.tasksCleared);
  statStreak.textContent = String(state.bestStreak);
  statCognitiveScore.textContent = `${state.score} pts`;

  if (state.reactionTimes.length > 0) {
    const avg = Math.round(
      state.reactionTimes.reduce((a, b) => a + b, 0) / state.reactionTimes.length,
    );
    hudReact.textContent = `${avg} ms`;
    statAvgReact.textContent = `${avg} ms`;
  } else {
    hudReact.textContent = "—";
    statAvgReact.textContent = "—";
  }

  if (state.focusAttempts > 0) {
    const fPct = Math.round((state.focusHits / state.focusAttempts) * 100);
    hudFocus.textContent = `${fPct}%`;
  } else {
    hudFocus.textContent = "—";
  }

  if (state.memoryAttempts > 0) {
    const mPct = Math.round((state.memoryHits / state.memoryAttempts) * 100);
    hudMem.textContent = `${mPct}%`;
  } else {
    hudMem.textContent = "—";
  }
}

// ==========================================
// Three.js Scene & Procedural Assets
// ==========================================
let renderer = null;
let scene = null;
let camera = null;
let roadMaterial = null;
let roadTex = null;
let boyRig = null;
let coins = [];
let scenery = [];
let particles = [];
let taskGroup = null;

function createRoadTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  // Asphalt base
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle green edges
  ctx.fillStyle = "#14532d";
  ctx.fillRect(0, 0, 32, 512);
  ctx.fillRect(480, 0, 32, 512);

  // Outer lane borders
  ctx.fillStyle = "#4ade80";
  ctx.fillRect(34, 0, 8, 512);
  ctx.fillRect(470, 0, 8, 512);

  // Dashed lane dividers (3 lanes)
  ctx.fillStyle = "rgba(248, 250, 252, 0.7)";
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(178, y, 8, 34);
    ctx.fillRect(326, y, 8, 34);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  return tex;
}

function makeSignTexture(title, colorHex, subtext = "") {
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 180;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, 320, 180);

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 304, 164);

  ctx.fillStyle = colorHex;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = subtext ? "900 54px Segoe UI, sans-serif" : "900 50px Segoe UI, sans-serif";
  ctx.fillText(title, 160, subtext ? 76 : 90);

  if (subtext) {
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 26px Segoe UI, sans-serif";
    ctx.fillText(subtext, 160, 134);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createBoyRunner() {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf6c39c, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.7 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd8f29a, roughness: 0.4 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
  });

  // Ground shadow
  const shadowGeo = new THREE.CircleGeometry(0.62, 24);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.38,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.03;
  root.add(shadow);

  // Body pivot (bobs & flips during jump)
  const body = new THREE.Group();
  body.position.y = 0.95;
  root.add(body);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.38), shirtMat);
  torso.position.y = 0.32;
  torso.castShadow = true;
  body.add(torso);

  // Front stripe + tiny backpack
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.16, 0.4), stripeMat);
  stripe.position.y = 0.36;
  body.add(stripe);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.22), shortsMat);
  pack.position.set(0, 0.34, 0.28);
  body.add(pack);

  // Head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.94, 0);
  body.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 18), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hair.rotation.x = -0.18;
  hair.position.y = 0.03;
  headGroup.add(hair);

  const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.282, 0.282, 0.08, 20), bandMat);
  headband.position.y = 0.08;
  headGroup.add(headband);

  // Arms (pivoted at shoulders)
  const makeArm = (xOffset) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.62, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.18), shirtMat);
    upper.position.y = -0.22;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), skinMat);
    hand.position.y = -0.48;
    pivot.add(upper, hand);
    body.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-0.43);
  const rightArm = makeArm(0.43);

  // Legs (pivoted at hips)
  const makeLeg = (xOffset) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, -0.05, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.22), shortsMat);
    thigh.position.y = -0.22;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.18), skinMat);
    shin.position.y = -0.6;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.34), shoeMat);
    shoe.position.set(0, -0.84, -0.06);
    pivot.add(thigh, shin, shoe);
    body.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-0.18);
  const rightLeg = makeLeg(0.18);

  return { root, body, shadow, leftArm, rightArm, leftLeg, rightLeg, headGroup };
}

function createSceneryPair(zPos) {
  const pair = new THREE.Group();
  pair.position.z = zPos;

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: Math.random() < 0.5 ? 0x16a34a : 0x0d9488,
    roughness: 0.7,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
  });

  [-7.2, 7.2].forEach((sideX) => {
    const tree = new THREE.Group();
    tree.position.set(sideX + (Math.random() - 0.5) * 1.4, 0, 0);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 8), trunkMat);
    trunk.position.y = 0.7;
    const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.2, 7), leafMat);
    cone1.position.y = 2.1;
    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.8, 7), leafMat);
    cone2.position.y = 3.2;
    tree.add(trunk, cone1, cone2);
    pair.add(tree);

    if (Math.random() < 0.45) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), crystalMat);
      crystal.position.set(sideX * 0.68, 0.9, 2.5);
      pair.add(crystal);
    }
  });

  scene.add(pair);
  return pair;
}

function spawnParticleBurst(x, y, z, hexColor) {
  const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  const mat = new THREE.MeshBasicMaterial({ color: hexColor });
  for (let i = 0; i < 14; i += 1) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 8,
      Math.random() * 6 + 2,
      (Math.random() - 0.5) * 6,
    );
    scene.add(m);
    particles.push({ mesh: m, vel, life: 0.65 });
  }
}

function spawnCoinRow(zStart) {
  const laneIdx = Math.floor(Math.random() * 3);
  const coinGeo = new THREE.TorusGeometry(0.32, 0.1, 10, 20);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.45,
    metalness: 0.4,
    roughness: 0.25,
  });
  for (let i = 0; i < 3; i += 1) {
    const mesh = new THREE.Mesh(coinGeo, coinMat);
    mesh.position.set(LANES[laneIdx], 0.9, zStart - i * 4.5);
    scene.add(mesh);
    coins.push({ mesh, laneIdx, taken: false });
  }
}

function initThree() {
  if (typeof THREE === "undefined") {
    setBanner("is-focus", "WEBGL UNAVAILABLE", "Three.js did not load — check connection.");
    return false;
  }

  const w = stageWrap.clientWidth || 800;
  const h = stageWrap.clientHeight || 500;

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(BIOMES[0].sky);
  scene.fog = new THREE.Fog(BIOMES[0].fog, 28, 125);

  camera = new THREE.PerspectiveCamera(58, w / h, 0.1, 180);
  camera.position.set(0, 4.3, 8.2);
  camera.lookAt(0, 1.4, -18);

  // Lights
  const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x14532d, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfffbeb, 1.15);
  sun.position.set(12, 24, 14);
  scene.add(sun);

  // 3-Lane Road + Side Meadows
  roadTex = createRoadTexture();
  roadMaterial = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 170), roadMaterial);
  road.rotation.x = -Math.PI / 2;
  road.position.z = -70;
  scene.add(road);

  const grassMat = new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.95 });
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(110, 180), grassMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.set(0, -0.05, -70);
  scene.add(terrain);

  // Boy runner
  boyRig = createBoyRunner();
  boyRig.root.position.set(0, 0, 0);
  scene.add(boyRig.root);

  // Scenery pool
  for (let i = 0; i < 16; i += 1) {
    scenery.push(createSceneryPair(8 - i * 9));
  }

  taskGroup = new THREE.Group();
  scene.add(taskGroup);

  const onResize = () => {
    if (!renderer || !camera) return;
    const nw = stageWrap.clientWidth || 800;
    const nh = stageWrap.clientHeight || 500;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
  };
  window.addEventListener("resize", onResize);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(onResize).observe(stageWrap);
  }
  return true;
}

// ==========================================
// 3 Rotating Cognitive Task Spawners
// ==========================================
function clearActiveTaskMeshes() {
  if (!taskGroup) return;
  while (taskGroup.children.length > 0) {
    const child = taskGroup.children[0];
    child.traverse((node) => {
      if (node.geometry) node.geometry.dispose();
      if (node.material) {
        if (node.material.map) node.material.map.dispose();
        node.material.dispose();
      }
    });
    taskGroup.remove(child);
  }
}

function buildPortalArch(laneX, label, colorHex, subtext = "") {
  const portal = new THREE.Group();
  portal.position.set(laneX, 0, 0);

  const pillarMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.35,
  });
  const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.22), pillarMat);
  pLeft.position.set(-1.02, 1.6, 0);
  const pRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.22), pillarMat);
  pRight.position.set(1.02, 1.6, 0);

  const signMat = new THREE.MeshBasicMaterial({
    map: makeSignTexture(label, colorHex, subtext),
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.3), signMat);
  sign.position.set(0, 2.75, 0.08);

  portal.add(pLeft, pRight, sign);
  return portal;
}

function spawnNextTask() {
  clearActiveTaskMeshes();
  const modeCycle = ["reaction", "concentration", "memory"];
  const mode = modeCycle[state.taskCycleIdx % modeCycle.length];
  state.taskCycleIdx += 1;

  if (mode === "reaction") {
    // Signal Hurdle Vault
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.5,
    });
    const hurdle = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.72, 0.45), barMat);
    hurdle.position.set(0, 0.45, 0);

    const signMat = new THREE.MeshBasicMaterial({
      map: makeSignTexture("WAIT...", "#ef4444", "Get Ready to Jump"),
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.8), signMat);
    sign.position.set(0, 2.7, 0);

    taskGroup.add(hurdle, sign);
    taskGroup.position.set(0, 0, -64);

    state.activeTask = {
      mode: "reaction",
      flashedGreen: false,
      flashAt: 0,
      resolved: false,
      hurdleMat: barMat,
      signMesh: sign,
    };
    setBanner("is-reaction-wait", "REACTION TASK", "Wait for the hurdle to flash GREEN, then Jump / Tap!");
  } else if (mode === "concentration") {
    // Stroop Ink / Word Concentration Gate
    const colors = [
      { name: "RED", hex: "#ef4444" },
      { name: "GREEN", hex: "#22c55e" },
      { name: "BLUE", hex: "#3b82f6" },
    ];
    const inks = [...colors].sort(() => Math.random() - 0.5);
    const words = [...colors].sort(() => Math.random() - 0.5);
    const askInkRule = Math.random() < 0.65;
    const targetObj = colors[Math.floor(Math.random() * colors.length)];

    let targetLane = 0;
    for (let i = 0; i < 3; i += 1) {
      const portal = buildPortalArch(LANES[i], words[i].name, inks[i].hex, "FOCUS GATE");
      taskGroup.add(portal);
      if (askInkRule && inks[i].name === targetObj.name) targetLane = i;
      if (!askInkRule && words[i].name === targetObj.name) targetLane = i;
    }

    taskGroup.position.set(0, 0, -76);
    state.activeTask = {
      mode: "concentration",
      targetLane,
      resolved: false,
    };
    const instr = askInkRule
      ? `Steer into the ${targetObj.name} INK gate (ignore the word)!`
      : `Steer into the written word "${targetObj.name}" gate!`;
    setBanner("is-focus", "CONCENTRATION FILTER", instr);
  } else {
    // Memory Encode -> Sequential Numbers on the Road
    const span = state.streak >= 3 ? 4 : 3;
    const seq = [];
    while (seq.length < span) {
      const n = Math.floor(Math.random() * 28) + 2;
      if (!seq.includes(n)) seq.push(n);
    }

    state.activeTask = {
      mode: "memory_encode",
      seq,
      stepIndex: 0,
      allCorrect: true,
      encodeLeft: 3.1,
      resolved: false,
    };
    setBanner("is-memory", `MEMORIZE ${span} NUMBERS`, seq.join("  →  "));
  }
}

function makeRoadNumberTexture(numStr) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#1e1b4b";
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "#a78bfa";
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.fillStyle = "#f5f3ff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 108px Segoe UI, sans-serif";
  ctx.fillText(numStr, 128, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildRoadNumberMarker(laneX, numVal) {
  const group = new THREE.Group();
  group.position.set(laneX, 0, 0);

  const texMat = new THREE.MeshBasicMaterial({
    map: makeRoadNumberTexture(String(numVal)),
  });

  // Glowing tile painted directly inside the road lane
  const roadTile = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.8), texMat);
  roadTile.rotation.x = -Math.PI / 2;
  roadTile.position.set(0, 0.06, 0);

  // Upright angled marker standing on the road tile for instant readability from afar
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 1.5), texMat);
  plaque.position.set(0, 0.95, 0);
  plaque.rotation.x = -0.2;

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xa78bfa,
    emissive: 0x7c3aed,
    emissiveIntensity: 0.45,
  });
  const baseGlow = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.08, 0.2), rimMat);
  baseGlow.position.set(0, 0.05, 1.4);

  group.add(roadTile, plaque, baseGlow);
  return group;
}

function ordinalLabel(n) {
  if (n === 1) return "1st";
  if (n === 2) return "2nd";
  if (n === 3) return "3rd";
  return `${n}th`;
}

function spawnMemoryNumberOnRoad(seq, stepIndex, allCorrect) {
  clearActiveTaskMeshes();
  const targetNum = seq[stepIndex];

  // Pick two different decoy numbers not in seq
  const decoys = [];
  while (decoys.length < 2) {
    const candidate = Math.floor(Math.random() * 29) + 1;
    if (!seq.includes(candidate) && !decoys.includes(candidate)) {
      decoys.push(candidate);
    }
  }

  const laneNumbers = [
    { val: targetNum, isCorrect: true },
    { val: decoys[0], isCorrect: false },
    { val: decoys[1], isCorrect: false },
  ].sort(() => Math.random() - 0.5);

  let targetLane = 0;
  laneNumbers.forEach((item, i) => {
    const marker = buildRoadNumberMarker(LANES[i], item.val);
    taskGroup.add(marker);
    if (item.isCorrect) targetLane = i;
  });

  taskGroup.position.set(0, 0, -56);
  state.activeTask = {
    mode: "memory_road",
    seq,
    stepIndex,
    allCorrect,
    targetNum,
    targetLane,
    resolved: false,
  };
  setBanner(
    "is-memory",
    `MEMORY ROAD • NUMBER ${stepIndex + 1} OF ${seq.length}`,
    `Steer into the ${ordinalLabel(stepIndex + 1)} number you memorized!`,
  );
}

// ==========================================
// Input Handlers (Keyboard, Buttons, Touch Swipe)
// ==========================================
function moveLane(delta) {
  if (!state.started || state.paused) return;
  state.targetLane = Math.max(0, Math.min(2, state.targetLane + delta));
}

function triggerJumpOrReact() {
  if (!state.started || state.paused) return;

  // Check if reaction hurdle is green
  if (
    state.activeTask &&
    state.activeTask.mode === "reaction" &&
    state.activeTask.flashedGreen &&
    !state.activeTask.resolved
  ) {
    const ms = Math.max(80, Math.round(performance.now() - state.activeTask.flashAt));
    state.activeTask.resolved = true;
    state.reactionTimes.push(ms);
    state.tasksCleared += 1;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.score += 35;
    showToast(`Reaction Vault! ${ms} ms (+35 pts)`);
    spawnParticleBurst(boyRig.root.position.x, 1.5, 0, 0x22c55e);
    updateStatsUi();
  }

  if (state.isGrounded) {
    state.jumpVel = 11.4;
    state.isGrounded = false;
  }
}

window.addEventListener("keydown", (e) => {
  if (!state.started || state.paused) return;
  if (["ArrowLeft", "a", "A"].includes(e.key)) {
    e.preventDefault();
    moveLane(-1);
  } else if (["ArrowRight", "d", "D"].includes(e.key)) {
    e.preventDefault();
    moveLane(1);
  } else if ([" ", "ArrowUp", "w", "W"].includes(e.key)) {
    e.preventDefault();
    triggerJumpOrReact();
  }
});

btnLeft.addEventListener("click", () => moveLane(-1));
btnRight.addEventListener("click", () => moveLane(1));
btnJump.addEventListener("click", triggerJumpOrReact);

let touchStartX = 0;
let touchStartY = 0;
stageWrap.addEventListener(
  "touchstart",
  (e) => {
    if (e.target.closest("button")) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  },
  { passive: true },
);

stageWrap.addEventListener(
  "touchend",
  (e) => {
    if (e.target.closest("button")) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) {
      moveLane(dx < 0 ? -1 : 1);
    } else if (dy < -24 || (Math.abs(dx) < 16 && Math.abs(dy) < 16)) {
      triggerJumpOrReact();
    }
  },
  { passive: true },
);

// Start / Pause / Reset controls
startBtn.addEventListener("click", () => {
  state.started = true;
  state.paused = false;
  overlay.hidden = true;
  pauseBtn.innerHTML = '<i class="fa-solid fa-pause" aria-hidden="true"></i> Pause';
  setBanner("", "UNLIMITED RUN ACTIVE", "Sprint forward! Tasks in Reaction, Focus & Memory incoming...");
});

pauseBtn.addEventListener("click", () => {
  if (!state.started) return;
  state.paused = !state.paused;
  pauseBtn.innerHTML = state.paused
    ? '<i class="fa-solid fa-play" aria-hidden="true"></i> Resume'
    : '<i class="fa-solid fa-pause" aria-hidden="true"></i> Pause';
});

resetBtn.addEventListener("click", () => {
  clearActiveTaskMeshes();
  coins.forEach((c) => scene && scene.remove(c.mesh));
  coins = [];
  state.distance = 0;
  state.speed = 14;
  state.targetLane = 1;
  state.jumpY = 0;
  state.jumpVel = 0;
  state.isGrounded = true;
  state.tasksCleared = 0;
  state.streak = 0;
  state.score = 0;
  state.reactionTimes = [];
  state.focusAttempts = 0;
  state.focusHits = 0;
  state.memoryAttempts = 0;
  state.memoryHits = 0;
  state.nextTaskCooldown = 1.6;
  state.activeTask = null;
  if (boyRig) boyRig.root.position.set(0, 0, 0);
  updateStatsUi();
  setBanner("", "UNLIMITED COGNITIVE RUN", "Fresh run started! Collect coins and clear tasks.");
});

// ==========================================
// Main Animation Loop
// ==========================================
let lastTs = performance.now();

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;

  if (!renderer || !scene || !camera) return;

  if (state.started && !state.paused) {
    // 1. Speed & distance
    state.speed = Math.min(23, 14 + state.distance * 0.004);
    state.distance += state.speed * dt;
    hudDist.textContent = `${Math.floor(state.distance)} m`;

    // Biome progression every 250m
    const biome = BIOMES[Math.floor(state.distance / 250) % BIOMES.length];
    scene.background.lerp(new THREE.Color(biome.sky), dt * 0.8);
    scene.fog.color.lerp(new THREE.Color(biome.fog), dt * 0.8);

    // 2. Scroll road stripes
    if (roadTex) {
      roadTex.offset.y -= state.speed * dt * 0.082;
    }

    // 3. Move Boy Runner smoothly across lanes + jump physics
    const targetX = LANES[state.targetLane];
    const diffX = targetX - boyRig.root.position.x;
    boyRig.root.position.x += diffX * Math.min(1, dt * 13);
    boyRig.body.rotation.z = -diffX * 0.14;

    if (!state.isGrounded) {
      state.jumpVel -= 32 * dt;
      state.jumpY += state.jumpVel * dt;
      state.flipAngle -= dt * 7.5;
      if (state.jumpY <= 0) {
        state.jumpY = 0;
        state.jumpVel = 0;
        state.isGrounded = true;
        state.flipAngle = 0;
      }
    }

    // Articulated limb kinematics
    state.stride += state.speed * dt * 1.15;
    const swing = state.isGrounded ? Math.sin(state.stride) : 0.45;
    const bob = state.isGrounded ? Math.abs(Math.cos(state.stride)) * 0.09 : 0;

    boyRig.body.position.y = 0.95 + state.jumpY + bob;
    boyRig.body.rotation.x = state.isGrounded ? 0.08 : state.flipAngle;
    boyRig.leftLeg.rotation.x = swing * 0.85;
    boyRig.rightLeg.rotation.x = -swing * 0.85;
    boyRig.leftArm.rotation.x = -swing * 0.95;
    boyRig.rightArm.rotation.x = swing * 0.95;
    boyRig.shadow.scale.setScalar(Math.max(0.45, 1 - state.jumpY * 0.18));

    camera.position.x += (boyRig.root.position.x * 0.36 - camera.position.x) * Math.min(1, dt * 6);

    // 4. Scenery recycle
    scenery.forEach((pair) => {
      pair.position.z += state.speed * dt;
      if (pair.position.z > 12) {
        pair.position.z -= 144;
      }
    });

    // 5. Coins
    for (let i = coins.length - 1; i >= 0; i -= 1) {
      const c = coins[i];
      c.mesh.position.z += state.speed * dt;
      c.mesh.rotation.y += dt * 4;
      if (!c.taken && Math.abs(c.mesh.position.z) < 1.15 && Math.abs(c.mesh.position.x - boyRig.root.position.x) < 1.1) {
        c.taken = true;
        state.score += 5;
        statCognitiveScore.textContent = `${state.score} pts`;
        spawnParticleBurst(c.mesh.position.x, 1.0, 0, 0xfacc15);
        scene.remove(c.mesh);
        coins.splice(i, 1);
      } else if (c.mesh.position.z > 10) {
        scene.remove(c.mesh);
        coins.splice(i, 1);
      }
    }

    // 6. Cognitive Task Lifecycle
    if (!state.activeTask) {
      state.nextTaskCooldown -= dt;
      if (state.nextTaskCooldown <= 0) {
        spawnNextTask();
        if (Math.random() < 0.7) spawnCoinRow(-38);
      }
    } else if (state.activeTask.mode === "memory_encode") {
      state.activeTask.encodeLeft -= dt;
      if (state.activeTask.encodeLeft <= 0) {
        spawnMemoryNumberOnRoad(state.activeTask.seq, 0, true);
      }
    } else {
      taskGroup.position.z += state.speed * dt;

      // Reaction hurdle flashes GREEN at z >= -23
      if (state.activeTask.mode === "reaction" && !state.activeTask.flashedGreen && taskGroup.position.z >= -24) {
        state.activeTask.flashedGreen = true;
        state.activeTask.flashAt = performance.now();
        state.activeTask.hurdleMat.color.setHex(0x22c55e);
        state.activeTask.hurdleMat.emissive.setHex(0x16a34a);
        if (state.activeTask.signMesh.material.map) {
          state.activeTask.signMesh.material.map.dispose();
        }
        state.activeTask.signMesh.material.map = makeSignTexture("JUMP NOW!", "#22c55e", "Tap Space / Jump");
        state.activeTask.signMesh.material.needsUpdate = true;
        setBanner("is-reaction-go", "REACTION FLASH!", "GREEN SIGNAL — JUMP / TAP NOW!");
      }

      // Evaluate at player crossing z >= -0.6
      if (!state.activeTask.resolved && taskGroup.position.z >= -0.6) {
        const task = state.activeTask;
        task.resolved = true;

        if (task.mode === "reaction") {
          // If player was already mid-jump cleanly, count it!
          if (!state.isGrounded || state.jumpY > 0.35) {
            const ms = Math.max(100, Math.round(performance.now() - task.flashAt));
            state.reactionTimes.push(ms);
            state.tasksCleared += 1;
            state.streak += 1;
            state.bestStreak = Math.max(state.bestStreak, state.streak);
            state.score += 35;
            showToast(`Clean Vault! ${ms} ms`);
            spawnParticleBurst(boyRig.root.position.x, 1.5, 0, 0x22c55e);
          } else {
            state.streak = 0;
            showToast("Jump faster on GREEN — keep running!", true);
          }
        } else if (task.mode === "concentration") {
          state.focusAttempts += 1;
          if (state.targetLane === task.targetLane) {
            state.focusHits += 1;
            state.tasksCleared += 1;
            state.streak += 1;
            state.bestStreak = Math.max(state.bestStreak, state.streak);
            state.score += 40;
            showToast("Focus Gate Cleared! (+40 pts)");
            spawnParticleBurst(boyRig.root.position.x, 1.6, 0, 0x14b8a6);
          } else {
            state.streak = 0;
            showToast("Missed focus gate — watch the rule!", true);
          }
        } else if (task.mode === "memory_road") {
          state.memoryAttempts += 1;
          if (state.targetLane === task.targetLane) {
            state.memoryHits += 1;
            state.score += 25;
            spawnParticleBurst(boyRig.root.position.x, 1.4, 0, 0xa78bfa);
            showToast(`Matched #${task.stepIndex + 1} (${task.targetNum})! (+25 pts)`);
          } else {
            task.allCorrect = false;
            state.streak = 0;
            showToast(`Missed #${task.stepIndex + 1} — needed ${task.targetNum}`, true);
          }

          if (task.stepIndex + 1 >= task.seq.length && task.allCorrect) {
            state.tasksCleared += 1;
            state.streak += 1;
            state.bestStreak = Math.max(state.bestStreak, state.streak);
            state.score += 30;
            showToast(`Sequence Complete! (+30 bonus)`);
          }
        }
        updateStatsUi();
      }

      if (taskGroup.position.z > 6) {
        const prevTask = state.activeTask;
        if (prevTask && prevTask.mode === "memory_road" && prevTask.stepIndex + 1 < prevTask.seq.length) {
          spawnMemoryNumberOnRoad(prevTask.seq, prevTask.stepIndex + 1, prevTask.allCorrect);
        } else {
          clearActiveTaskMeshes();
          state.activeTask = null;
          state.nextTaskCooldown = 2.0;
          setBanner("", "KEEP RUNNING", "Next cognitive challenge approaching...");
        }
      }
    }

    // 7. Particles
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      p.vel.y -= 16 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.scale.setScalar(Math.max(0.01, p.life * 1.5));
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
      }
    }
  } else if (boyRig) {
    // Gentle idle breathing animation before pressing Start
    const idlePulse = Math.sin(now * 0.003) * 0.04;
    boyRig.body.position.y = 0.95 + idlePulse;
  }

  renderer.render(scene, camera);
}

initThree();
updateStatsUi();
requestAnimationFrame(tick);
