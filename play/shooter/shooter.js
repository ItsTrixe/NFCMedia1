import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue, push } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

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
// LYDEFFEKTER (Web Audio)
// =========================================================================
let audioCtx = null;
function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

const SFX = {
  shoot() {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.11);
  },
  hit() {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1100, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1600, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.06);
  },
  hurt() {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(150, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.16);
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
const KILLS_TO_WIN = 5;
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
  const code = generateRoomCode();
  currentRoom = code;
  myRole = "p1";

  await set(ref(db, "shooter_rooms/" + code), {
    status: "waiting",
    p1: { name: myName, kills: 0, hp: 100, x: -14, y: 1.7, z: -14, ry: 0 },
    p2: { name: "", kills: 0, hp: 100, x: 14, y: 1.7, z: 14, ry: Math.PI },
    lastKillMsg: ""
  });

  document.getElementById("display-room-code").textContent = code;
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
  if (snap.val().status !== "waiting") {
    errorMsg.textContent = "Arenaen er allerede fuld.";
    return;
  }

  currentRoom = code;
  myRole = "p2";

  await update(roomRef, {
    status: "playing",
    "p2/name": myName
  });

  listenToArena(code);
});

// =========================================================================
// 3D VERDEN & MULTIPLAYER SYNKRONISERING
// =========================================================================
let scene, camera, renderer;
let enemyMesh, enemyHeadMesh;
let enemyTargetPos = new THREE.Vector3(14, 0, 14);
let enemyTargetRotY = 0;
const colliders = [];

// Spiller-fysik
const playerPos = new THREE.Vector3(-14, 1.7, -14);
let velY = 0;
let canJump = true;
let yaw = 0;
let pitch = 0;
let myHp = 100;
let isDead = false;
const keys = {};

function init3DArena() {
  if (gameStarted) return;
  gameStarted = true;

  const canvas = document.getElementById("arena-canvas");
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x161b26);
  scene.fog = new THREE.Fog(0x161b26, 18, 65);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;

  // Lys
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
  dirLight.position.set(18, 30, 15);
  dirLight.castShadow = true;
  scene.add(dirLight);

  // Gulv (40x40 arena med gittermønster)
  const floorGeo = new THREE.PlaneGeometry(44, 44);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x262d3d, roughness: 0.8 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const gridHelper = new THREE.GridHelper(44, 22, 0x3b82f6, 0x1f2937);
  gridHelper.position.y = 0.01;
  scene.add(gridHelper);

  // Byg kasser & vægge (med kollision!)
  function addBox(x, y, z, w, h, d, color = 0x475569) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    colliders.push({
      minX: x - w / 2, maxX: x + w / 2,
      minY: y - h / 2, maxY: y + h / 2,
      minZ: z - d / 2, maxZ: z + d / 2
    });
  }

  // Ydervægge
  addBox(0, 3, -22, 44, 6, 1, 0x334155);
  addBox(0, 3,  22, 44, 6, 1, 0x334155);
  addBox(-22, 3, 0, 1, 6, 44, 0x334155);
  addBox( 22, 3, 0, 1, 6, 44, 0x334155);

  // Midter-tårn / cover
  addBox(0, 1.5, 0, 4, 3, 4, 0xfacc15);
  // Symmetriske dækkasser på banen
  addBox(-8, 1.1, -6, 3, 2.2, 3, 0x3b82f6);
  addBox( 8, 1.1,  6, 3, 2.2, 3, 0xef4444);
  addBox(-8, 1.1,  8, 4, 2.2, 2, 0x64748b);
  addBox( 8, 1.1, -8, 4, 2.2, 2, 0x64748b);
  addBox(0, 0.7, -12, 5, 1.4, 2, 0x475569);
  addBox(0, 0.7,  12, 5, 1.4, 2, 0x475569);

  // Våben i hånden (First Person Viewmodel)
  const gunGroup = new THREE.Group();
  const gunBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.14, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.7, roughness: 0.2 })
  );
  const gunBarrel = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.06, 0.25),
    new THREE.MeshStandardMaterial({ color: 0xfacc15 })
  );
  gunBarrel.position.set(0, 0.03, -0.32);
  gunGroup.add(gunBody, gunBarrel);
  gunGroup.position.set(0.28, -0.24, -0.45);
  camera.add(gunGroup);
  scene.add(camera);

  // Modstanderens 3D-figur (Krop + Hoved til hit-detection)
  const enemyGroup = new THREE.Group();
  const bodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.35, 0.55),
    new THREE.MeshStandardMaterial({ color: myRole === "p1" ? 0xef4444 : 0x3b82f6 })
  );
  bodyMesh.position.y = 0.75;
  bodyMesh.userData.hitPart = "body";

  enemyHeadMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xfde047 })
  );
  enemyHeadMesh.position.y = 1.72;
  enemyHeadMesh.userData.hitPart = "head";

  enemyGroup.add(bodyMesh, enemyHeadMesh);
  scene.add(enemyGroup);
  enemyMesh = enemyGroup;

  // Startpositioner
  if (myRole === "p1") {
    playerPos.set(-16, 1.7, -16);
    yaw = -Math.PI * 0.75;
  } else {
    playerPos.set(16, 1.7, 16);
    yaw = Math.PI * 0.25;
  }

  setupControls(canvas);
  animate();
  startPositionSync();
}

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
      velY = 8.2;
      canJump = false;
    }
  });
  document.addEventListener("keyup", (e) => { keys[e.code] = false; });

  // SKYD VED KLIK
  document.addEventListener("mousedown", (e) => {
    if (document.pointerLockElement !== canvas || e.button !== 0 || isDead) return;
    shootWeapon();
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function shootWeapon() {
  SFX.shoot();

  // Raycast fra midten af skærmen
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

  // Tegn hurtigt gult laserspor
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const startPt = playerPos.clone().add(new THREE.Vector3(0, -0.15, 0)).addScaledVector(dir, 0.6);
  const endPt = playerPos.clone().addScaledVector(dir, 45);

  // Tjek om vi rammer modstanderen
  const hits = raycaster.intersectObjects(enemyMesh.children, true);
  if (hits.length > 0) {
    const hitObj = hits[0].object;
    const isHeadshot = hitObj.userData.hitPart === "head";
    const dmg = isHeadshot ? 50 : 25;
    endPt.copy(hits[0].point);

    SFX.hit();
    const hm = document.getElementById("hitmarker");
    hm.classList.add("active");
    setTimeout(() => hm.classList.remove("active"), 130);

    applyDamageToOpponent(dmg, isHeadshot);
  }

  const lineGeo = new THREE.BufferGeometry().setFromPoints([startPt, endPt]);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xfacc15 });
  const laser = new THREE.Line(lineGeo, lineMat);
  scene.add(laser);
  setTimeout(() => scene.remove(laser), 75);
}

async function applyDamageToOpponent(dmg, isHeadshot) {
  if (!roomCache) return;
  const oppRole = myRole === "p1" ? "p2" : "p1";
  const currentOppHp = roomCache[oppRole].hp ?? 100;
  if (currentOppHp <= 0) return;

  const newHp = Math.max(0, currentOppHp - dmg);
  const updates = { [`${oppRole}/hp`]: newHp };

  if (newHp === 0) {
    const newKills = (roomCache[myRole].kills || 0) + 1;
    updates[`${myRole}/kills`] = newKills;
    updates["lastKillMsg"] = `${myName} eliminerede ${roomCache[oppRole].name}${isHeadshot ? " (HEADSHOT!)" : ""}!`;

    if (newKills >= KILLS_TO_WIN) {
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
    if (myRole === "p1") {
      playerPos.set(-16, 1.7, -16);
    } else {
      playerPos.set(16, 1.7, 16);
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
  document.getElementById("hp-text").textContent = hp;
  const bar = document.getElementById("hp-bar-fill");
  bar.style.width = hp + "%";
  bar.style.background = hp > 40 ? "linear-gradient(90deg, #22c55e, #4ade80)" : "#ef4444";
}

// =========================================================================
// FIREBASE SYNKRONISERING
// =========================================================================
let lastKillShown = "";

function listenToArena(code) {
  onValue(ref(db, "shooter_rooms/" + code), (snap) => {
    const data = snap.val();
    if (!data) return;
    roomCache = data;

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
      document.getElementById("hud-code").textContent = code;

      // Tjek mit eget HP (om jeg er blevet ramt!)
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

      // Opdater modstanderens målposition
      const oppRole = myRole === "p1" ? "p2" : "p1";
      const opp = data[oppRole];
      if (opp) {
        enemyTargetPos.set(opp.x || 0, (opp.y || 1.7) - 1.7, opp.z || 0);
        enemyTargetRotY = opp.ry || 0;
        if (enemyMesh) enemyMesh.visible = (opp.hp ?? 100) > 0;
      }

      // Kill-besked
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
  }, 65);
}

// =========================================================================
// GAME LOOP (Bevægelse & Rendering)
// =========================================================================
const clock = new THREE.Clock();

function checkCollision(nx, nz) {
  const r = 0.45;
  for (const c of colliders) {
    if (nx + r > c.minX && nx - r < c.maxX && nz + r > c.minZ && nz - r < c.maxZ) {
      if (playerPos.y - 1.6 < c.maxY - 0.1) return true;
    }
  }
  return false;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (!isDead && document.pointerLockElement === document.getElementById("arena-canvas")) {
    const speed = 9.5;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new THREE.Vector3();

    if (keys["KeyW"]) move.add(forward);
    if (keys["KeyS"]) move.sub(forward);
    if (keys["KeyD"]) move.add(right);
    if (keys["KeyA"]) move.sub(right);
    if (move.lengthSq() > 0) move.normalize();

    const nextX = playerPos.x + move.x * speed * dt;
    const nextZ = playerPos.z + move.z * speed * dt;

    if (!checkCollision(nextX, playerPos.z)) playerPos.x = nextX;
    if (!checkCollision(playerPos.x, nextZ)) playerPos.z = nextZ;

    // Tyngdekraft & hop
    velY -= 22 * dt;
    playerPos.y += velY * dt;
    if (playerPos.y <= 1.7) {
      playerPos.y = 1.7;
      velY = 0;
      canJump = true;
    }
  }

  // Opdater kamera
  camera.position.copy(playerPos);
  const euler = new THREE.Euler(pitch, yaw, 0, "YXZ");
  camera.quaternion.setFromEuler(euler);

  // Glidende bevægelse på modstanderen
  if (enemyMesh) {
    enemyMesh.position.lerp(enemyTargetPos, 0.25);
    enemyMesh.rotation.y = enemyTargetRotY;
  }

  renderer.render(scene, camera);
}
