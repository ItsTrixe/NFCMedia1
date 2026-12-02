import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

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
// VÅBEN-DATA & KONFIGURATION
// =========================================================================
const WEAPONS = {
  RIFLE: {
    name: "ASSAULT RIFLE",
    damage: 22,
    headshotMult: 1.8,
    fireRate: 210, // ms mellem skud
    pellets: 1,
    spread: 0.008,
    color: 0xfacc15,
    barrelColor: 0xfacc15
  },
  SMG: {
    name: "RAPID SMG",
    damage: 14,
    headshotMult: 1.5,
    fireRate: 105,
    pellets: 1,
    spread: 0.024,
    color: 0x38bdf8,
    barrelColor: 0x38bdf8
  },
  SHOTGUN: {
    name: "HEAVY SHOTGUN",
    damage: 15, // pr. hagl (5 hagl = op til 75 skade!)
    headshotMult: 1.4,
    fireRate: 780,
    pellets: 5,
    spread: 0.075,
    color: 0xf97316,
    barrelColor: 0xf97316
  },
  SNIPER: {
    name: "RAIL SNIPER",
    damage: 75, // 100+ ved headshot!
    headshotMult: 2.0,
    fireRate: 1100,
    pellets: 1,
    spread: 0.001,
    color: 0xa855f7,
    barrelColor: 0xa855f7
  }
};

// 4 faste spawn-spots på mappet (maks 2 aktive drops ad gangen!)
const DROP_SPOTS = [
  { id: "spot0", x: 0,   y: 2.5, z: 0 },    // Oven på midtertårnet!
  { id: "spot1", x: -12, y: 1.2, z: 12 },
  { id: "spot2", x: 12,  y: 1.2, z: -12 },
  { id: "spot3", x: 0,   y: 1.2, z: -16 }
];

// =========================================================================
// LYDEFFEKTER (Web Audio)
// =========================================================================
let audioCtx = null;
function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

const SFX = {
  shoot(type = "RIFLE") {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type === "SNIPER" ? "sawtooth" : (type === "SHOTGUN" ? "square" : "triangle");
    const startFreq = type === "SNIPER" ? 880 : (type === "SHOTGUN" ? 240 : 480);
    osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(75, ctx.currentTime + 0.13);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.13);
  },
  hit() {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1200, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1750, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.06);
  },
  pickup() {
    const ctx = getAudio();
    [440, 660, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, ctx.currentTime + i * 0.06);
      gain.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.06 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.06);
      osc.stop(ctx.currentTime + i * 0.06 + 0.14);
    });
  },
  explosion() {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(28, ctx.currentTime + 0.45);
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  },
  hurt() {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(150, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.16);
  }
};

// =========================================================================
// LOBBY LOGIK
// =========================================================================
let targetKills = 5;
let currentRoom = null;
let myRole = null;
let myName = "";
let roomCache = null;
let gameStarted = false;

const lobbyScreen   = document.getElementById("lobby-screen");
const waitingScreen = document.getElementById("waiting-screen");
const gameContainer = document.getElementById("game-container");
const mainHeader    = document.getElementById("main-header");
const errorMsg      = document.getElementById("lobby-error");

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
  return code;
}

document.getElementById("create-btn").addEventListener("click", async () => {
  try { getAudio(); } catch (e) {}
  myName = document.getElementById("player-name").value.trim() || "Spiller 1";
  targetKills = Number(document.getElementById("setting-kills").value) || 5;
  const code = generateRoomCode();
  currentRoom = code;
  myRole = "p1";

  await set(ref(db, "shooter_rooms/" + code), {
    status: "waiting",
    targetKills: targetKills,
    p1: { name: myName, kills: 0, hp: 100, x: -16, y: 1.7, z: -16, ry: 0, weapon: "RIFLE" },
    p2: { name: "", kills: 0, hp: 100, x: 16, y: 1.7, z: 16, ry: Math.PI, weapon: "RIFLE" },
    drops: {},
    lastKillMsg: ""
  });

  document.getElementById("display-room-code").textContent = code;
  document.getElementById("waiting-rules-info").textContent = `Regler: Først til ${targetKills} kills`;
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
  myName = document.getElementById("player-name").value.trim() || "Spiller 2";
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
  if (data.status !== "waiting") {
    errorMsg.textContent = "Arenaen er allerede fuld.";
    return;
  }

  currentRoom = code;
  myRole = "p2";
  targetKills = data.targetKills || 5;

  await update(roomRef, {
    status: "playing",
    "p2/name": myName
  });

  listenToArena(code);
});

// =========================================================================
// 3D VERDEN, DETALJERET MAP, KARAKTER & VÅBEN
// =========================================================================
let scene, camera, renderer;
let enemyMesh, gunGroup, gunBarrelMesh, muzzleFlashMesh;
let enemyTargetPos = new THREE.Vector3(16, 0, 16);
let enemyTargetRotY = 0;

const colliders = [];
const dropMeshes = {};
const activeGrenades = [];

// Spiller-tilstand
const EYE_HEIGHT = 1.7;
const playerPos = new THREE.Vector3(-16, EYE_HEIGHT, -16);
let velY = 0;
let canJump = true;
let yaw = 0;
let pitch = 0;
let myHp = 100;
let isDead = false;
let currentWeapon = "RIFLE";
let lastShotTime = 0;
let grenadesLeft = 2;
let gunRecoilOffset = 0;
const keys = {};

function createFloorTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1e2430";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#2d3748";
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.fillStyle = "#252c3b";
  ctx.fillRect(8, 8, 116, 116);
  ctx.fillRect(132, 132, 116, 116);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function init3DArena() {
  if (gameStarted) return;
  gameStarted = true;

  const canvas = document.getElementById("arena-canvas");
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f141f);
  scene.fog = new THREE.Fog(0x0f141f, 22, 75);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 120);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;

  // Belysning
  const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.95);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(22, 36, 18);
  dirLight.castShadow = true;
  scene.add(dirLight);

  // Detaljeret arena-gulv
  const floorMat = new THREE.MeshStandardMaterial({ map: createFloorTexture(), roughness: 0.75 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Byg kasser, platforme & vægge med fuld 3D-kollision (så man kan stå på dem!)
  function addBox(x, y, z, w, h, d, color = 0x475569, accentColor = null) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    if (accentColor) {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.06, 0.12, d + 0.06),
        new THREE.MeshBasicMaterial({ color: accentColor })
      );
      trim.position.set(x, y + h / 2 - 0.05, z);
      scene.add(trim);
    }

    colliders.push({
      minX: x - w / 2, maxX: x + w / 2,
      minY: y - h / 2, maxY: y + h / 2,
      minZ: z - d / 2, maxZ: z + d / 2
    });
  }

  // Ydervægge med neon-top
  addBox(0, 3.5, -24, 48, 7, 1, 0x1e293b, 0x3b82f6);
  addBox(0, 3.5,  24, 48, 7, 1, 0x1e293b, 0xef4444);
  addBox(-24, 3.5, 0, 1, 7, 48, 0x1e293b, 0x64748b);
  addBox( 24, 3.5, 0, 1, 7, 48, 0x1e293b, 0x64748b);

  // Midtertårn i 2 trin (trappe op til sniper/weapon-drop!)
  addBox(0, 0.9, 0, 5.5, 1.8, 5.5, 0x334155, 0xfacc15);
  addBox(0, 0.45, -3.6, 2.4, 0.9, 1.8, 0x475569); // Trappetrin nord
  addBox(0, 0.45,  3.6, 2.4, 0.9, 1.8, 0x475569); // Trappetrin syd

  // Dækkasser og platforme man kan hoppe op på (højde 1.0 - 1.2)
  addBox(-9, 0.6, -7, 3.2, 1.2, 3.2, 0x2563eb, 0x60a5fa);
  addBox( 9, 0.6,  7, 3.2, 1.2, 3.2, 0xdc2626, 0xf87171);

  // Høje søjler til cover
  addBox(-9, 2.0,  9, 2.2, 4.0, 2.2, 0x334155, 0x94a3b8);
  addBox( 9, 2.0, -9, 2.2, 4.0, 2.2, 0x334155, 0x94a3b8);

  // Side-bunkere
  addBox(-15, 0.65, 2, 2.5, 1.3, 5.0, 0x475569);
  addBox( 15, 0.65, -2, 2.5, 1.3, 5.0, 0x475569);

  // =========================================================================
  // DETALJERET FIRST-PERSON VÅBEN (Viewmodel + Muzzle Flash)
  // =========================================================================
  gunGroup = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.75, roughness: 0.25 });
  const gripMat   = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.8 });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.48), darkMetal);
  const stock    = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.22), gripMat);
  stock.position.set(0, -0.02, 0.28);

  const mag      = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.11), gripMat);
  mag.position.set(0, -0.12, -0.04);
  mag.rotation.x = 0.2;

  const scope    = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 12), darkMetal);
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0, 0.09, -0.02);

  gunBarrelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.026, 0.34, 12),
    new THREE.MeshStandardMaterial({ color: WEAPONS.RIFLE.barrelColor, metalness: 0.6, roughness: 0.2 })
  );
  gunBarrelMesh.rotation.x = Math.PI / 2;
  gunBarrelMesh.position.set(0, 0.02, -0.36);

  muzzleFlashMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  muzzleFlashMesh.position.set(0, 0.02, -0.56);
  muzzleFlashMesh.visible = false;

  gunGroup.add(receiver, stock, mag, scope, gunBarrelMesh, muzzleFlashMesh);
  gunGroup.position.set(0.28, -0.25, -0.45);
  camera.add(gunGroup);
  scene.add(camera);

  // =========================================================================
  // DETALJERET 3D-KARAKTER TIL MODSTANDEREN
  // =========================================================================
  enemyMesh = buildCharacterMesh(myRole === "p1" ? 0xef4444 : 0x3b82f6);
  scene.add(enemyMesh);

  // Startpositioner
  if (myRole === "p1") {
    playerPos.set(-18, EYE_HEIGHT, -18);
    yaw = -Math.PI * 0.75;
  } else {
    playerPos.set(18, EYE_HEIGHT, 18);
    yaw = Math.PI * 0.25;
  }

  setupControls(canvas);
  animate();
  startPositionSync();
  if (myRole === "p1") startWeaponDropSpawner();
}

function buildCharacterMesh(teamColor) {
  const group = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.4, metalness: 0.2 });
  const darkMat  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 });

  // Ben
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.26), darkMat);
  leftLeg.position.set(-0.18, 0.36, 0);
  leftLeg.userData.hitPart = "body";

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.26), darkMat);
  rightLeg.position.set(0.18, 0.36, 0);
  rightLeg.userData.hitPart = "body";

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.38), armorMat);
  torso.position.set(0, 1.1, 0);
  torso.userData.hitPart = "body";

  // Arme
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.65, 0.22), armorMat);
  leftArm.position.set(-0.46, 1.12, -0.1);
  leftArm.rotation.x = 0.4;
  leftArm.userData.hitPart = "body";

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.65, 0.22), armorMat);
  rightArm.position.set(0.46, 1.12, -0.15);
  rightArm.rotation.x = 0.7;
  rightArm.userData.hitPart = "body";

  // Hoved + Visir (Headshot-hitbox)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), armorMat);
  head.position.set(0, 1.74, 0);
  head.userData.hitPart = "head";

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), visorMat);
  visor.position.set(0, 1.76, -0.21);
  visor.userData.hitPart = "head";

  // Våben i hånden
  const enemyGun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.65), darkMat);
  enemyGun.position.set(0.42, 1.15, -0.45);

  group.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, visor, enemyGun);
  return group;
}

// =========================================================================
// STYRING, SKUD & GRANATER
// =========================================================================
function setupControls(canvas) {
  const lockOverlay = document.getElementById("pointer-lock-overlay");
  document.getElementById("start-lock-btn").addEventListener("click", () => {
    canvas.requestPointerLock();
  });

  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === canvas) {
      lockOverlay.classList.add("hidden");
    } else if (!roomCache || roomCache.status === "playing") {
      lockOverlay.classList.remove("hidden");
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
      velY = 8.4;
      canJump = false;
    }
    if (e.code === "KeyG" && document.pointerLockElement === canvas && !isDead) {
      throwGrenade();
    }
  });
  document.addEventListener("keyup", (e) => { keys[e.code] = false; });

  document.addEventListener("mousedown", (e) => {
    if (document.pointerLockElement !== canvas || isDead) return;
    if (e.button === 0) shootWeapon();
    if (e.button === 2) throwGrenade();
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
  if (gunBarrelMesh) gunBarrelMesh.material.color.setHex(w.barrelColor);
}

function shootWeapon() {
  const w = WEAPONS[currentWeapon] || WEAPONS.RIFLE;
  const now = performance.now();
  if (now - lastShotTime < w.fireRate) return;
  lastShotTime = now;

  SFX.shoot(currentWeapon);
  gunRecoilOffset = 0.09;
  muzzleFlashMesh.visible = true;
  setTimeout(() => { muzzleFlashMesh.visible = false; }, 55);

  let totalDamageDealt = 0;
  let anyHeadshot = false;

  const forwardDir = new THREE.Vector3();
  camera.getWorldDirection(forwardDir);
  const muzzleOrigin = playerPos.clone().add(new THREE.Vector3(0, -0.14, 0)).addScaledVector(forwardDir, 0.7);

  for (let i = 0; i < w.pellets; i++) {
    const spreadX = (Math.random() - 0.5) * w.spread;
    const spreadY = (Math.random() - 0.5) * w.spread;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(spreadX, spreadY), camera);

    const endPt = playerPos.clone().addScaledVector(raycaster.ray.direction, 55);
    const hits = raycaster.intersectObjects(enemyMesh.children, true);

    if (hits.length > 0 && enemyMesh.visible) {
      const isHead = hits[0].object.userData.hitPart === "head";
      const dmg = Math.round(w.damage * (isHead ? w.headshotMult : 1));
      totalDamageDealt += dmg;
      if (isHead) anyHeadshot = true;
      endPt.copy(hits[0].point);
    }

    // Synligt 3D-skudspor
    const lineGeo = new THREE.BufferGeometry().setFromPoints([muzzleOrigin, endPt]);
    const lineMat = new THREE.LineBasicMaterial({ color: w.color });
    const laser = new THREE.Line(lineGeo, lineMat);
    scene.add(laser);
    setTimeout(() => scene.remove(laser), 75);
  }

  if (totalDamageDealt > 0) {
    SFX.hit();
    const hm = document.getElementById("hitmarker");
    hm.classList.add("active");
    setTimeout(() => hm.classList.remove("active"), 130);
    applyDamageToOpponent(totalDamageDealt, anyHeadshot ? "HEADSHOT" : w.name);
  }
}

// =========================================================================
// GRANATER
// =========================================================================
function throwGrenade() {
  if (grenadesLeft <= 0) return;
  grenadesLeft--;
  document.getElementById("hud-grenades").textContent = grenadesLeft;

  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x15803d, emissiveIntensity: 0.5 })
  );
  mesh.position.copy(playerPos).addScaledVector(dir, 0.8);
  scene.add(mesh);

  const velocity = dir.multiplyScalar(17);
  velocity.y += 4.5;

  activeGrenades.push({
    mesh,
    vel: velocity,
    timer: 2.1
  });
}

function updateGrenades(dt) {
  for (let i = activeGrenades.length - 1; i >= 0; i--) {
    const g = activeGrenades[i];
    g.timer -= dt;
    g.vel.y -= 20 * dt;

    g.mesh.position.addScaledVector(g.vel, dt);

    // Bounce på gulvet
    if (g.mesh.position.y < 0.16) {
      g.mesh.position.y = 0.16;
      g.vel.y *= -0.5;
      g.vel.x *= 0.7;
      g.vel.z *= 0.7;
    }

    // Bounce på ydervægge
    if (Math.abs(g.mesh.position.x) > 23) g.vel.x *= -0.7;
    if (Math.abs(g.mesh.position.z) > 23) g.vel.z *= -0.7;

    if (g.timer <= 0) {
      explodeGrenade(g.mesh.position.clone());
      scene.remove(g.mesh);
      activeGrenades.splice(i, 1);
    }
  }
}

function explodeGrenade(pos) {
  SFX.explosion();

  // Visuel eksplosionskugle
  const boom = new THREE.Mesh(
    new THREE.SphereGeometry(4.5, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.65 })
  );
  boom.position.copy(pos);
  scene.add(boom);
  setTimeout(() => scene.remove(boom), 220);

  // Tjek om modstanderen er inden for eksplosionsradius (6 meter)
  if (enemyMesh && enemyMesh.visible) {
    const dist = pos.distanceTo(enemyMesh.position.clone().add(new THREE.Vector3(0, 1, 0)));
    if (dist < 6.5) {
      const dmg = Math.round(90 * (1 - dist / 6.5));
      if (dmg > 5) {
        SFX.hit();
        applyDamageToOpponent(dmg, "GRANAT");
      }
    }
  }
}

// =========================================================================
// VÅBEN-DROPS PÅ MAPPET (Maks 2 ad gangen!)
// =========================================================================
function startWeaponDropSpawner() {
  const dropTypes = ["SMG", "SHOTGUN", "SNIPER"];
  setInterval(async () => {
    if (!roomCache || roomCache.status !== "playing") return;
    const currentDrops = roomCache.drops || {};
    const activeKeys = Object.keys(currentDrops);

    // Maks 2 drops på banen på samme tid, så hele mappet ikke bliver fyldt!
    if (activeKeys.length >= 2) return;

    const freeSpots = DROP_SPOTS.filter(s => !currentDrops[s.id]);
    if (freeSpots.length === 0) return;

    const chosenSpot = freeSpots[Math.floor(Math.random() * freeSpots.length)];
    const chosenWeapon = dropTypes[Math.floor(Math.random() * dropTypes.length)];

    await update(ref(db, "shooter_rooms/" + currentRoom + "/drops"), {
      [chosenSpot.id]: chosenWeapon
    });
  }, 13000);
}

function syncDropMeshes(dropsObj) {
  const drops = dropsObj || {};
  // Fjern opsamlede kasser
  for (const spotId of Object.keys(dropMeshes)) {
    if (!drops[spotId]) {
      scene.remove(dropMeshes[spotId]);
      delete dropMeshes[spotId];
    }
  }
  // Tilføj nye kasser
  for (const [spotId, weaponType] of Object.entries(drops)) {
    if (!dropMeshes[spotId]) {
      const spot = DROP_SPOTS.find(s => s.id === spotId);
      if (!spot) continue;
      const wColor = WEAPONS[weaponType]?.color || 0xfacc15;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.65, 0.65),
        new THREE.MeshStandardMaterial({ color: wColor, emissive: wColor, emissiveIntensity: 0.45 })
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
    if (dist < 1.35 && Math.abs(playerPos.y - EYE_HEIGHT - (mesh.position.y - 0.5)) < 1.5) {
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
async function applyDamageToOpponent(dmg, sourceLabel) {
  if (!roomCache) return;
  const oppRole = myRole === "p1" ? "p2" : "p1";
  const currentOppHp = roomCache[oppRole].hp ?? 100;
  if (currentOppHp <= 0) return;

  const newHp = Math.max(0, currentOppHp - dmg);
  const updates = { [`${oppRole}/hp`]: newHp };

  if (newHp === 0) {
    const newKills = (roomCache[myRole].kills || 0) + 1;
    updates[`${myRole}/kills`] = newKills;
    updates["lastKillMsg"] = `${myName} eliminerede ${roomCache[oppRole].name} (${sourceLabel})!`;

    if (newKills >= targetKills) {
      updates["status"] = "finished";
      updates["winner"] = myRole;
    }
  }

  await update(ref(db, "shooter_rooms/" + currentRoom), updates);
}

function respawnMe() {
  isDead = true;
  setTimeout(async () => {
    isDead = false;
    myHp = 100;
    grenadesLeft = 2;
    document.getElementById("hud-grenades").textContent = grenadesLeft;
    equipWeapon("RIFLE");

    if (myRole === "p1") {
      playerPos.set(-18, EYE_HEIGHT, -18);
    } else {
      playerPos.set(18, EYE_HEIGHT, 18);
    }
    updateHpUI(100);
    await update(ref(db, "shooter_rooms/" + currentRoom + "/" + myRole), {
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

function listenToArena(code) {
  onValue(ref(db, "shooter_rooms/" + code), (snap) => {
    const data = snap.val();
    if (!data) return;
    roomCache = data;
    targetKills = data.targetKills || 5;

    if (data.status === "playing" || data.status === "finished") {
      mainHeader.classList.add("hidden");
      lobbyScreen.classList.add("hidden");
      waitingScreen.classList.add("hidden");
      gameContainer.classList.remove("hidden");
      init3DArena();

      document.getElementById("hud-p1-name").textContent = data.p1.name;
      document.getElementById("hud-p1-kills").textContent = data.p1.kills || 0;
      document.getElementById("hud-p2-name").textContent = data.p2.name;
      document.getElementById("hud-p2-kills").textContent = data.p2.kills || 0;
      document.getElementById("hud-target-kills").textContent = targetKills;
      document.getElementById("hud-code").textContent = code;

      syncDropMeshes(data.drops);

      const serverMyHp = data[myRole].hp ?? 100;
      if (serverMyHp < myHp) {
        SFX.hurt();
        const flash = document.getElementById("damage-flash");
        flash.classList.add("active");
        setTimeout(() => flash.classList.remove("active"), 180);
      }
      myHp = serverMyHp;
      updateHpUI(myHp);

      if (myHp <= 0 && !isDead && data.status === "playing") {
        respawnMe();
      }

      const oppRole = myRole === "p1" ? "p2" : "p1";
      const opp = data[oppRole];
      if (opp) {
        enemyTargetPos.set(opp.x || 0, (opp.y || EYE_HEIGHT) - EYE_HEIGHT, opp.z || 0);
        enemyTargetRotY = opp.ry || 0;
        if (enemyMesh) enemyMesh.visible = (opp.hp ?? 100) > 0;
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
      const iWon = data.winner === myRole;
      document.getElementById("gameover-title").textContent = iWon ? "DU VANDT KAMPEN! 🏆" : "DU TABTE KAMPEN! 💀";
      document.getElementById("gameover-score").textContent =
        `${data.p1.name}: ${data.p1.kills}  —  ${data.p2.name}: ${data.p2.kills}`;
      modal.classList.remove("hidden");
    }
  });
}

function startPositionSync() {
  setInterval(() => {
    if (!roomCache || roomCache.status !== "playing" || isDead) return;
    update(ref(db, "shooter_rooms/" + currentRoom + "/" + myRole), {
      x: Number(playerPos.x.toFixed(2)),
      y: Number(playerPos.y.toFixed(2)),
      z: Number(playerPos.z.toFixed(2)),
      ry: Number(yaw.toFixed(2))
    });
  }, 60);
}

// =========================================================================
// GAME LOOP: ÆGTE 3D-KOLLISION (STÅ PÅ KASSER) + BEVÆGELSE
// =========================================================================
const clock = new THREE.Clock();

function checkHorizontalCollision(nx, nz, feetY) {
  const r = 0.42;
  for (const c of colliders) {
    // Ignorer kasser, som spillerens fødder allerede står oven på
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

  if (!isDead && document.pointerLockElement === document.getElementById("arena-canvas")) {
    const speed = 9.8;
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

    // Tyngdekraft & landing oven på kasser/gulv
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

  // Roter våbendrops på banen
  const t = performance.now() * 0.002;
  for (const mesh of Object.values(dropMeshes)) {
    mesh.rotation.y = t;
    mesh.position.y += Math.sin(t * 2) * 0.002;
  }

  updateGrenades(dt);

  // Våben-rekyl tilbage til normal
  if (gunGroup) {
    gunRecoilOffset *= 0.8;
    gunGroup.position.z = -0.45 + gunRecoilOffset;
  }

  camera.position.copy(playerPos);
  const euler = new THREE.Euler(pitch, yaw, 0, "YXZ");
  camera.quaternion.setFromEuler(euler);

  if (enemyMesh) {
    enemyMesh.position.lerp(enemyTargetPos, 0.25);
    enemyMesh.rotation.y = enemyTargetRotY;
  }

  renderer.render(scene, camera);
}
