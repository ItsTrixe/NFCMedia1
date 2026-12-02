import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue, onDisconnect } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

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

// =========================================================================
// SPILLERFARVER, SPAWNS & VÅBEN MED REALISTISK RÆKKEVIDDE (DAMAGE FALLOFF)
// =========================================================================
const PLAYER_COLORS = [
  { hex: 0x3b82f6, css: "#3b82f6" },
  { hex: 0xef4444, css: "#ef4444" },
  { hex: 0x22c55e, css: "#22c55e" },
  { hex: 0xfacc15, css: "#facc15" },
  { hex: 0xa855f7, css: "#a855f7" },
  { hex: 0xf97316, css: "#f97316" }
];

const SPAWN_POINTS = [
  { x: -28, z: -28, yaw: -Math.PI * 0.75 },
  { x:  28, z:  28, yaw:  Math.PI * 0.25 },
  { x: -28, z:  28, yaw: -Math.PI * 0.25 },
  { x:  28, z: -28, yaw:  Math.PI * 0.75 },
  { x:   0, z: -30, yaw:  Math.PI },
  { x:   0, z:  30, yaw:  0 }
];

// effectiveRange = fuld skade op til denne afstand (i meter)
// maxRange = 0 skade ud over denne afstand!
const WEAPONS = {
  RIFLE: {
    name: "ASSAULT RIFLE",
    damage: 22,
    headshotMult: 1.75,
    effectiveRange: 22,
    maxRange: 48,
    fireRate: 185,
    auto: true,
    pellets: 1,
    spread: 0.009,
    recoil: 0.08,
    color: 0xfacc15
  },
  SMG: {
    name: "VECTOR SMG",
    damage: 14,
    headshotMult: 1.5,
    effectiveRange: 12,
    maxRange: 26, // Skader IKKE på lang afstand!
    fireRate: 78,
    auto: true,
    pellets: 1,
    spread: 0.024,
    recoil: 0.045,
    color: 0x38bdf8
  },
  SHOTGUN: {
    name: "HEAVY SHOTGUN",
    damage: 16, // pr. hagl (6 hagl = op til 96 på klos hold)
    headshotMult: 1.35,
    effectiveRange: 7,
    maxRange: 17, // Kun dødelig på tæt hold!
    fireRate: 750,
    auto: false,
    pellets: 6,
    spread: 0.085,
    recoil: 0.16,
    color: 0xf97316
  },
  SNIPER: {
    name: "RAIL SNIPER",
    damage: 85,
    headshotMult: 2.0,
    effectiveRange: 85,
    maxRange: 110, // Dødelig på tværs af hele mappet
    fireRate: 1050,
    auto: false,
    pellets: 1,
    spread: 0.001,
    recoil: 0.18,
    color: 0xa855f7
  }
};

const MAP_LIST = ["CYBER", "DESERT", "ARCTIC", "VOLCANO", "FOREST"];
const MAP_NAMES = {
  CYBER: "🏙️ CYBER ARENA",
  DESERT: "🏜️ ØRKEN TEMPEL",
  ARCTIC: "❄️ ARKTISK BASE",
  VOLCANO: "🌋 MAGMA VULKAN",
  FOREST: "🌲 SKOV-BUNKER"
};

const DROP_SPOTS = [
  { id: "spot0", x:   0, y: 3.1, z:   0 },
  { id: "spot1", x: -16, y: 1.2, z:  16 },
  { id: "spot2", x:  16, y: 1.2, z: -16 },
  { id: "spot3", x: -16, y: 1.2, z: -16 },
  { id: "spot4", x:  16, y: 1.2, z:  16 },
  { id: "spot5", x:   0, y: 1.2, z: -20 }
];

// =========================================================================
// FORBEDREDE LYDEFFEKTER (Med hvid støj + filtre)
// =========================================================================
let audioCtx = null;
function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function playNoiseBurst(duration, filterFreq, filterType, volume) {
  const ctx = getAudio();
  const bufferSize = ctx.sampleRate * duration;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start();
}

const SFX = {
  shoot(type = "RIFLE") {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (type === "SHOTGUN") {
      playNoiseBurst(0.24, 650, "lowpass", 0.32);
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(160, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.22);
      gain.gain.setValueAtTime(0.28, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.22);
    } else if (type === "SNIPER") {
      playNoiseBurst(0.28, 1800, "bandpass", 0.28);
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(980, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.26);
      gain.gain.setValueAtTime(0.26, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.26);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.26);
    } else if (type === "SMG") {
      playNoiseBurst(0.06, 2200, "bandpass", 0.14);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.06);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.06);
    } else {
      playNoiseBurst(0.11, 1400, "bandpass", 0.18);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(380, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(75, ctx.currentTime + 0.11);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.11);
    }
  },
  hit() {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1400, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(2100, ctx.currentTime + 0.05);
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.05);
  },
  pickup() {
    const ctx = getAudio();
    [523, 659, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, ctx.currentTime + i * 0.055);
      gain.gain.setValueAtTime(0.16, ctx.currentTime + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.055 + 0.13);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.055);
      osc.stop(ctx.currentTime + i * 0.055 + 0.13);
    });
  },
  explosion() {
    playNoiseBurst(0.55, 320, "lowpass", 0.45);
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(110, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(22, ctx.currentTime + 0.5);
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.5);
  },
  hurt() {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.24, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.16);
  },
  win() {
    const ctx = getAudio();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, ctx.currentTime + i * 0.1);
      gain.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.35);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.1);
      osc.stop(ctx.currentTime + i * 0.1 + 0.35);
    });
  }
};

// =========================================================================
// LOBBY & MAP-VALG LOGIK
// =========================================================================
let targetKills = 10;
let currentRoom = null;
let myId = "p_" + Math.random().toString(36).substring(2, 8);
let isHost = false;
let myName = "";
let myColorIdx = 0;
let roomCache = null;
let gameStarted = false;
let loadedMapKey = null;
let playedWinSound = false;

const lobbyScreen   = document.getElementById("lobby-screen");
const waitingScreen = document.getElementById("waiting-screen");
const gameContainer = document.getElementById("game-container");
const mainHeader    = document.getElementById("main-header");
const errorMsg      = document.getElementById("lobby-error");

function resolveMapChoice(choice, excludeMap = null) {
  if (choice !== "RANDOM" && MAP_LIST.includes(choice)) return choice;
  const pool = excludeMap ? MAP_LIST.filter(m => m !== excludeMap) : MAP_LIST;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
  return code;
}

document.getElementById("create-btn").addEventListener("click", async () => {
  try { getAudio(); } catch (e) {}
  myName = document.getElementById("player-name").value.trim() || "Spiller 1";
  targetKills = Number(document.getElementById("setting-kills").value) || 10;
  const mapChoice = document.getElementById("setting-map").value;
  const chosenMap = resolveMapChoice(mapChoice);

  const code = generateRoomCode();
  currentRoom = code;
  isHost = true;
  myColorIdx = 0;

  const sp = SPAWN_POINTS[0];
  const playerRef = ref(db, `shooter_rooms/${code}/players/${myId}`);

  await set(ref(db, "shooter_rooms/" + code), {
    status: "waiting",
    hostId: myId,
    targetKills: targetKills,
    currentMap: chosenMap,
    roundNum: 1,
    players: {
      [myId]: {
        name: myName,
        colorIdx: myColorIdx,
        kills: 0,
        hp: 100,
        x: sp.x, y: 1.7, z: sp.z, ry: sp.yaw
      }
    },
    drops: {},
    lastKillMsg: ""
  });

  onDisconnect(playerRef).remove();

  document.getElementById("display-room-code").textContent = code;
  const mapLabel = mapChoice === "RANDOM" ? "🎲 Random Map" : MAP_NAMES[chosenMap];
  document.getElementById("waiting-rules-info").textContent = `${mapLabel} · Først til ${targetKills} kills`;
  lobbyScreen.classList.add("hidden");
  waitingScreen.classList.remove("hidden");
  listenToArena(code);
});

document.getElementById("copy-code-btn").addEventListener("click", () => {
  navigator.clipboard.writeText(currentRoom);
  document.getElementById("copy-feedback").textContent = `Koden ${currentRoom} er kopieret!`;
});

document.getElementById("join-btn").addEventListener("click", async () => {
  try { getAudio(); } catch (e) {}
  errorMsg.textContent = "";
  myName = document.getElementById("player-name").value.trim() || "Spiller";
  const code = document.getElementById("room-code-input").value.trim().toUpperCase();

  if (code.length !== 4) {
    errorMsg.textContent = "Indtast en gyldig 4-tegns kode.";
    return;
  }

  const roomRef = ref(db, "shooter_rooms/" + code);
  const snap = await get(roomRef);
  if (!snap.exists()) {
    errorMsg.textContent = "Arenaen findes ikke.";
    return;
  }

  const data = snap.val();
  if (data.status === "finished") {
    errorMsg.textContent = "Kampen er netop sluttet. Opret en ny lobby.";
    return;
  }

  const existingPlayers = data.players || {};
  const playerCount = Object.keys(existingPlayers).length;
  if (playerCount >= 6) {
    errorMsg.textContent = "Arenaen er fuld (maks 6 spillere).";
    return;
  }

  currentRoom = code;
  isHost = false;
  targetKills = data.targetKills || 10;
  myColorIdx = playerCount % PLAYER_COLORS.length;
  const sp = SPAWN_POINTS[playerCount % SPAWN_POINTS.length];

  const playerRef = ref(db, `shooter_rooms/${code}/players/${myId}`);
  await set(playerRef, {
    name: myName,
    colorIdx: myColorIdx,
    kills: 0,
    hp: 100,
    x: sp.x, y: 1.7, z: sp.z, ry: sp.yaw
  });

  onDisconnect(playerRef).remove();

  document.getElementById("display-room-code").textContent = code;
  document.getElementById("waiting-rules-info").textContent = `Map: ${MAP_NAMES[data.currentMap] || "Arena"} · Først til ${targetKills} kills`;
  lobbyScreen.classList.add("hidden");
  waitingScreen.classList.remove("hidden");
  listenToArena(code);
});

document.getElementById("host-start-btn").addEventListener("click", async () => {
  if (!isHost || !currentRoom) return;
  await update(ref(db, "shooter_rooms/" + currentRoom), {
    status: "playing"
  });
});

// Host vælger næste map på slutskærmen for at spille videre
document.querySelectorAll(".map-vote-btn").forEach(btn => {
  btn.addEventListener("click", async () => {
    if (!isHost || !roomCache) return;
    const choice = btn.dataset.map;
    const nextMap = resolveMapChoice(choice, roomCache.currentMap);
    const nextRound = (roomCache.roundNum || 1) + 1;

    const updates = {
      status: "playing",
      currentMap: nextMap,
      roundNum: nextRound,
      winnerId: null,
      lastKillMsg: "",
      drops: {}
    };

    const pIds = Object.keys(roomCache.players || {});
    pIds.forEach((pid, idx) => {
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      updates[`players/${pid}/kills`] = 0;
      updates[`players/${pid}/hp`] = 100;
      updates[`players/${pid}/x`] = sp.x;
      updates[`players/${pid}/y`] = EYE_HEIGHT;
      updates[`players/${pid}/z`] = sp.z;
      updates[`players/${pid}/ry`] = sp.yaw;
    });

    await update(ref(db, "shooter_rooms/" + currentRoom), updates);
  });
});

// =========================================================================
// 3D ENGINE & 5 FORSKELLIGE MAPS
// =========================================================================
let scene, camera, renderer, mapGroup;
let gunGroup, muzzleFlashMesh;
const gunModels = {};
const remotePlayers = {};

let colliders = [];
let solidMeshes = []; // Bruges til at stoppe skud mod vægge/kasser!
const dropMeshes = {};
const activeGrenades = [];

const EYE_HEIGHT = 1.7;
const playerPos = new THREE.Vector3(-28, EYE_HEIGHT, -28);
let velY = 0;
let canJump = true;
let yaw = 0;
let pitch = 0;
let myHp = 100;
let isDead = false;
let currentWeapon = "RIFLE";
let lastShotTime = 0;
let isMouseDown = false;
let grenadesLeft = 2;
let gunRecoilOffset = 0;
const keys = {};

function createThemeFloorTexture(mapKey) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  if (mapKey === "DESERT") {
    ctx.fillStyle = "#c29b61";
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "#b58b4c";
    ctx.fillRect(12, 12, 232, 232);
    ctx.fillRect(268, 268, 232, 232);
    ctx.strokeStyle = "#8c6530";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 504);
  } else if (mapKey === "ARCTIC") {
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(8, 8, 240, 240);
    ctx.fillRect(264, 264, 240, 240);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 508);
  } else if (mapKey === "VOLCANO") {
    ctx.fillStyle = "#18181b";
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "#27272a";
    ctx.fillRect(14, 14, 228, 228);
    ctx.fillRect(270, 270, 228, 228);
    ctx.strokeStyle = "#ea580c";
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 504, 504);
  } else if (mapKey === "FOREST") {
    ctx.fillStyle = "#2d4a22";
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "#365929";
    ctx.fillRect(16, 16, 220, 220);
    ctx.fillRect(276, 276, 220, 220);
    ctx.fillStyle = "#4a3728";
    ctx.fillRect(244, 0, 24, 512);
  } else {
    // CYBER
    ctx.fillStyle = "#1a202c";
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = "#222938";
    ctx.fillRect(10, 10, 236, 236);
    ctx.fillRect(266, 266, 236, 236);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 504);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  return tex;
}

function buildMapGeometry(mapKey) {
  if (mapGroup) scene.remove(mapGroup);
  mapGroup = new THREE.Group();
  colliders = [];
  solidMeshes = [];

  // Fjern gamle drop-meshes visuelt, så de genbygges på det nye map
  for (const k of Object.keys(dropMeshes)) {
    scene.remove(dropMeshes[k]);
    delete dropMeshes[k];
  }

  function addBox(x, y, z, w, h, d, color, accentColor = null) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.12 })
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mapGroup.add(mesh);
    solidMeshes.push(mesh);

    if (accentColor) {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.06, 0.14, d + 0.06),
        new THREE.MeshBasicMaterial({ color: accentColor })
      );
      trim.position.set(x, y + h / 2 - 0.05, z);
      mapGroup.add(trim);
    }

    colliders.push({
      minX: x - w / 2, maxX: x + w / 2,
      minY: y - h / 2, maxY: y + h / 2,
      minZ: z - d / 2, maxZ: z + d / 2
    });
  }

  // Gulv
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 72),
    new THREE.MeshStandardMaterial({ map: createThemeFloorTexture(mapKey), roughness: 0.8 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);

  if (mapKey === "DESERT") {
    scene.background = new THREE.Color(0xd97706);
    scene.fog = new THREE.Fog(0xd97706, 28, 95);

    // Sandstens-ydervægge
    addBox(0, 4, -36, 72, 8, 1.2, 0x92400e, 0xfbbf24);
    addBox(0, 4,  36, 72, 8, 1.2, 0x92400e, 0xfbbf24);
    addBox(-36, 4, 0, 1.2, 8, 72, 0x92400e, 0xfbbf24);
    addBox( 36, 4, 0, 1.2, 8, 72, 0x92400e, 0xfbbf24);

    // Central trappepyramide!
    addBox(0, 0.45, 0, 12, 0.9, 12, 0xb45309);
    addBox(0, 1.35, 0, 8.5, 0.9, 8.5, 0xd97706);
    addBox(0, 2.25, 0, 5.0, 0.9, 5.0, 0xf59e0b, 0xfef08a);

    // Tempel-søjler i en cirkel
    const pillars = [[-14,-14],[14,-14],[-14,14],[14,14],[0,-20],[0,20],[-20,0],[20,0]];
    pillars.forEach(([px, pz]) => addBox(px, 3.2, pz, 2.2, 6.4, 2.2, 0x78350f));

    // Sandstensruiner / mure til cover
    addBox(-22, 0.9, -10, 2, 1.8, 7, 0xb45309);
    addBox( 22, 0.9,  10, 2, 1.8, 7, 0xb45309);
    addBox(-10, 0.9,  22, 7, 1.8, 2, 0xb45309);
    addBox( 10, 0.9, -22, 7, 1.8, 2, 0xb45309);

  } else if (mapKey === "ARCTIC") {
    scene.background = new THREE.Color(0x0284c7);
    scene.fog = new THREE.Fog(0x38bdf8, 26, 92);

    addBox(0, 4, -36, 72, 8, 1.2, 0x0f172a, 0x38bdf8);
    addBox(0, 4,  36, 72, 8, 1.2, 0x0f172a, 0x38bdf8);
    addBox(-36, 4, 0, 1.2, 8, 72, 0x0f172a, 0x38bdf8);
    addBox( 36, 4, 0, 1.2, 8, 72, 0x0f172a, 0x38bdf8);

    // Central forskningsplatform + rampe
    addBox(0, 1.2, 0, 7, 2.4, 7, 0xf8fafc, 0x0ea5e9);
    addBox(-4.8, 0.6, 0, 2.6, 1.2, 3, 0x94a3b8);
    addBox( 4.8, 0.6, 0, 2.6, 1.2, 3, 0x94a3b8);

    // Kæmpe isblokke spredt rundt
    addBox(-13, 1.5, -13, 4.5, 3.0, 4.5, 0x7dd3fc, 0xe0f2fe);
    addBox( 13, 1.5,  13, 4.5, 3.0, 4.5, 0x7dd3fc, 0xe0f2fe);
    addBox(-15, 0.8,  14, 5.0, 1.6, 3.0, 0xbae6fd);
    addBox( 15, 0.8, -14, 5.0, 1.6, 3.0, 0xbae6fd);
    addBox(  0, 0.7, -18, 6.0, 1.4, 2.2, 0xe2e8f0);
    addBox(  0, 0.7,  18, 6.0, 1.4, 2.2, 0xe2e8f0);

  } else if (mapKey === "VOLCANO") {
    scene.background = new THREE.Color(0x1f0904);
    scene.fog = new THREE.Fog(0x450a0a, 24, 88);

    addBox(0, 4, -36, 72, 8, 1.2, 0x18181b, 0xf97316);
    addBox(0, 4,  36, 72, 8, 1.2, 0x18181b, 0xf97316);
    addBox(-36, 4, 0, 1.2, 8, 72, 0x18181b, 0xf97316);
    addBox( 36, 4, 0, 1.2, 8, 72, 0x18181b, 0xf97316);

    // Glødende lava-striber på gulvet (visuelle)
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const lava1 = new THREE.Mesh(new THREE.PlaneGeometry(70, 2.4), lavaMat);
    lava1.rotation.x = -Math.PI / 2; lava1.position.set(0, 0.02, 0);
    const lava2 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 70), lavaMat);
    lava2.rotation.x = -Math.PI / 2; lava2.position.set(0, 0.02, 0);
    mapGroup.add(lava1, lava2);

    // Obsidian-bro i midten
    addBox(0, 1.2, 0, 6.5, 2.4, 6.5, 0x27272a, 0xef4444);
    addBox(0, 0.6, -4.5, 2.6, 1.2, 2.5, 0x3f3f46);
    addBox(0, 0.6,  4.5, 2.6, 1.2, 2.5, 0x3f3f46);

    // Basalt-søjler & kasser
    [[-12,-12],[12,12],[-12,12],[12,-12],[-22,0],[22,0],[0,-22],[0,22]].forEach(([bx, bz]) => {
      addBox(bx, 1.8, bz, 3.2, 3.6, 3.2, 0x18181b, 0xea580c);
    });

  } else if (mapKey === "FOREST") {
    scene.background = new THREE.Color(0x1a2e1a);
    scene.fog = new THREE.Fog(0x1a2e1a, 26, 92);

    addBox(0, 4, -36, 72, 8, 1.2, 0x14532d, 0x4ade80);
    addBox(0, 4,  36, 72, 8, 1.2, 0x14532d, 0x4ade80);
    addBox(-36, 4, 0, 1.2, 8, 72, 0x14532d, 0x4ade80);
    addBox( 36, 4, 0, 1.2, 8, 72, 0x14532d, 0x4ade80);

    // Træ-vagttårn i midten
    addBox(0, 1.2, 0, 7, 2.4, 7, 0x5c4033, 0x22c55e);
    addBox(0, 0.6, -4.6, 2.6, 1.2, 2.2, 0x713f12);
    addBox(0, 0.6,  4.6, 2.6, 1.2, 2.2, 0x713f12);

    // Skovtræer (brun stamme + grøn trækrone)
    const trees = [[-14,-14],[14,14],[-14,14],[14,-14],[-22,-8],[22,8],[-8,22],[8,-22],[-24,18],[24,-18]];
    trees.forEach(([tx, tz]) => {
      addBox(tx, 3.0, tz, 1.6, 6.0, 1.6, 0x4a3728);
      const leaves = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 3.4, 4.6),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 })
      );
      leaves.position.set(tx, 6.4, tz);
      mapGroup.add(leaves);
    });

    // Militærbunkere & trækasser
    addBox(-12, 0.75, 0, 2.4, 1.5, 6.0, 0x365314, 0x84cc16);
    addBox( 12, 0.75, 0, 2.4, 1.5, 6.0, 0x365314, 0x84cc16);

  } else {
    // CYBER ARENA (Standard)
    scene.background = new THREE.Color(0x0b0f19);
    scene.fog = new THREE.Fog(0x0b0f19, 28, 95);

    addBox(0, 4, -36, 72, 8, 1.2, 0x1e293b, 0x3b82f6);
    addBox(0, 4,  36, 72, 8, 1.2, 0x1e293b, 0xef4444);
    addBox(-36, 4, 0, 1.2, 8, 72, 0x1e293b, 0x22c55e);
    addBox( 36, 4, 0, 1.2, 8, 72, 0x1e293b, 0xfacc15);

    addBox(0, 1.2, 0, 8, 2.4, 8, 0x334155, 0xfacc15);
    addBox(0, 0.4, -5.2, 3.2, 0.8, 2.4, 0x475569);
    addBox(0, 0.8, -4.4, 3.2, 1.6, 1.2, 0x475569);
    addBox(0, 0.4,  5.2, 3.2, 0.8, 2.4, 0x475569);
    addBox(0, 0.8,  4.4, 3.2, 1.6, 1.2, 0x475569);

    const corners = [
      { x: -18, z: -18, c: 0x3b82f6 },
      { x:  18, z:  18, c: 0xef4444 },
      { x: -18, z:  18, c: 0x22c55e },
      { x:  18, z: -18, c: 0xa855f7 }
    ];
    corners.forEach(b => {
      addBox(b.x, 1.1, b.z - 2.6, 6, 2.2, 0.8, 0x1e293b);
      addBox(b.x, 1.1, b.z + 2.6, 6, 2.2, 0.8, 0x1e293b);
      addBox(b.x, 2.25, b.z, 6.2, 0.3, 6.2, 0x334155, b.c);
      addBox(b.x + 3.6, 0.6, b.z, 1.4, 1.2, 2.2, 0x475569);
    });

    addBox(-11, 0.65,  0, 2.5, 1.3, 6.5, 0x475569, 0x94a3b8);
    addBox( 11, 0.65,  0, 2.5, 1.3, 6.5, 0x475569, 0x94a3b8);
    addBox(  0, 0.65, -15, 6.5, 1.3, 2.5, 0x475569, 0x94a3b8);
    addBox(  0, 0.65,  15, 6.5, 1.3, 2.5, 0x475569, 0x94a3b8);
  }

  scene.add(mapGroup);
  loadedMapKey = mapKey;
  document.getElementById("hud-map-name").textContent = MAP_NAMES[mapKey] || mapKey;
}

function createNameTagSprite(name, colorCss) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "rgba(15, 19, 26, 0.82)";
  ctx.beginPath();
  ctx.roundRect(16, 10, 224, 44, 22);
  ctx.fill();

  ctx.strokeStyle = colorCss;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 22px Montserrat, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, 128, 33);

  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.2, 0.55, 1);
  sprite.position.set(0, 2.35, 0);
  return sprite;
}

function init3DArena(initialMapKey) {
  if (gameStarted) return;
  gameStarted = true;

  const canvas = document.getElementById("arena-canvas");
  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 140);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.05);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.25);
  dirLight.position.set(28, 48, 22);
  dirLight.castShadow = true;
  scene.add(dirLight);

  buildMapGeometry(initialMapKey || "CYBER");

  // Våbenmodeller
  gunGroup = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.2 });
  const grayMetal = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.5, roughness: 0.4 });

  const rifleGrp = new THREE.Group();
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.5), darkMetal);
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.34, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
  rBarrel.rotation.x = Math.PI / 2; rBarrel.position.set(0, 0.02, -0.36);
  const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.1), grayMetal);
  rMag.position.set(0, -0.12, -0.05); rMag.rotation.x = 0.25;
  rifleGrp.add(rBody, rBarrel, rMag);
  gunModels.RIFLE = rifleGrp;

  const smgGrp = new THREE.Group();
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.34), darkMetal);
  const sSupp = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
  sSupp.rotation.x = Math.PI / 2; sSupp.position.set(0, 0.01, -0.25);
  const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.07), grayMetal);
  sMag.position.set(0, -0.15, -0.08); sMag.rotation.x = -0.15;
  smgGrp.add(sBody, sSupp, sMag);
  smgGrp.visible = false;
  gunModels.SMG = smgGrp;

  const sgGrp = new THREE.Group();
  const sgBody = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.54), darkMetal);
  const sgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 12), grayMetal);
  sgBarrel.rotation.x = Math.PI / 2; sgBarrel.position.set(0, 0.03, -0.38);
  const sgPump = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.22), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
  sgPump.position.set(0, -0.03, -0.28);
  sgGrp.add(sgBody, sgBarrel, sgPump);
  sgGrp.visible = false;
  gunModels.SHOTGUN = sgGrp;

  const snpGrp = new THREE.Group();
  const snpBody = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.6), darkMetal);
  const snpBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.58, 12), new THREE.MeshStandardMaterial({ color: 0xa855f7 }));
  snpBarrel.rotation.x = Math.PI / 2; snpBarrel.position.set(0, 0.02, -0.5);
  const snpScope = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.34, 14), darkMetal);
  snpScope.rotation.x = Math.PI / 2; snpScope.position.set(0, 0.1, -0.05);
  snpGrp.add(snpBody, snpBarrel, snpScope);
  snpGrp.visible = false;
  gunModels.SNIPER = snpGrp;

  muzzleFlashMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  muzzleFlashMesh.position.set(0, 0.02, -0.62);
  muzzleFlashMesh.visible = false;

  gunGroup.add(rifleGrp, smgGrp, sgGrp, snpGrp, muzzleFlashMesh);
  gunGroup.position.set(0.28, -0.25, -0.45);
  camera.add(gunGroup);
  scene.add(camera);

  const mySpawn = SPAWN_POINTS[myColorIdx % SPAWN_POINTS.length];
  playerPos.set(mySpawn.x, EYE_HEIGHT, mySpawn.z);
  yaw = mySpawn.yaw;

  setupControls(canvas);
  animate();
  startPositionSync();
  if (isHost) startWeaponDropSpawner();
}

function buildCharacterMesh(name, colorIdx) {
  const cObj = PLAYER_COLORS[colorIdx % PLAYER_COLORS.length];
  const group = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({ color: cObj.hex, roughness: 0.35, metalness: 0.25 });
  const darkMat  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7 });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.26), darkMat);
  leftLeg.position.set(-0.18, 0.36, 0); leftLeg.userData.hitPart = "body";

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.26), darkMat);
  rightLeg.position.set(0.18, 0.36, 0); rightLeg.userData.hitPart = "body";

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.38), armorMat);
  torso.position.set(0, 1.1, 0); torso.userData.hitPart = "body";

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.65, 0.22), armorMat);
  leftArm.position.set(-0.46, 1.12, -0.1); leftArm.rotation.x = 0.4; leftArm.userData.hitPart = "body";

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.65, 0.22), armorMat);
  rightArm.position.set(0.46, 1.12, -0.15); rightArm.rotation.x = 0.7; rightArm.userData.hitPart = "body";

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), armorMat);
  head.position.set(0, 1.74, 0); head.userData.hitPart = "head";

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), visorMat);
  visor.position.set(0, 1.76, -0.21); visor.userData.hitPart = "head";

  const enemyGun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.65), darkMat);
  enemyGun.position.set(0.42, 1.15, -0.45);

  const nameSprite = createNameTagSprite(name, cObj.css);
  group.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, visor, enemyGun, nameSprite);
  return group;
}

// =========================================================================
// STYRING, SKUD MED AFSTANDSBEREGNING & GRANATER
// =========================================================================
function setupControls(canvas) {
  const lockOverlay = document.getElementById("pointer-lock-overlay");
  document.getElementById("start-lock-btn").addEventListener("click", () => {
    canvas.requestPointerLock();
  });

  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === canvas) {
      lockOverlay.classList.add("hidden");
    } else {
      isMouseDown = false;
      if (!roomCache || roomCache.status === "playing") {
        lockOverlay.classList.remove("hidden");
      }
    }
  });

  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement !== canvas) return;
    yaw -= e.movementX * 0.0022;
    pitch -= e.movementY * 0.0022;
    pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, pitch));
  });

  document.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "Space" && canJump && !isDead) {
      velY = 8.6;
      canJump = false;
    }
    if (e.code === "KeyG" && document.pointerLockElement === canvas && !isDead) {
      throwGrenade();
    }
  });
  document.addEventListener("keyup", (e) => { keys[e.code] = false; });

  document.addEventListener("mousedown", (e) => {
    if (document.pointerLockElement !== canvas || isDead) return;
    if (e.button === 0) {
      isMouseDown = true;
      shootWeapon();
    }
    if (e.button === 2) throwGrenade();
  });

  document.addEventListener("mouseup", (e) => {
    if (e.button === 0) isMouseDown = false;
  });

  document.addEventListener("contextmenu", (e) => e.preventDefault());

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function equipWeapon(weaponKey) {
  currentWeapon = weaponKey;
  const w = WEAPONS[weaponKey] || WEAPONS.RIFLE;
  document.getElementById("hud-weapon-name").textContent = w.name;
  document.getElementById("hud-weapon-name").style.background = "#" + w.color.toString(16).padStart(6, "0");
  Object.keys(gunModels).forEach(k => { gunModels[k].visible = (k === weaponKey); });
}

function calculateDamageByDistance(weapon, distance, isHead) {
  // Hvis længere væk end våbnets maks-rækkevidde -> 0 skade!
  if (distance > weapon.maxRange) return 0;

  let falloffMultiplier = 1.0;
  if (distance > weapon.effectiveRange) {
    const fadeSpan = weapon.maxRange - weapon.effectiveRange;
    const overDist = distance - weapon.effectiveRange;
    falloffMultiplier = Math.max(0.15, 1.0 - (overDist / fadeSpan) * 0.85);
  }

  const baseDmg = weapon.damage * (isHead ? weapon.headshotMult : 1.0);
  return Math.max(1, Math.round(baseDmg * falloffMultiplier));
}

function shootWeapon() {
  const w = WEAPONS[currentWeapon] || WEAPONS.RIFLE;
  const now = performance.now();
  if (now - lastShotTime < w.fireRate) return;
  lastShotTime = now;

  SFX.shoot(currentWeapon);
  gunRecoilOffset = w.recoil;
  muzzleFlashMesh.visible = true;
  setTimeout(() => { muzzleFlashMesh.visible = false; }, 45);

  const forwardDir = new THREE.Vector3();
  camera.getWorldDirection(forwardDir);
  const muzzleOrigin = playerPos.clone().add(new THREE.Vector3(0, -0.14, 0)).addScaledVector(forwardDir, 0.7);

  // Saml både vægge/kasser og spillere, så skud IKKE går igennem vægge!
  const rayTargets = [...solidMeshes];
  for (const [pid, obj] of Object.entries(remotePlayers)) {
    if (obj.mesh.visible) {
      obj.mesh.traverse(child => {
        if (child.isMesh && child.userData.hitPart) {
          child.userData.ownerId = pid;
          rayTargets.push(child);
        }
      });
    }
  }

  const damageMap = {};

  for (let i = 0; i < w.pellets; i++) {
    const spreadX = (Math.random() - 0.5) * w.spread;
    const spreadY = (Math.random() - 0.5) * w.spread;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(spreadX, spreadY), camera);
    raycaster.far = w.maxRange;

    const endPt = playerPos.clone().addScaledVector(raycaster.ray.direction, w.maxRange);
    const hits = raycaster.intersectObjects(rayTargets, false);

    if (hits.length > 0) {
      const firstHit = hits[0];
      endPt.copy(firstHit.point);

      const targetId = firstHit.object.userData.ownerId;
      if (targetId) {
        const isHead = firstHit.object.userData.hitPart === "head";
        const dmg = calculateDamageByDistance(w, firstHit.distance, isHead);
        if (dmg > 0) {
          if (!damageMap[targetId]) damageMap[targetId] = { dmg: 0, isHead: false };
          damageMap[targetId].dmg += dmg;
          if (isHead) damageMap[targetId].isHead = true;
        }
      }
    }

    const lineGeo = new THREE.BufferGeometry().setFromPoints([muzzleOrigin, endPt]);
    const lineMat = new THREE.LineBasicMaterial({ color: w.color });
    const laser = new THREE.Line(lineGeo, lineMat);
    scene.add(laser);
    setTimeout(() => scene.remove(laser), 70);
  }

  const hitIds = Object.keys(damageMap);
  if (hitIds.length > 0) {
    SFX.hit();
    const hm = document.getElementById("hitmarker");
    hm.classList.add("active");
    setTimeout(() => hm.classList.remove("active"), 110);

    for (const tid of hitIds) {
      applyDamageToPlayer(tid, damageMap[tid].dmg, damageMap[tid].isHead ? "HEADSHOT" : w.name);
    }
  }
}

// =========================================================================
// GRANATER & VÅBEN-DROPS
// =========================================================================
function throwGrenade() {
  if (grenadesLeft <= 0) return;
  grenadesLeft--;
  document.getElementById("hud-grenades").textContent = grenadesLeft;

  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x15803d, emissiveIntensity: 0.6 })
  );
  mesh.position.copy(playerPos).addScaledVector(dir, 0.8);
  scene.add(mesh);

  const velocity = dir.multiplyScalar(19);
  velocity.y += 4.8;

  activeGrenades.push({ mesh, vel: velocity, timer: 2.1 });
}

function updateGrenades(dt) {
  for (let i = activeGrenades.length - 1; i >= 0; i--) {
    const g = activeGrenades[i];
    g.timer -= dt;
    g.vel.y -= 21 * dt;
    g.mesh.position.addScaledVector(g.vel, dt);

    if (g.mesh.position.y < 0.16) {
      g.mesh.position.y = 0.16;
      g.vel.y *= -0.52;
      g.vel.x *= 0.72;
      g.vel.z *= 0.72;
    }

    if (Math.abs(g.mesh.position.x) > 35) g.vel.x *= -0.7;
    if (Math.abs(g.mesh.position.z) > 35) g.vel.z *= -0.7;

    if (g.timer <= 0) {
      explodeGrenade(g.mesh.position.clone());
      scene.remove(g.mesh);
      activeGrenades.splice(i, 1);
    }
  }
}

function explodeGrenade(pos) {
  SFX.explosion();

  const boom = new THREE.Mesh(
    new THREE.SphereGeometry(5.5, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.65 })
  );
  boom.position.copy(pos);
  scene.add(boom);
  setTimeout(() => scene.remove(boom), 230);

  for (const [pid, obj] of Object.entries(remotePlayers)) {
    if (!obj.mesh.visible) continue;
    const dist = pos.distanceTo(obj.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)));
    if (dist < 7.5) {
      const dmg = Math.round(95 * (1 - dist / 7.5));
      if (dmg > 5) {
        SFX.hit();
        applyDamageToPlayer(pid, dmg, "GRANAT");
      }
    }
  }
}

function startWeaponDropSpawner() {
  const dropTypes = ["SMG", "SHOTGUN", "SNIPER"];
  setInterval(async () => {
    if (!roomCache || roomCache.status !== "playing") return;
    const currentDrops = roomCache.drops || {};
    if (Object.keys(currentDrops).length >= 3) return;

    const freeSpots = DROP_SPOTS.filter(s => !currentDrops[s.id]);
    if (freeSpots.length === 0) return;

    const chosenSpot = freeSpots[Math.floor(Math.random() * freeSpots.length)];
    const chosenWeapon = dropTypes[Math.floor(Math.random() * dropTypes.length)];

    await update(ref(db, "shooter_rooms/" + currentRoom + "/drops"), {
      [chosenSpot.id]: chosenWeapon
    });
  }, 11000);
}

function syncDropMeshes(dropsObj) {
  const drops = dropsObj || {};
  for (const spotId of Object.keys(dropMeshes)) {
    if (!drops[spotId]) {
      scene.remove(dropMeshes[spotId]);
      delete dropMeshes[spotId];
    }
  }
  for (const [spotId, weaponType] of Object.entries(drops)) {
    if (!dropMeshes[spotId]) {
      const spot = DROP_SPOTS.find(s => s.id === spotId);
      if (!spot) continue;
      const wColor = WEAPONS[weaponType]?.color || 0xfacc15;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.7, 0.7),
        new THREE.MeshStandardMaterial({ color: wColor, emissive: wColor, emissiveIntensity: 0.5 })
      );
      box.position.set(spot.x, spot.y, spot.z);
      box.userData.weaponType = weaponType;
      scene.add(box);
      dropMeshes[spotId] = box;
    }
  }
}

async function checkDropPickup() {
  for (const [spotId, mesh] of Object.entries(dropMeshes)) {
    const dist = new THREE.Vector2(playerPos.x - mesh.position.x, playerPos.z - mesh.position.z).length();
    if (dist < 1.4 && Math.abs(playerPos.y - EYE_HEIGHT - (mesh.position.y - 0.5)) < 1.6) {
      const weaponType = mesh.userData.weaponType;
      SFX.pickup();
      equipWeapon(weaponType);

      const kb = document.getElementById("kill-banner");
      kb.textContent = `DU SAMLEDE ${WEAPONS[weaponType].name} OP!`;
      kb.classList.remove("hidden");
      setTimeout(() => kb.classList.add("hidden"), 2000);

      await update(ref(db, "shooter_rooms/" + currentRoom + "/drops"), {
        [spotId]: null
      });
      break;
    }
  }
}

// =========================================================================
// SKADE, RESPAWN & FIREBASE SYNKRONISERING
// =========================================================================
async function applyDamageToPlayer(targetId, dmg, sourceLabel) {
  if (!roomCache || !roomCache.players || !roomCache.players[targetId]) return;
  const targetData = roomCache.players[targetId];
  const currentTargetHp = targetData.hp ?? 100;
  if (currentTargetHp <= 0) return;

  const newHp = Math.max(0, currentTargetHp - dmg);
  const updates = { [`players/${targetId}/hp`]: newHp };

  if (newHp === 0) {
    const myCurrentKills = roomCache.players[myId]?.kills || 0;
    const newKills = myCurrentKills + 1;
    updates[`players/${myId}/kills`] = newKills;
    updates["lastKillMsg"] = `${myName} eliminerede ${targetData.name} (${sourceLabel})!`;

    if (newKills >= targetKills) {
      updates["status"] = "finished";
      updates["winnerId"] = myId;
    }
  }

  await update(ref(db, "shooter_rooms/" + currentRoom), updates);
}

function respawnMe() {
  isDead = true;
  isMouseDown = false;
  setTimeout(async () => {
    isDead = false;
    myHp = 100;
    grenadesLeft = 2;
    document.getElementById("hud-grenades").textContent = grenadesLeft;
    equipWeapon("RIFLE");

    const sp = SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
    playerPos.set(sp.x, EYE_HEIGHT, sp.z);
    yaw = sp.yaw;
    updateHpUI(100);

    await update(ref(db, `shooter_rooms/${currentRoom}/players/${myId}`), {
      hp: 100,
      x: playerPos.x,
      y: playerPos.y,
      z: playerPos.z
    });
  }, 1500);
}

function updateHpUI(hp) {
  document.getElementById("hp-number").textContent = hp;
  const bar = document.getElementById("hp-bar-fill");
  bar.style.width = hp + "%";
  bar.style.background = hp > 40 ? "linear-gradient(90deg, #22c55e, #4ade80)" : "#ef4444";
}

let lastKillShown = "";
let currentRoundNum = 1;

function listenToArena(code) {
  onValue(ref(db, "shooter_rooms/" + code), (snap) => {
    const data = snap.val();
    if (!data) return;
    roomCache = data;
    targetKills = data.targetKills || 10;
    const playersObj = data.players || {};

    if (data.status === "waiting") {
      const pList = Object.entries(playersObj);
      document.getElementById("lobby-player-count").textContent = pList.length;
      const listEl = document.getElementById("lobby-players-list");
      listEl.innerHTML = "";
      pList.forEach(([pid, pData]) => {
        const cObj = PLAYER_COLORS[(pData.colorIdx || 0) % PLAYER_COLORS.length];
        const chip = document.createElement("div");
        chip.className = "lobby-player-chip";
        chip.innerHTML = `<span class="chip-dot" style="background:${cObj.css};"></span><span>${pData.name}${pid === data.hostId ? " 👑" : ""}</span>`;
        listEl.appendChild(chip);
      });

      if (isHost) {
        document.getElementById("host-start-btn").classList.remove("hidden");
        document.getElementById("guest-wait-msg").classList.add("hidden");
      } else {
        document.getElementById("host-start-btn").classList.add("hidden");
        document.getElementById("guest-wait-msg").classList.remove("hidden");
      }
    }

    if (data.status === "playing") {
      playedWinSound = false;
      document.getElementById("gameover-modal").classList.add("hidden");
      mainHeader.classList.add("hidden");
      lobbyScreen.classList.add("hidden");
      waitingScreen.classList.add("hidden");
      gameContainer.classList.remove("hidden");

      init3DArena(data.currentMap);

      // Hvis værten har valgt nyt map eller startet ny runde
      if (loadedMapKey !== data.currentMap) {
        buildMapGeometry(data.currentMap);
      }
      if ((data.roundNum || 1) !== currentRoundNum) {
        currentRoundNum = data.roundNum || 1;
        isDead = false;
        myHp = 100;
        grenadesLeft = 2;
        document.getElementById("hud-grenades").textContent = 2;
        equipWeapon("RIFLE");
        const myP = playersObj[myId];
        if (myP) {
          playerPos.set(myP.x, EYE_HEIGHT, myP.z);
          yaw = myP.ry || 0;
        }
      }

      // Live Leaderboard
      const sortedPlayers = Object.entries(playersObj).sort((a, b) => (b[1].kills || 0) - (a[1].kills || 0));
      const lbEl = document.getElementById("hud-leaderboard");
      lbEl.innerHTML = "";
      sortedPlayers.forEach(([, pData]) => {
        const cObj = PLAYER_COLORS[(pData.colorIdx || 0) % PLAYER_COLORS.length];
        const pill = document.createElement("div");
        pill.className = "score-pill";
        pill.innerHTML = `<span class="chip-dot" style="background:${cObj.css};"></span><span>${pData.name}</span><strong>${pData.kills || 0}</strong>`;
        lbEl.appendChild(pill);
      });

      document.getElementById("hud-target-kills").textContent = targetKills;
      document.getElementById("hud-code").textContent = code;

      syncDropMeshes(data.drops);

      const meData = playersObj[myId];
      if (meData) {
        const serverMyHp = meData.hp ?? 100;
        if (serverMyHp < myHp) {
          SFX.hurt();
          const flash = document.getElementById("damage-flash");
          flash.classList.add("active");
          setTimeout(() => flash.classList.remove("active"), 180);
        }
        myHp = serverMyHp;
        updateHpUI(myHp);

        if (myHp <= 0 && !isDead) {
          respawnMe();
        }
      }

      for (const pid of Object.keys(remotePlayers)) {
        if (!playersObj[pid]) {
          scene.remove(remotePlayers[pid].mesh);
          delete remotePlayers[pid];
        }
      }

      for (const [pid, pData] of Object.entries(playersObj)) {
        if (pid === myId) continue;
        if (!remotePlayers[pid]) {
          const mesh = buildCharacterMesh(pData.name, pData.colorIdx || 1);
          scene.add(mesh);
          remotePlayers[pid] = {
            mesh,
            targetPos: new THREE.Vector3(pData.x || 0, (pData.y || EYE_HEIGHT) - EYE_HEIGHT, pData.z || 0),
            targetRotY: pData.ry || 0
          };
        }
        remotePlayers[pid].targetPos.set(pData.x || 0, (pData.y || EYE_HEIGHT) - EYE_HEIGHT, pData.z || 0);
        remotePlayers[pid].targetRotY = pData.ry || 0;
        remotePlayers[pid].mesh.visible = (pData.hp ?? 100) > 0;
      }

      if (data.lastKillMsg && data.lastKillMsg !== lastKillShown) {
        lastKillShown = data.lastKillMsg;
        const kb = document.getElementById("kill-banner");
        kb.textContent = data.lastKillMsg;
        kb.classList.remove("hidden");
        setTimeout(() => kb.classList.add("hidden"), 2500);
      }
    }

    if (data.status === "finished") {
      document.exitPointerLock();
      document.getElementById("pointer-lock-overlay").classList.add("hidden");
      const modal = document.getElementById("gameover-modal");
      const iWon = data.winnerId === myId;
      if (iWon && !playedWinSound) {
        playedWinSound = true;
        SFX.win();
      }

      const winnerName = playersObj[data.winnerId]?.name || "Vinderen";
      document.getElementById("gameover-title").textContent = iWon ? "DU VANDT KAMPEN! 🏆" : `${winnerName.toUpperCase()} VANDT! 💀`;

      const standingsEl = document.getElementById("gameover-score");
      standingsEl.innerHTML = "";
      const sorted = Object.entries(playersObj).sort((a, b) => (b[1].kills || 0) - (a[1].kills || 0));
      sorted.forEach(([, pData], idx) => {
        const row = document.createElement("div");
        row.className = "standing-row";
        row.innerHTML = `<span>#${idx + 1} ${pData.name}</span><span>${pData.kills || 0} kills</span>`;
        standingsEl.appendChild(row);
      });

      if (isHost) {
        document.getElementById("next-map-host-section").classList.remove("hidden");
        document.getElementById("next-map-guest-msg").classList.add("hidden");
      } else {
        document.getElementById("next-map-host-section").classList.add("hidden");
        document.getElementById("next-map-guest-msg").classList.remove("hidden");
      }

      modal.classList.remove("hidden");
    }
  });
}

function startPositionSync() {
  setInterval(() => {
    if (!roomCache || roomCache.status !== "playing" || isDead) return;
    update(ref(db, `shooter_rooms/${currentRoom}/players/${myId}`), {
      x: Number(playerPos.x.toFixed(2)),
      y: Number(playerPos.y.toFixed(2)),
      z: Number(playerPos.z.toFixed(2)),
      ry: Number(yaw.toFixed(2))
    });
  }, 60);
}

// =========================================================================
// GAME LOOP
// =========================================================================
const clock = new THREE.Clock();

function checkHorizontalCollision(nx, nz, feetY) {
  const r = 0.42;
  for (const c of colliders) {
    if (feetY >= c.maxY - 0.08) continue;
    if (feetY + EYE_HEIGHT <= c.minY) continue;
    if (nx + r > c.minX && nx - r < c.maxX && nz + r > c.minZ && nz - r < c.maxZ) {
      return true;
    }
  }
  return false;
}

function getGroundHeightUnderPlayer(px, pz, currentFeetY) {
  let highestFloor = 0;
  const r = 0.38;
  for (const c of colliders) {
    if (px + r > c.minX && px - r < c.maxX && pz + r > c.minZ && pz - r < c.maxZ) {
      if (currentFeetY >= c.maxY - 0.25 && c.maxY > highestFloor) {
        highestFloor = c.maxY;
      }
    }
  }
  return highestFloor;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const locked = document.pointerLockElement === document.getElementById("arena-canvas");

  if (locked && !isDead && isMouseDown) {
    const w = WEAPONS[currentWeapon] || WEAPONS.RIFLE;
    if (w.auto) shootWeapon();
  }

  if (!isDead && locked) {
    const speed = 10.2;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new THREE.Vector3();

    if (keys["KeyW"]) move.add(forward);
    if (keys["KeyS"]) move.sub(forward);
    if (keys["KeyD"]) move.add(right);
    if (keys["KeyA"]) move.sub(right);
    if (move.lengthSq() > 0) move.normalize();

    const feetY = playerPos.y - EYE_HEIGHT;
    const nextX = playerPos.x + move.x * speed * dt;
    const nextZ = playerPos.z + move.z * speed * dt;

    if (!checkHorizontalCollision(nextX, playerPos.z, feetY)) playerPos.x = nextX;
    if (!checkHorizontalCollision(playerPos.x, nextZ, feetY)) playerPos.z = nextZ;

    velY -= 22 * dt;
    playerPos.y += velY * dt;

    const newFeetY = playerPos.y - EYE_HEIGHT;
    const groundY = getGroundHeightUnderPlayer(playerPos.x, playerPos.z, newFeetY);

    if (newFeetY <= groundY) {
      playerPos.y = groundY + EYE_HEIGHT;
      velY = 0;
      canJump = true;
    }

    checkDropPickup();
  }

  const t = performance.now() * 0.002;
  for (const mesh of Object.values(dropMeshes)) {
    mesh.rotation.y = t;
    mesh.position.y += Math.sin(t * 2) * 0.002;
  }

  updateGrenades(dt);

  if (gunGroup) {
    gunRecoilOffset *= 0.78;
    gunGroup.position.z = -0.45 + gunRecoilOffset;
  }

  camera.position.copy(playerPos);
  const euler = new THREE.Euler(pitch, yaw, 0, "YXZ");
  camera.quaternion.setFromEuler(euler);

  for (const obj of Object.values(remotePlayers)) {
    obj.mesh.position.lerp(obj.targetPos, 0.25);
    obj.mesh.rotation.y = obj.targetRotY;
  }

  renderer.render(scene, camera);
}
