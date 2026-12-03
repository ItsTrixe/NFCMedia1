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
const MAP_SIZE = 64;
const HALF_MAP = MAP_SIZE / 2;
const NPC_COUNT = 35;
const WALK_SPEED = 5.6;
const HACK_DURATION = 4.0;
const CHIP_COLORS = ["#2563eb", "#16a34a", "#eab308", "#dc2626", "#9333ea", "#0891b2"];

const MAPS = {
  PLAZA: {
    name: "BYTORVET",
    sky: 0x87b5e3,
    fog: 0x87b5e3
  },
  BAZAR: {
    name: "SANDSTORM BAZAR",
    sky: 0xe6b87d,
    fog: 0xe6b87d
  },
  PARK: {
    name: "SKOVPARKEN",
    sky: 0x7cb892,
    fog: 0x7cb892
  }
};

// === SPIL-TILSTAND ===
const myId = "hide_" + Math.random().toString(36).substring(2, 9);
let myName = "";
let roomCode = "";
let isHost = false;
let currentRound = 0;

let gameState = "LOBBY";
let myRole = "hider";
let isAlive = true;
let isPaused = false;
let smokeUsed = false;
let isZoomed = false;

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
let smokeGroup = new THREE.Group();
let playerMeshes = {};
let npcMeshes = {};
let terminalGroups = [];
let obstacles = [];
let selfRingMesh = null;
let crosshairGroup = null;
let activeSmokes = [];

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

  // Opret 35 NPC'er
  const npcs = {};
  for (let i = 0; i < NPC_COUNT; i++) {
    const pos = getRandomFreePosition();
    const dest = getRandomFreePosition();
    npcs["npc_" + i] = {
      x: pos.x,
      z: pos.z,
      rotY: Math.random() * Math.PI * 2,
      targetX: dest.x,
      targetZ: dest.z,
      waitTimer: Math.random() * 2.0,
      alive: true
    };
  }

  // 3 Terminaler på åbne pladser
  const terminals = [
    { x: -19, z: -18, hacked: false },
    { x: 19, z: -17, hacked: false },
    { x: 0, z: 21, hacked: false }
  ];

  updates["activeMap"] = resolvedMap;
  updates["npcs"] = npcs;
  updates["terminals"] = terminals;
  updates["hunterAmmo"] = 3;
  updates["smokeEvent"] = null;
  updates["timeLeft"] = settings.roundTime || 150;
  updates["round"] = currentRound + 1;
  updates["state"] = "PLAYING";
  updates["winner"] = null;

  await update(ref(db, "hide_rooms/" + roomCode), updates);
}

// === FIREBASE LISTENER ===
let lastSmokeId = null;

function listenToRoom(code) {
  onValue(ref(db, "hide_rooms/" + code), (snap) => {
    const data = snap.val();
    if (!data) return;

    isHost = data.host === myId;
    playersData = data.players || {};
    terminalsData = data.terminals || [];
    hunterAmmo = data.hunterAmmo ?? 3;
    timeLeft = data.timeLeft ?? 150;
    activeMapKey = data.activeMap || "PLAZA";

    // Bevar hostens lokale AI-mål (targetX/targetZ/waitTimer), men opdater alive-status
    const incomingNpcs = data.npcs || {};
    if (isHost && gameState === "PLAYING" && Object.keys(npcsData).length > 0) {
      for (const [id, inc] of Object.entries(incomingNpcs)) {
        if (npcsData[id]) {
          npcsData[id].alive = inc.alive;
        } else {
          npcsData[id] = inc;
        }
      }
    } else {
      npcsData = incomingNpcs;
    }

    // Røgbombe-event fra en Hider
    if (data.smokeEvent && data.smokeEvent.id !== lastSmokeId) {
      lastSmokeId = data.smokeEvent.id;
      spawnSmokeCloud(data.smokeEvent.x, data.smokeEvent.z);
    }

    // Venterum UI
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
  smokeUsed = false;
  isZoomed = false;
  camera.position.set(0, 48, 33);
  camera.lookAt(0, 0, 2);

  mainHeader.classList.add("hidden");
  lobbyScreen.classList.add("hidden");
  waitingScreen.classList.add("hidden");
  gameoverModal.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  gameContainer.classList.remove("hidden");

  buildMapGeometry(activeMapKey);

  // Ryd gamle figurer & terminaler
  Object.values(playerMeshes).forEach((m) => scene.remove(m));
  Object.values(npcMeshes).forEach((m) => scene.remove(m));
  terminalGroups.forEach((g) => scene.remove(g));
  while (smokeGroup.children.length > 0) smokeGroup.remove(smokeGroup.children[0]);
  activeSmokes = [];
  playerMeshes = {};
  npcMeshes = {};
  terminalGroups = [];

  if (selfRingMesh) scene.remove(selfRingMesh);
  if (crosshairGroup) scene.remove(crosshairGroup);

  const me = playersData[myId];
  myRole = me.role;
  isAlive = me.alive;
  myPos = { x: me.x, z: me.z, rotY: 0, hacking: false };
  currentHackProgress = 0;

  document.getElementById("hud-map-name").textContent = MAPS[activeMapKey].name;
  document.getElementById("hud-code").textContent = roomCode;

  // Vis tydelig rolle-mission ved start
  const introCard = document.getElementById("role-intro-card");
  const introTitle = document.getElementById("intro-role-title");
  const introDesc = document.getElementById("intro-role-desc");
  introCard.classList.remove("hidden");
  introCard.style.animation = "none";
  void introCard.offsetWidth;
  introCard.style.animation = "fadeIntro 4.5s forwards";

  const badge = document.getElementById("hud-role-badge");
  if (myRole === "hunter") {
    badge.textContent = "🎯 HUNTER (SNIGSKYTTE)";
    badge.className = "hud-pill role-pill hunter";
    document.getElementById("hunter-controls-hud").classList.remove("hidden");
    document.getElementById("hider-controls-hud").classList.add("hidden");

    introTitle.textContent = "🎯 DU ER HUNTER!";
    introTitle.style.color = "#f87171";
    introDesc.textContent = "Kig på mængden af borgere. Spot dem der opfører sig menneskeligt eller hacker terminaler — og skyd dem med venstreklik! Du har kun 3 patroner.";

    // 3D Sigtekorn med laserstråle ned fra himlen
    crosshairGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.7, 0.95, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.15;
    crosshairGroup.add(ring);

    const beamGeo = new THREE.CylinderGeometry(0.05, 0.05, 35, 8);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.35 });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 17.5;
    crosshairGroup.add(beam);

    scene.add(crosshairGroup);
  } else {
    badge.textContent = "🎭 HIDER (GEM DIG)";
    badge.className = "hud-pill role-pill hider";
    document.getElementById("hider-controls-hud").classList.remove("hidden");
    document.getElementById("hunter-controls-hud").classList.add("hidden");
    document.getElementById("hud-hider-status").textContent = "🟢 SKJULT I MÆNGDEN";
    const smokeBadge = document.getElementById("hud-smoke-status");
    smokeBadge.textContent = "💨 RØGBOMBE: KLAR (SPACE)";
    smokeBadge.classList.remove("used");

    introTitle.textContent = "🎭 DU ER HIDER!";
    introTitle.style.color = "#4ade80";
    introDesc.textContent = "Du ligner de 35 borgere på en prik (kun du ser den grønne ring under dig). Gå naturligt med WASD hen til de 3 lysende dataterminaler og hack dem alle for at vinde!";

    const ringGeo = new THREE.RingGeometry(0.68, 0.95, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
    selfRingMesh = new THREE.Mesh(ringGeo, ringMat);
    selfRingMesh.rotation.x = -Math.PI / 2;
    selfRingMesh.position.y = 0.08;
    scene.add(selfRingMesh);
  }

  // Opret detaljerede 3D Dataterminaler med lysende hologram-ring
  terminalsData.forEach((t) => {
    const termGroup = new THREE.Group();
    termGroup.position.set(t.x, 0, t.z);

    // Sokkel
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.4, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    base.position.y = 0.2;
    base.castShadow = true;
    termGroup.add(base);

    // Server-søjle
    const coreMat = new THREE.MeshStandardMaterial({
      color: t.hacked ? 0x3b82f6 : 0x22c55e,
      emissive: t.hacked ? 0x1d4ed8 : 0x15803d,
      emissiveIntensity: 0.7
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.2, 12), coreMat);
    core.position.y = 1.4;
    core.castShadow = true;
    termGroup.add(core);

    // Antenne + svævende diamant-ikon over terminalen
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshBasicMaterial({ color: t.hacked ? 0x60a5fa : 0x4ade80 })
    );
    beacon.position.y = 3.4;
    termGroup.add(beacon);

    // Zone-ring på jorden så Hiders tydeligt kan se hvor de skal stå
    const zoneRing = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.35, 32),
      new THREE.MeshBasicMaterial({ color: t.hacked ? 0x3b82f6 : 0x22c55e, side: THREE.DoubleSide })
    );
    zoneRing.rotation.x = -Math.PI / 2;
    zoneRing.position.y = 0.06;
    termGroup.add(zoneRing);

    termGroup.userData = { core, beacon, zoneRing };
    scene.add(termGroup);
    terminalGroups.push(termGroup);
  });

  // Opret meshes for alle NPC'er med det samme!
  syncEntitiesFromFirebase();
  playTone(540, "sine", 0.25);
}

function enterGameOverState(winner) {
  gameState = "GAMEOVER";
  isZoomed = false;
  gameoverModal.classList.remove("hidden");

  const title = document.getElementById("gameover-title");
  const reason = document.getElementById("gameover-reason");

  if (winner && winner.team === "hiders") {
    title.textContent = "🎭 HIDERNE VANDT!";
    reason.textContent = winner.reason || "Alle 3 terminaler blev hacket!";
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

// === 3D SCENE & DETALJEREDE BY- OG PARK-MILJØER ===
function initThree() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87b5e3);
  scene.fog = new THREE.Fog(0x87b5e3, 65, 135);

  camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 48, 33);
  camera.lookAt(0, 0, 2);

  renderer = new THREE.WebGLRenderer({
    canvas: document.getElementById("hide-canvas"),
    antialias: true
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Varmt dagslys + himmellys
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3b4252, 0.75);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff4d6, 1.05);
  dirLight.position.set(28, 52, 24);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 130;
  const d = 40;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);

  scene.add(mapGroup);
  scene.add(smokeGroup);

  raycaster = new THREE.Raycaster();
  mouse = new THREE.Vector2();

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// Generér brostens- eller græs-tekstur via Canvas
function createGroundTexture(type) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (type === "PLAZA") {
    ctx.fillStyle = "#646d7a";
    ctx.fillRect(0, 0, 512, 512);
    const step = 32;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const shade = 95 + Math.floor(Math.random() * 25);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 12})`;
        const offset = (y / step) % 2 === 0 ? 0 : step / 2;
        ctx.fillRect((x + offset) % 512 + 2, y + 2, step - 4, step - 4);
      }
    }
  } else if (type === "BAZAR") {
    ctx.fillStyle = "#d4a86a";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? "rgba(180,125,60,0.22)" : "rgba(245,215,165,0.22)";
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 6, 6);
    }
  } else {
    ctx.fillStyle = "#3f7a47";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? "#35693c" : "#4c8c55";
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 5, 8);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

function buildMapGeometry(mapKey) {
  const cfg = MAPS[mapKey] || MAPS.PLAZA;
  scene.background = new THREE.Color(cfg.sky);
  scene.fog.color = new THREE.Color(cfg.fog);

  while (mapGroup.children.length > 0) {
    mapGroup.remove(mapGroup.children[0]);
  }
  obstacles = [];

  // Gulv med tekstur
  const floorGeo = new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE);
  const floorMat = new THREE.MeshStandardMaterial({
    map: createGroundTexture(mapKey),
    roughness: 0.9
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);

  // Ydermure
  const wallColor = mapKey === "BAZAR" ? 0xb8864b : (mapKey === "PARK" ? 0x5c4028 : 0x475569);
  addBoxObstacle(0, -HALF_MAP, MAP_SIZE + 2, 2, 3.2, wallColor);
  addBoxObstacle(0, HALF_MAP, MAP_SIZE + 2, 2, 3.2, wallColor);
  addBoxObstacle(-HALF_MAP, 0, 2, MAP_SIZE + 2, 3.2, wallColor);
  addBoxObstacle(HALF_MAP, 0, 2, MAP_SIZE + 2, 3.2, wallColor);

  if (mapKey === "PLAZA") {
    // 1. Stort springvand midt på Bytorvet
    buildFountain(0, 0);

    // 2. Farverige byhuse med tag og oplyste vinduer
    buildTownHouse(-14, -8, 7, 5, 5.2, 0xd97757, 0x7c2d12);
    buildTownHouse(14, -8, 7, 5, 5.6, 0xeab308, 0x713f12);
    buildTownHouse(-14, 11, 6.5, 5.5, 5.0, 0x60a5fa, 0x1e3a8a);
    buildTownHouse(14, 11, 6.5, 5.5, 5.4, 0xf472b6, 0x831843);
    buildTownHouse(0, -21, 10, 4.5, 6.2, 0xcbd5e1, 0x334155); // Rådhus i baggrunden

    // 3. Løvtræer, bænke og gadelamper rundt på torvet
    [[-7, -7], [7, -7], [-7, 8], [7, 8], [-22, 0], [22, 0]].forEach(([tx, tz]) => buildLeafTree(tx, tz));
    [[-4.8, 0], [4.8, 0], [0, 4.8], [0, -4.8]].forEach(([bx, bz]) => buildBench(bx, bz, bx === 0 ? 0 : Math.PI / 2));
    [[-9, -15], [9, -15], [-9, 16], [9, 16]].forEach(([lx, lz]) => buildStreetLamp(lx, lz));

  } else if (mapKey === "BAZAR") {
    // Oase-springvand i midten
    buildFountain(0, 0, 0xd97706);

    // Markedsboder med stribede telttage
    buildMarketStall(-13, -8, 0xdc2626);
    buildMarketStall(13, -8, 0x2563eb);
    buildMarketStall(-13, 10, 0x16a34a);
    buildMarketStall(13, 10, 0x9333ea);
    buildTownHouse(0, -21, 11, 4.5, 5.5, 0xd6a667, 0x92400e);

    // Palmer rundt på pladsen
    [[-7, -6], [7, -6], [-7, 7], [7, 7], [-22, 2], [22, -2]].forEach(([px, pz]) => buildPalmTree(px, pz));

  } else {
    // SKOVPARKEN
    buildFountain(0, 0, 0x57534e);
    buildTownHouse(-15, -10, 6.5, 5, 4.5, 0x78350f, 0x451a03);
    buildTownHouse(15, 11, 6.5, 5, 4.5, 0x78350f, 0x451a03);

    [
      [-9, -7], [9, -7], [-9, 8], [9, 8],
      [-21, -14], [21, -14], [-21, 14], [21, 14],
      [-6, 15], [6, 15], [-8, -18], [8, -18]
    ].forEach(([fx, fz]) => buildPineTree(fx, fz));
  }
}

function addBoxObstacle(x, z, w, d, h, color) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
  );
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mapGroup.add(mesh);
  obstacles.push({ x, z, w, d });
}

function buildFountain(x, z, stoneColor = 0x94a3b8) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // Yderkant
  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.6, 0.9, 16),
    new THREE.MeshStandardMaterial({ color: stoneColor, roughness: 0.7 })
  );
  basin.position.y = 0.45;
  basin.castShadow = true;
  basin.receiveShadow = true;
  group.add(basin);

  // Blåt vand
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(3.0, 3.0, 0.95, 16),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.1 })
  );
  water.position.y = 0.48;
  group.add(water);

  // Midtersøjle + vandsprøjt
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.7, 2.2, 12),
    new THREE.MeshStandardMaterial({ color: stoneColor })
  );
  pillar.position.y = 1.1;
  pillar.castShadow = true;
  group.add(pillar);

  const splash = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd })
  );
  splash.position.y = 2.3;
  group.add(splash);

  mapGroup.add(group);
  obstacles.push({ x, z, w: 6.6, d: 6.6 });
}

function buildTownHouse(x, z, w, d, h, wallColor, roofColor) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // Husets krop
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.85 })
  );
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Skråt tag
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(w, d) * 0.76, 2.2, 4),
    new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.9 })
  );
  roof.position.y = h + 1.1;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  group.add(roof);

  // Oplyste vinduer på forsiden og bagsiden
  const winMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  [-w * 0.26, w * 0.26].forEach((wx) => {
    [h * 0.35, h * 0.7].forEach((wy) => {
      const winFront = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.12), winMat);
      winFront.position.set(wx, wy, d / 2 + 0.03);
      group.add(winFront);

      const winBack = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.12), winMat);
      winBack.position.set(wx, wy, -d / 2 - 0.03);
      group.add(winBack);
    });
  });

  // Dør
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.8, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x3f2305 })
  );
  door.position.set(0, 0.9, d / 2 + 0.04);
  group.add(door);

  mapGroup.add(group);
  obstacles.push({ x, z, w, d });
}

function buildMarketStall(x, z, stripeColor) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // Disk / bord
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.1, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x78350f })
  );
  counter.position.y = 0.55;
  counter.castShadow = true;
  group.add(counter);

  // 4 hjørnestolper
  [[-2.4, -1.0], [2.4, -1.0], [-2.4, 1.0], [2.4, 1.0]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 3.0, 8),
      new THREE.MeshStandardMaterial({ color: 0x451a03 })
    );
    post.position.set(px, 1.5, pz);
    group.add(post);
  });

  // Stribet solsejl
  for (let i = -2; i <= 2; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.18, 2.8),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? stripeColor : 0xffffff })
    );
    stripe.position.set(i * 1.1, 3.05, 0);
    stripe.castShadow = true;
    group.add(stripe);
  }

  mapGroup.add(group);
  obstacles.push({ x, z, w: 5.4, d: 2.6 });
}

function buildLeafTree(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 2.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21 })
  );
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  group.add(trunk);

  const crown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.65, 1),
    new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.8 })
  );
  crown.position.y = 3.1;
  crown.castShadow = true;
  group.add(crown);

  mapGroup.add(group);
  obstacles.push({ x, z, w: 1.2, d: 1.2 });
}

function buildPalmTree(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.36, 3.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x854d0e })
  );
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  group.add(trunk);

  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.12, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x15803d })
    );
    leaf.position.y = 3.6;
    leaf.rotation.y = (i * Math.PI * 2) / 5;
    leaf.rotation.x = 0.35;
    leaf.castShadow = true;
    group.add(leaf);
  }

  mapGroup.add(group);
  obstacles.push({ x, z, w: 1.1, d: 1.1 });
}

function buildPineTree(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.35, 1.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x451a03 })
  );
  trunk.position.y = 0.9;
  group.add(trunk);

  [2.2, 3.3, 4.3].forEach((y, idx) => {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.7 - idx * 0.35, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x166534 })
    );
    cone.position.y = y;
    cone.castShadow = true;
    group.add(cone);
  });

  mapGroup.add(group);
  obstacles.push({ x, z, w: 1.2, d: 1.2 });
}

function buildBench(x, z, rotY) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.15, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x92400e })
  );
  seat.position.y = 0.5;
  seat.castShadow = true;
  group.add(seat);

  const back = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.6, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x92400e })
  );
  back.position.set(0, 0.85, -0.3);
  group.add(back);

  mapGroup.add(group);
  obstacles.push({ x, z, w: 1.8, d: 1.2 });
}

function buildStreetLamp(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.16, 4.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b })
  );
  pole.position.y = 2.1;
  pole.castShadow = true;
  group.add(pole);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  bulb.position.y = 4.3;
  group.add(bulb);

  mapGroup.add(group);
  obstacles.push({ x, z, w: 0.8, d: 0.8 });
}

// === DETALJERET 3D-FIGUR MED BEN & ARME TIL GANG-ANIMATION ===
function createCharacterMesh() {
  const group = new THREE.Group();

  // Venstre & højre ben
  const legGeo = new THREE.BoxGeometry(0.22, 0.7, 0.24);
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.16, 0.35, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.16, 0.35, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // Jakke/krop
  const bodyGeo = new THREE.BoxGeometry(0.62, 0.85, 0.36);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2563eb });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 1.1;
  body.castShadow = true;
  group.add(body);

  // Arme
  const armGeo = new THREE.BoxGeometry(0.18, 0.72, 0.2);
  const leftArm = new THREE.Mesh(armGeo, bodyMat);
  leftArm.position.set(-0.42, 1.1, 0);
  leftArm.castShadow = true;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, bodyMat);
  rightArm.position.set(0.42, 1.1, 0);
  rightArm.castShadow = true;
  group.add(rightArm);

  // Hoved
  const headGeo = new THREE.BoxGeometry(0.46, 0.46, 0.46);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfcd34d });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 1.78;
  head.castShadow = true;
  group.add(head);

  // Hat
  const brimGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.06, 12);
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
  const brim = new THREE.Mesh(brimGeo, hatMat);
  brim.position.y = 2.02;
  group.add(brim);

  const topGeo = new THREE.CylinderGeometry(0.26, 0.3, 0.24, 12);
  const top = new THREE.Mesh(topGeo, hatMat);
  top.position.y = 2.15;
  group.add(top);

  group.userData = {
    bodyMat,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    walkPhase: Math.random() * Math.PI * 2,
    prevX: 0,
    prevZ: 0
  };
  return group;
}

function animateCharacterWalk(mesh, dt) {
  const ud = mesh.userData;
  const moved = Math.hypot(mesh.position.x - ud.prevX, mesh.position.z - ud.prevZ);
  ud.prevX = mesh.position.x;
  ud.prevZ = mesh.position.z;

  if (moved > 0.005) {
    ud.walkPhase += dt * 13;
    const swing = Math.sin(ud.walkPhase) * 0.55;
    ud.leftLeg.rotation.x = swing;
    ud.rightLeg.rotation.x = -swing;
    ud.leftArm.rotation.x = -swing * 0.7;
    ud.rightArm.rotation.x = swing * 0.7;
  } else {
    ud.leftLeg.rotation.x *= 0.8;
    ud.rightLeg.rotation.x *= 0.8;
    ud.leftArm.rotation.x *= 0.8;
    ud.rightArm.rotation.x *= 0.8;
  }
}

function collidesWithObstacle(x, z, radius = 0.7) {
  if (Math.abs(x) > HALF_MAP - 1.5 || Math.abs(z) > HALF_MAP - 1.5) return true;
  for (const obs of obstacles) {
    if (Math.abs(x - obs.x) < obs.w / 2 + radius && Math.abs(z - obs.z) < obs.d / 2 + radius) {
      return true;
    }
  }
  return false;
}

function getRandomFreePosition() {
  for (let i = 0; i < 80; i++) {
    const x = (Math.random() - 0.5) * (MAP_SIZE - 8);
    const z = (Math.random() - 0.5) * (MAP_SIZE - 8);
    if (!collidesWithObstacle(x, z, 1.2)) return { x, z };
  }
  return { x: 0, z: 11 };
}

// === RØGBOMBE EFFEKT ===
function spawnSmokeCloud(x, z) {
  const cloud = new THREE.Group();
  cloud.position.set(x, 0, z);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.88,
    roughness: 1
  });
  for (let i = 0; i < 14; i++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + Math.random() * 1.1, 1), mat);
    puff.position.set((Math.random() - 0.5) * 6, 1.2 + Math.random() * 2.2, (Math.random() - 0.5) * 6);
    cloud.add(puff);
  }
  smokeGroup.add(cloud);
  activeSmokes.push({ group: cloud, mat, expiresAt: Date.now() + 7000 });
  playTone(220, "sine", 0.45, 0.2);
}

// === INPUT & HUNTER SKYDERI ===
window.addEventListener("keydown", async (e) => {
  keys[e.code] = true;

  if (e.code === "Escape" && gameState === "PLAYING") {
    isPaused = !isPaused;
    pauseOverlay.classList.toggle("hidden", !isPaused);
  }

  // Hider kaster røgbombe med SPACE
  if (e.code === "Space" && gameState === "PLAYING" && myRole === "hider" && isAlive && !smokeUsed && !isPaused) {
    smokeUsed = true;
    const smokeBadge = document.getElementById("hud-smoke-status");
    smokeBadge.textContent = "💨 RØGBOMBE: BRUGT";
    smokeBadge.classList.add("used");

    await update(ref(db, `hide_rooms/${roomCode}`), {
      smokeEvent: { id: myId + "_" + Date.now(), x: myPos.x, z: myPos.z }
    });
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

document.getElementById("resume-btn").addEventListener("click", () => {
  isPaused = false;
  pauseOverlay.classList.add("hidden");
});

window.addEventListener("contextmenu", (e) => {
  if (gameState === "PLAYING") e.preventDefault();
});

window.addEventListener("mousemove", (e) => {
  if (gameState !== "PLAYING" || myRole !== "hunter" || isPaused) return;
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const target = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(plane, target) && crosshairGroup) {
    crosshairGroup.position.x = target.x;
    crosshairGroup.position.z = target.z;
  }
});

window.addEventListener("mousedown", async (e) => {
  if (gameState !== "PLAYING" || myRole !== "hunter" || isPaused) return;

  // Højreklik: Zoom ind på sigtekornet
  if (e.button === 2) {
    isZoomed = true;
    return;
  }

  if (e.button !== 0) return;
  if (Date.now() < hunterStunUntil || hunterAmmo <= 0) return;

  playTone(140, "sawtooth", 0.35, 0.28);

  const aimX = crosshairGroup.position.x;
  const aimZ = crosshairGroup.position.z;

  let hitHiderId = null;
  for (const [id, p] of Object.entries(playersData)) {
    if (p.role === "hider" && p.alive && Math.hypot(p.x - aimX, p.z - aimZ) < 1.45) {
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
    if (npc.alive && Math.hypot(npc.x - aimX, npc.z - aimZ) < 1.45) {
      hitNpcId = id;
      break;
    }
  }

  const newAmmo = Math.max(0, hunterAmmo - 1);
  await update(ref(db, `hide_rooms/${roomCode}`), { hunterAmmo: newAmmo });

  if (hitNpcId) {
    if (npcsData[hitNpcId]) npcsData[hitNpcId].alive = false;
    await update(ref(db, `hide_rooms/${roomCode}/npcs/${hitNpcId}`), { alive: false });
    hunterStunUntil = Date.now() + 3000;
    showBanner("⚠️ CIVIL RAMT! Du er bedøvet i 3 sek. (-1 patron)");
  } else {
    showBanner("💨 FORBIER! (-1 patron)");
  }
});

window.addEventListener("mouseup", (e) => {
  if (e.button === 2) isZoomed = false;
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
      playerMeshes[id].position.set(p.x, 0, p.z);
      playerMeshes[id].userData.prevX = p.x;
      playerMeshes[id].userData.prevZ = p.z;
      scene.add(playerMeshes[id]);
    }

    const mesh = playerMeshes[id];
    if (id !== myId) {
      mesh.position.x += (p.x - mesh.position.x) * 0.35;
      mesh.position.z += (p.z - mesh.position.z) * 0.35;
      mesh.rotation.y = p.rotY || 0;
    }
    mesh.userData.bodyMat.color.setHex(p.hacking ? 0xfacc15 : 0x2563eb);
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
      npcMeshes[id].userData.prevX = npc.x;
      npcMeshes[id].userData.prevZ = npc.z;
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
    const grp = terminalGroups[i];
    if (grp) {
      const col = t.hacked ? 0x3b82f6 : 0x22c55e;
      grp.userData.core.material.color.setHex(col);
      grp.userData.core.material.emissive.setHex(t.hacked ? 0x1d4ed8 : 0x15803d);
      grp.userData.beacon.material.color.setHex(t.hacked ? 0x60a5fa : 0x4ade80);
      grp.userData.zoneRing.material.color.setHex(col);
    }
  });
}

function updateHUD() {
  const mins = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const secs = String(Math.max(0, Math.floor(timeLeft % 60))).padStart(2, "0");
  document.getElementById("hud-timer").textContent = `${mins}:${secs}`;

  const hackedCount = terminalsData.filter((t) => t.hacked).length;
  document.getElementById("hud-objectives").textContent = `💻 HACKEDE TERMINALER: ${hackedCount} / 3`;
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
    // Kamera zoom for Hunter
    if (myRole === "hunter" && crosshairGroup) {
      const targetCamPos = isZoomed
        ? new THREE.Vector3(crosshairGroup.position.x, 22, crosshairGroup.position.z + 15)
        : new THREE.Vector3(0, 48, 33);
      const targetLookAt = isZoomed
        ? new THREE.Vector3(crosshairGroup.position.x, 0, crosshairGroup.position.z)
        : new THREE.Vector3(0, 0, 2);

      camera.position.lerp(targetCamPos, 0.14);
      camera.lookAt(targetLookAt);
    }

    // Hider bevægelse & hacking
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
        if (!t.hacked && Math.hypot(myPos.x - t.x, myPos.z - t.z) < 2.4) {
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

    // Host styrer NPC AI + nedtælling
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

          if (dist < 0.7) {
            npc.waitTimer = 1.2 + Math.random() * 3.5;
          } else {
            const stepX = (dx / dist) * WALK_SPEED * dt;
            const stepZ = (dz / dist) * WALK_SPEED * dt;
            if (!collidesWithObstacle(npc.x + stepX, npc.z + stepZ)) {
              npc.x += stepX;
              npc.z += stepZ;
              npc.rotY = Math.atan2(dx, dz);
            } else {
              npc.waitTimer = 0.6;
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

    // Animer gang (svingende ben & arme) på alle karakterer + roter terminal-ikoner
    Object.values(playerMeshes).forEach((m) => animateCharacterWalk(m, dt));
    Object.values(npcMeshes).forEach((m) => animateCharacterWalk(m, dt));
    terminalGroups.forEach((grp) => {
      grp.userData.beacon.rotation.y += dt * 2.2;
      grp.userData.beacon.position.y = 3.4 + Math.sin(now * 0.004) * 0.2;
    });

    // Opdater aktive røgskyer
    for (let i = activeSmokes.length - 1; i >= 0; i--) {
      const s = activeSmokes[i];
      const remaining = s.expiresAt - Date.now();
      if (remaining <= 0) {
        smokeGroup.remove(s.group);
        activeSmokes.splice(i, 1);
      } else if (remaining < 1500) {
        s.mat.opacity = (remaining / 1500) * 0.88;
      }
    }

    // Synkroniser positioner til Firebase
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
