import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue, onDisconnect } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// === DIN FIREBASE KONFIGURATION ===
const firebaseConfig = {
  apiKey: "AIzaSyCiBCZCCeU40Umq4w2yqX37Dr-Nu8dEN6Y",
  authDomain: "nfcmedia-play.firebaseapp.com",
  databaseURL: "https://nfcmedia-play-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "nfcmedia-play",
  storageBucket: "nfcmedia-play.firebasestorage.app",
  messagingSenderId: "932968713675",
  appId: "1:932968713675:web:ca2295affd66dc80187a4e",
  measurementId: "G-72D4QLJLLD"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// === KONSTANTER ===
const MAP_SIZE = 58;
const HALF_MAP = MAP_SIZE / 2;
const NPC_COUNT = 35;
const WALK_SPEED = 6.2;
const HACK_DURATION = 3.0;
const CHIP_COLORS = ["#2563eb", "#16a34a", "#eab308", "#dc2626", "#9333ea", "#0891b2"];

const MAPS = {
  PLAZA: {
    name: "BYTORVET",
    sky: 0x16202e,
    floor: 0x2b3544,
    wall: 0x475569,
    prop: 0x64748b,
    accent: 0x0ea5e9
  },
  BAZAR: {
    name: "SANDSTORM BAZAR",
    sky: 0x2d1f14,
    floor: 0xc29b61,
    wall: 0x9c6b3b,
    prop: 0xb45309,
    accent: 0xd97706
  },
  PARK: {
    name: "SKOVPARKEN",
    sky: 0x112218,
    floor: 0x2d5a36,
    wall: 0x4a3525,
    prop: 0x1e3f24,
    accent: 0x22c55e
  }
};

// === SPIL-TILSTAND ===
const myId = "hide_" + Math.random().toString(36).substring(2, 9);
let myName = "";
let roomCode = "";
let isHost = false;
let currentRound = 0;

let gameState = "LOBBY"; // LOBBY, PLAYING, GAMEOVER
let myRole = "hider"; // "hunter" | "hider"
let isAlive = true;
let isPaused = false;

let playersData = {};
let npcsData = {};
let terminalsData = [];
let hunterAmmo = 3;
let hunterStunUntil = 0;
let timeLeft = 150;
let activeMapKey = "PLAZA";

// === THREE.JS VARIABLER ===
let scene, camera, renderer, raycaster, mouse;
let mapGroup = new THREE.Group();
let playerMeshes = {};
let npcMeshes = {};
let terminalMeshes = [];
let obstacles = [];
let selfRingMesh = null;
let crosshairMesh = null;

const keys = {};
let myPos = { x: 0, z: 0, rotY: 0, hacking: false };
let currentHackProgress = 0;

// === LYDEFFEKTER ===
let audioCtx = null;
function playTone(freq, type, duration, vol = 0.16) {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// === DOM ELEMENTER ===
const mainHeader = document.getElementById("main-header");
const lobbyScreen = document.getElementById("lobby-screen");
const waitingScreen = document.getElementById("waiting-screen");
const gameContainer = document.getElementById("game-container");
const pauseOverlay = document.getElementById("pause-overlay");
const gameoverModal = document.getElementById("gameover-modal");
const errorMsg = document.getElementById("lobby-error");

function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let res = "";
  for (let i = 0; i < 4; i++) res += chars.charAt(Math.floor(Math.random() * chars.length));
  return res;
}

// === LOBBY OPRET / JOIN ===
document.getElementById("create-btn").addEventListener("click", async () => {
  myName = document.getElementById("player-name").value.trim() || "Tristan";
  const selectedMap = document.getElementById("setting-map").value;
  const roundTime = Number(document.getElementById("setting-time").value);
  roomCode = generateCode();
  isHost = true;

  await set(ref(db, "hide_rooms/" + roomCode), {
    host: myId,
    state: "LOBBY",
    round: 0,
    settings: {
      mapChoice: selectedMap,
      roundTime: roundTime
    },
    timeLeft: roundTime
  });

  await joinRoom(roomCode);
});

document.getElementById("join-btn").addEventListener("click", async () => {
  errorMsg.textContent = "";
  myName = document.getElementById("player-name").value.trim() || "Spiller";
  const code = document.getElementById("room-code-input").value.trim().toUpperCase();

  if (code.length !== 4) {
    errorMsg.textContent = "Indtast en gyldig 4-tegns kode.";
    return;
  }

  const snap = await get(ref(db, "hide_rooms/" + code));
  if (!snap.exists()) {
    errorMsg.textContent = "Lobbyen findes ikke. Tjek koden.";
    return;
  }
  const data = snap.val();
  if (data.state !== "LOBBY") {
    errorMsg.textContent = "Spillet er allerede i gang i denne lobby.";
    return;
  }
  const count = Object.keys(data.players || {}).length;
  if (count >= 6) {
    errorMsg.textContent = "Lobbyen er fuld (maks 6 spillere).";
    return;
  }

  roomCode = code;
  isHost = false;
  await joinRoom(roomCode);
});

async function joinRoom(code) {
  const playerRef = ref(db, `hide_rooms/${code}/players/${myId}`);
  await set(playerRef, {
    name: myName,
    role: "hider",
    alive: true,
    x: 0,
    z: 0,
    rotY: 0,
    hacking: false
  });
  onDisconnect(playerRef).remove();

  lobbyScreen.classList.add("hidden");
  waitingScreen.classList.remove("hidden");
  document.getElementById("display-room-code").textContent = code;

  listenToRoom(code);
}

document.getElementById("copy-code-btn").addEventListener("click", () => {
  navigator.clipboard.writeText(roomCode);
  document.getElementById("copy-feedback").textContent = `Koden ${roomCode} er kopieret!`;
});

// === START SPIL (HOST) ===
document.getElementById("host-start-btn").addEventListener("click", () => {
  startRoundAsHost();
});

document.querySelectorAll(".map-vote-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!isHost) return;
    startRoundAsHost(btn.dataset.map);
  });
});

async function startRoundAsHost(overrideMapChoice) {
  if (!isHost) return;
  const pIds = Object.keys(playersData);
  if (pIds.length < 2) {
    alert("Der skal være mindst 2 spillere i lobbyen for at starte!");
    return;
  }

  const snap = await get(ref(db, `hide_rooms/${roomCode}/settings`));
  const settings = snap.val() || { mapChoice: "RANDOM", roundTime: 150 };
  const chosen = overrideMapChoice || settings.mapChoice || "RANDOM";

  const mapKeys = Object.keys(MAPS);
  const resolvedMap = chosen === "RANDOM"
    ? mapKeys[Math.floor(Math.random() * mapKeys.length)]
    : chosen;

  buildMapGeometry(resolvedMap);

  const hunterIdx = Math.floor(Math.random() * pIds.length);
  const updates = {};

  pIds.forEach((id, i) => {
    const role = i === hunterIdx ? "hunter" : "hider";
    const pos = getRandomFreePosition();
    updates[`players/${id}/role`] = role;
    updates[`players/${id}/alive`] = true;
    updates[`players/${id}/x`] = pos.x;
    updates[`players/${id}/z`] = pos.z;
    updates[`players/${id}/hacking`] = false;
  });

  const npcs = {};
  for (let i = 0; i < NPC_COUNT; i++) {
    const pos = getRandomFreePosition();
    npcs["npc_" + i] = {
      x: pos.x,
      z: pos.z,
      rotY: Math.random() * Math.PI * 2,
      targetX: pos.x,
      targetZ: pos.z,
      waitTimer: Math.random() * 3.5,
      alive: true
    };
  }

  const terminals = [
    { x: -18, z: -16, hacked: false },
    { x: 18, z: -15, hacked: false },
    { x: 0, z: 19, hacked: false }
  ];

  updates["activeMap"] = resolvedMap;
  updates["npcs"] = npcs;
  updates["terminals"] = terminals;
  updates["hunterAmmo"] = 3;
  updates["timeLeft"] = settings.roundTime || 150;
  updates["round"] = currentRound + 1;
  updates["state"] = "PLAYING";
  updates["winner"] = null;

  await update(ref(db, "hide_rooms/" + roomCode), updates);
}

// === FIREBASE LISTENER ===
function listenToRoom(code) {
  onValue(ref(db, "hide_rooms/" + code), (snap) => {
    const data = snap.val();
    if (!data) return;

    isHost = data.host === myId;
    playersData = data.players || {};
    npcsData = data.npcs || {};
    terminalsData = data.terminals || [];
    hunterAmmo = data.hunterAmmo ?? 3;
    timeLeft = data.timeLeft ?? 150;
    activeMapKey = data.activeMap || "PLAZA";

    const pIds = Object.keys(playersData);
    document.getElementById("lobby-player-count").textContent = pIds.length;
    const listEl = document.getElementById("lobby-players-list");
    listEl.innerHTML = "";
    pIds.forEach((id, idx) => {
      const chip = document.createElement("div");
      chip.className = "lobby-player-chip";
      const color = CHIP_COLORS[idx % CHIP_COLORS.length];
      chip.innerHTML = `<span class="chip-dot" style="background:${color};"></span><span>${playersData[id].name}${id === data.host ? " 👑" : ""}</span>`;
      listEl.appendChild(chip);
    });

    const s = data.settings || {};
    const mapLabel = s.mapChoice === "RANDOM" ? "🎲 Random Map" : (MAPS[s.mapChoice]?.name || "Bytorvet");
    document.getElementById("waiting-rules-info").textContent = `${mapLabel} · ${s.roundTime || 150} sek.`;

    if (isHost) {
      document.getElementById("host-start-btn").classList.remove("hidden");
      document.getElementById("guest-wait-msg").classList.add("hidden");
    } else {
      document.getElementById("host-start-btn").classList.add("hidden");
      document.getElementById("guest-wait-msg").classList.remove("hidden");
    }

    if (data.state === "PLAYING" && (gameState !== "PLAYING" || data.round !== currentRound)) {
      currentRound = data.round;
      enterPlayingState();
    } else if (data.state === "GAMEOVER" && gameState !== "GAMEOVER") {
      enterGameOverState(data.winner);
    }

    if (gameState === "PLAYING") {
      syncEntitiesFromFirebase();
      updateHUD();
      if (isHost) checkWinConditions();
    }
  });
}

function enterPlayingState() {
  gameState = "PLAYING";
  isPaused = false;
  mainHeader.classList.add("hidden");
  lobbyScreen.classList.add("hidden");
  waitingScreen.classList.add("hidden");
  gameoverModal.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  gameContainer.classList.remove("hidden");

  buildMapGeometry(activeMapKey);

  const me = playersData[myId];
  myRole = me.role;
  isAlive = me.alive;
  myPos = { x: me.x, z: me.z, rotY: 0, hacking: false };
  currentHackProgress = 0;

  Object.values(playerMeshes).forEach((m) => scene.remove(m));
  Object.values(npcMeshes).forEach((m) => scene.remove(m));
  terminalMeshes.forEach((m) => scene.remove(m));
  playerMeshes = {};
  npcMeshes = {};
  terminalMeshes = [];

  if (selfRingMesh) scene.remove(selfRingMesh);
  if (crosshairMesh) scene.remove(crosshairMesh);

  document.getElementById("hud-map-name").textContent = MAPS[activeMapKey].name;
  document.getElementById("hud-code").textContent = roomCode;

  const badge = document.getElementById("hud-role-badge");
  if (myRole === "hunter") {
    badge.textContent = "🎯 HUNTER (SNIGSKYTTE)";
    badge.className = "hud-pill role-pill hunter";
    document.getElementById("hunter-controls-hud").classList.remove("hidden");
    document.getElementById("hider-controls-hud").classList.add("hidden");

    const ringGeo = new THREE.RingGeometry(0.65, 0.9, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
    crosshairMesh = new THREE.Mesh(ringGeo, ringMat);
    crosshairMesh.rotation.x = -Math.PI / 2;
    crosshairMesh.position.y = 0.15;
    scene.add(crosshairMesh);
  } else {
    badge.textContent = "🎭 HIDER (GEM DIG)";
    badge.className = "hud-pill role-pill hider";
    document.getElementById("hider-controls-hud").classList.remove("hidden");
    document.getElementById("hunter-controls-hud").classList.add("hidden");

    const ringGeo = new THREE.RingGeometry(0.65, 0.9, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
    selfRingMesh = new THREE.Mesh(ringGeo, ringMat);
    selfRingMesh.rotation.x = -Math.PI / 2;
    selfRingMesh.position.y = 0.08;
    scene.add(selfRingMesh);
  }

  terminalsData.forEach((t) => {
    const geo = new THREE.CylinderGeometry(0.75, 0.75, 2.0, 12);
    const mat = new THREE.MeshStandardMaterial({
      color: t.hacked ? 0x3b82f6 : 0x22c55e,
      emissive: 0x0f3d1e
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(t.x, 1.0, t.z);
    mesh.castShadow = true;
    scene.add(mesh);
    terminalMeshes.push(mesh);
  });

  playTone(540, "sine", 0.25);
}

function enterGameOverState(winner) {
  gameState = "GAMEOVER";
  gameoverModal.classList.remove("hidden");

  const title = document.getElementById("gameover-title");
  const reason = document.getElementById("gameover-reason");

  if (winner && winner.team === "hiders") {
    title.textContent = "🎭 HIDERNE VANDT!";
    reason.textContent = winner.reason || "Alle terminaler blev hacket!";
    playTone(660, "triangle", 0.35);
  } else {
    title.textContent = "🎯 HUNTEREN VANDT!";
    reason.textContent = (winner && winner.reason) || "Alle hiders blev elimineret!";
    playTone(420, "sawtooth", 0.35);
  }

  const rolesList = document.getElementById("gameover-roles-list");
  rolesList.innerHTML = "";
  Object.values(playersData).forEach((p) => {
    const row = document.createElement("div");
    row.className = "standing-row";
    const roleLabel = p.role === "hunter" ? "🎯 Hunter" : (p.alive ? "🎭 Hider (Overlevede)" : "💀 Hider (Skudt)");
    row.innerHTML = `<span>${p.name}</span><span>${roleLabel}</span>`;
    rolesList.appendChild(row);
  });

  if (isHost) {
    document.getElementById("next-map-host-section").classList.remove("hidden");
    document.getElementById("next-map-guest-msg").classList.add("hidden");
  } else {
    document.getElementById("next-map-host-section").classList.add("hidden");
    document.getElementById("next-map-guest-msg").classList.remove("hidden");
  }
}

// === 3D SCENE & MAPS ===
function initThree() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x16202e);

  camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 48, 33);
  camera.lookAt(0, 0, 2);

  renderer = new THREE.WebGLRenderer({
    canvas: document.getElementById("hide-canvas"),
    antialias: true
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;

  const ambient = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambient);

  const dirLight = new THREE.DirectionalLight(0xfff5e4, 0.95);
  dirLight.position.set(24, 46, 20);
  dirLight.castShadow = true;
  scene.add(dirLight);

  scene.add(mapGroup);

  raycaster = new THREE.Raycaster();
  mouse = new THREE.Vector2();

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function buildMapGeometry(mapKey) {
  const cfg = MAPS[mapKey] || MAPS.PLAZA;
  scene.background = new THREE.Color(cfg.sky);

  while (mapGroup.children.length > 0) {
    mapGroup.remove(mapGroup.children[0]);
  }
  obstacles = [];

  const floorGeo = new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE);
  const floorMat = new THREE.MeshStandardMaterial({ color: cfg.floor, roughness: 0.85 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);

  addObstacle(0, -HALF_MAP, MAP_SIZE, 1.5, 2.5, cfg.wall);
  addObstacle(0, HALF_MAP, MAP_SIZE, 1.5, 2.5, cfg.wall);
  addObstacle(-HALF_MAP, 0, 1.5, MAP_SIZE, 2.5, cfg.wall);
  addObstacle(HALF_MAP, 0, 1.5, MAP_SIZE, 2.5, cfg.wall);

  if (mapKey === "BAZAR") {
    addObstacle(0, 0, 5, 5, 1.8, cfg.accent);
    addObstacle(-12, -8, 6, 3.5, 3.2, cfg.prop);
    addObstacle(12, -8, 6, 3.5, 3.2, cfg.prop);
    addObstacle(-12, 9, 6, 3.5, 3.2, cfg.prop);
    addObstacle(12, 9, 6, 3.5, 3.2, cfg.prop);
    addObstacle(0, -19, 7, 3, 2.6, cfg.wall);
  } else if (mapKey === "PARK") {
    addObstacle(0, 0, 4.5, 4.5, 1.4, cfg.accent);
    [
      [-14, -10], [14, -10], [-14, 10], [14, 10],
      [-7, 15], [7, 15], [-8, -16], [8, -16]
    ].forEach(([x, z]) => {
      addObstacle(x, z, 3.2, 3.2, 3.8, cfg.prop);
    });
  } else {
    addObstacle(0, 0, 6, 6, 1.8, cfg.accent);
    addObstacle(-12, -6, 6, 4, 3.5, cfg.prop);
    addObstacle(12, -6, 6, 4, 3.5, cfg.prop);
    addObstacle(-12, 10, 5, 5, 3.0, cfg.prop);
    addObstacle(12, 10, 5, 5, 3.0, cfg.prop);
    addObstacle(0, -18, 8, 3, 2.5, cfg.wall);
  }
}

function addObstacle(x, z, w, d, h, color) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshStandardMaterial({ color });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mapGroup.add(mesh);
  obstacles.push({ x, z, w, d });
}

function createCharacterMesh() {
  const group = new THREE.Group();

  const bodyGeo = new THREE.CylinderGeometry(0.38, 0.42, 1.25, 10);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.75;
  body.castShadow = true;
  group.add(body);

  const headGeo = new THREE.SphereGeometry(0.32, 12, 12);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfcd34d });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 1.62;
  head.castShadow = true;
  group.add(head);

  const brimGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.06, 12);
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  const brim = new THREE.Mesh(brimGeo, hatMat);
  brim.position.y = 1.85;
  group.add(brim);

  const topGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.25, 12);
  const top = new THREE.Mesh(topGeo, hatMat);
  top.position.y = 1.98;
  group.add(top);

  group.userData = { bodyMat };
  return group;
}

function collidesWithObstacle(x, z, radius = 0.65) {
  if (Math.abs(x) > HALF_MAP - 1.3 || Math.abs(z) > HALF_MAP - 1.3) return true;
  for (const obs of obstacles) {
    if (Math.abs(x - obs.x) < obs.w / 2 + radius && Math.abs(z - obs.z) < obs.d / 2 + radius) {
      return true;
    }
  }
  return false;
}

function getRandomFreePosition() {
  for (let i = 0; i < 60; i++) {
    const x = (Math.random() - 0.5) * (MAP_SIZE - 6);
    const z = (Math.random() - 0.5) * (MAP_SIZE - 6);
    if (!collidesWithObstacle(x, z, 1.1)) return { x, z };
  }
  return { x: 0, z: 9 };
}

// === INPUT & HUNTER SKYDERI ===
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Escape" && gameState === "PLAYING") {
    isPaused = !isPaused;
    pauseOverlay.classList.toggle("hidden", !isPaused);
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

document.getElementById("resume-btn").addEventListener("click", () => {
  isPaused = false;
  pauseOverlay.classList.add("hidden");
});

window.addEventListener("mousemove", (e) => {
  if (gameState !== "PLAYING" || myRole !== "hunter" || isPaused) return;
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const target = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(plane, target) && crosshairMesh) {
    crosshairMesh.position.x = target.x;
    crosshairMesh.position.z = target.z;
  }
});

window.addEventListener("mousedown", async (e) => {
  if (e.button !== 0 || gameState !== "PLAYING" || myRole !== "hunter" || isPaused) return;
  if (Date.now() < hunterStunUntil || hunterAmmo <= 0) return;

  playTone(140, "sawtooth", 0.35, 0.28);

  const aimX = crosshairMesh.position.x;
  const aimZ = crosshairMesh.position.z;

  let hitHiderId = null;
  for (const [id, p] of Object.entries(playersData)) {
    if (p.role === "hider" && p.alive && Math.hypot(p.x - aimX, p.z - aimZ) < 1.35) {
      hitHiderId = id;
      break;
    }
  }

  if (hitHiderId) {
    await update(ref(db, `hide_rooms/${roomCode}/players/${hitHiderId}`), { alive: false });
    showBanner("🎯 DU RAMTE EN HIDER!");
    return;
  }

  let hitNpcId = null;
  for (const [id, npc] of Object.entries(npcsData)) {
    if (npc.alive && Math.hypot(npc.x - aimX, npc.z - aimZ) < 1.35) {
      hitNpcId = id;
      break;
    }
  }

  const newAmmo = Math.max(0, hunterAmmo - 1);
  await update(ref(db, `hide_rooms/${roomCode}`), { hunterAmmo: newAmmo });

  if (hitNpcId) {
    await update(ref(db, `hide_rooms/${roomCode}/npcs/${hitNpcId}`), { alive: false });
    hunterStunUntil = Date.now() + 3000;
    showBanner("⚠️ CIVIL RAMT! Du er bedøvet i 3 sek. (-1 patron)");
  } else {
    showBanner("💨 FORBIER! (-1 patron)");
  }
});

function showBanner(text) {
  const banner = document.getElementById("alert-banner");
  banner.textContent = text;
  banner.classList.remove("hidden");
  clearTimeout(banner._timer);
  banner._timer = setTimeout(() => banner.classList.add("hidden"), 2500);
}

// === SYNKRONISER 3D-FIGURER ===
function syncEntitiesFromFirebase() {
  for (const [id, p] of Object.entries(playersData)) {
    if (p.role !== "hider") continue;

    if (!p.alive) {
      if (playerMeshes[id]) {
        scene.remove(playerMeshes[id]);
        delete playerMeshes[id];
      }
      if (id === myId && isAlive) {
        isAlive = false;
        showBanner("💀 DU BLEV SKUDT AF HUNTEREN!");
        if (selfRingMesh) selfRingMesh.visible = false;
        document.getElementById("hud-hider-status").textContent = "💀 ELIMINERET";
      }
      continue;
    }

    if (!playerMeshes[id]) {
      playerMeshes[id] = createCharacterMesh();
      scene.add(playerMeshes[id]);
    }

    const mesh = playerMeshes[id];
    if (id !== myId) {
      mesh.position.x += (p.x - mesh.position.x) * 0.35;
      mesh.position.z += (p.z - mesh.position.z) * 0.35;
      mesh.rotation.y = p.rotY || 0;
    }
    mesh.userData.bodyMat.color.setHex(p.hacking ? 0xeab308 : 0x3b82f6);
  }

  for (const [id, npc] of Object.entries(npcsData)) {
    if (!npc.alive) {
      if (npcMeshes[id]) {
        scene.remove(npcMeshes[id]);
        delete npcMeshes[id];
      }
      continue;
    }

    if (!npcMeshes[id]) {
      npcMeshes[id] = createCharacterMesh();
      npcMeshes[id].position.set(npc.x, 0, npc.z);
      scene.add(npcMeshes[id]);
    }

    const mesh = npcMeshes[id];
    if (!isHost) {
      mesh.position.x += (npc.x - mesh.position.x) * 0.35;
      mesh.position.z += (npc.z - mesh.position.z) * 0.35;
      mesh.rotation.y = npc.rotY || 0;
    }
  }

  terminalsData.forEach((t, i) => {
    if (terminalMeshes[i]) {
      terminalMeshes[i].material.color.setHex(t.hacked ? 0x3b82f6 : 0x22c55e);
      terminalMeshes[i].rotation.y += 0.02;
    }
  });
}

function updateHUD() {
  const mins = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const secs = String(Math.max(0, Math.floor(timeLeft % 60))).padStart(2, "0");
  document.getElementById("hud-timer").textContent = `${mins}:${secs}`;

  const hackedCount = terminalsData.filter((t) => t.hacked).length;
  document.getElementById("hud-objectives").textContent = `TERMINALER: ${hackedCount}/3`;
  document.getElementById("hud-ammo").textContent = `${hunterAmmo} / 3`;
}

function checkWinConditions() {
  if (gameState !== "PLAYING") return;

  const hackedCount = terminalsData.filter((t) => t.hacked).length;
  if (hackedCount >= 3) {
    update(ref(db, "hide_rooms/" + roomCode), {
      state: "GAMEOVER",
      winner: { team: "hiders", reason: "Alle 3 terminaler blev hacket!" }
    });
    return;
  }

  const aliveHiders = Object.values(playersData).filter((p) => p.role === "hider" && p.alive);
  if (aliveHiders.length === 0) {
    update(ref(db, "hide_rooms/" + roomCode), {
      state: "GAMEOVER",
      winner: { team: "hunter", reason: "Hunteren eliminerede alle hiders!" }
    });
    return;
  }

  if (hunterAmmo <= 0) {
    update(ref(db, "hide_rooms/" + roomCode), {
      state: "GAMEOVER",
      winner: { team: "hiders", reason: "Hunteren løb tør for ammunition!" }
    });
    return;
  }

  if (timeLeft <= 0) {
    update(ref(db, "hide_rooms/" + roomCode), {
      state: "GAMEOVER",
      winner: { team: "hunter", reason: "Tiden løb ud før hiderne nåede deres mål!" }
    });
  }
}

// === MAIN GAME LOOP ===
let lastTime = performance.now();
let netSyncTimer = 0;
let secondTimer = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  if (gameState === "PLAYING" && !isPaused) {
    if (myRole === "hider" && isAlive) {
      let dx = 0;
      let dz = 0;
      if (keys["KeyW"] || keys["ArrowUp"]) dz -= 1;
      if (keys["KeyS"] || keys["ArrowDown"]) dz += 1;
      if (keys["KeyA"] || keys["ArrowLeft"]) dx -= 1;
      if (keys["KeyD"] || keys["ArrowRight"]) dx += 1;

      const isMoving = dx !== 0 || dz !== 0;
      if (isMoving) {
        const len = Math.hypot(dx, dz);
        dx /= len;
        dz /= len;

        const nextX = myPos.x + dx * WALK_SPEED * dt;
        const nextZ = myPos.z + dz * WALK_SPEED * dt;
        if (!collidesWithObstacle(nextX, myPos.z)) myPos.x = nextX;
        if (!collidesWithObstacle(myPos.x, nextZ)) myPos.z = nextZ;
        myPos.rotY = Math.atan2(dx, dz);
      }

      if (playerMeshes[myId]) {
        playerMeshes[myId].position.set(myPos.x, 0, myPos.z);
        playerMeshes[myId].rotation.y = myPos.rotY;
      }
      if (selfRingMesh) {
        selfRingMesh.position.set(myPos.x, 0.08, myPos.z);
      }

      let nearTermIdx = -1;
      terminalsData.forEach((t, idx) => {
        if (!t.hacked && Math.hypot(myPos.x - t.x, myPos.z - t.z) < 2.3) {
          nearTermIdx = idx;
        }
      });

      const hackBar = document.getElementById("hack-bar-wrap");
      if (nearTermIdx !== -1 && !isMoving) {
        myPos.hacking = true;
        currentHackProgress += dt;
        hackBar.classList.remove("hidden");
        document.getElementById("hack-fill").style.width =
          Math.min(100, (currentHackProgress / HACK_DURATION) * 100) + "%";

        if (currentHackProgress >= HACK_DURATION) {
          update(ref(db, `hide_rooms/${roomCode}/terminals/${nearTermIdx}`), { hacked: true });
          playTone(780, "triangle", 0.3);
          currentHackProgress = 0;
          myPos.hacking = false;
          hackBar.classList.add("hidden");
        }
      } else {
        myPos.hacking = false;
        currentHackProgress = 0;
        hackBar.classList.add("hidden");
      }
    }

    if (isHost) {
      for (const [id, npc] of Object.entries(npcsData)) {
        if (!npc.alive) continue;

        if (npc.waitTimer > 0) {
          npc.waitTimer -= dt;
          if (npc.waitTimer <= 0) {
            const dest = getRandomFreePosition();
            npc.targetX = dest.x;
            npc.targetZ = dest.z;
          }
        } else {
          const dx = npc.targetX - npc.x;
          const dz = npc.targetZ - npc.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 0.6) {
            npc.waitTimer = 1.5 + Math.random() * 4.0;
          } else {
            const stepX = (dx / dist) * WALK_SPEED * dt;
            const stepZ = (dz / dist) * WALK_SPEED * dt;
            if (!collidesWithObstacle(npc.x + stepX, npc.z + stepZ)) {
              npc.x += stepX;
              npc.z += stepZ;
              npc.rotY = Math.atan2(dx, dz);
            } else {
              npc.waitTimer = 1.0;
            }
          }
        }

        if (npcMeshes[id]) {
          npcMeshes[id].position.set(npc.x, 0, npc.z);
          npcMeshes[id].rotation.y = npc.rotY;
        }
      }

      secondTimer += dt;
      if (secondTimer >= 1.0) {
        secondTimer = 0;
        timeLeft = Math.max(0, timeLeft - 1);
        update(ref(db, `hide_rooms/${roomCode}`), { timeLeft });
      }
    }

    netSyncTimer += dt;
    if (netSyncTimer >= 0.1) {
      netSyncTimer = 0;
      if (myRole === "hider" && isAlive) {
        update(ref(db, `hide_rooms/${roomCode}/players/${myId}`), {
          x: Number(myPos.x.toFixed(2)),
          z: Number(myPos.z.toFixed(2)),
          rotY: Number(myPos.rotY.toFixed(2)),
          hacking: myPos.hacking
        });
      }
      if (isHost) {
        const npcUpdates = {};
        for (const [id, npc] of Object.entries(npcsData)) {
          if (npc.alive) {
            npcUpdates[id] = {
              x: Number(npc.x.toFixed(2)),
              z: Number(npc.z.toFixed(2)),
              rotY: Number(npc.rotY.toFixed(2)),
              alive: true
            };
          }
        }
        update(ref(db, `hide_rooms/${roomCode}/npcs`), npcUpdates);
      }
    }
  }

  renderer.render(scene, camera);
}

initThree();
requestAnimationFrame(animate);
