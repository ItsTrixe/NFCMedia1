import * as THREE from "three";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue, onDisconnect, remove } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// =========================================================================
// 1. FIREBASE KONFIGURATION
// =========================================================================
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
// 2. TILSTAND & DOM ELEMENTER
// =========================================================================
const myId = "fps_" + Math.random().toString(36).substring(2, 9);
let myName = "";
let roomCode = "";
let currentRoom = null;
let soundEnabled = true;

const PLAYER_COLORS = ["#3b82f6", "#ef4444", "#22c55e", "#facc15", "#a855f7", "#ec4899"];
const MAP_LABELS = { CYBER: "CYBER ARENA", DESERT: "ØRKEN FORT", FOREST: "SKOVBASE" };

const lobbyScreen = document.getElementById("lobby-screen");
const waitingScreen = document.getElementById("waiting-screen");
const gameScreen = document.getElementById("game-screen");
const errorEl = document.getElementById("lobby-error");

function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
  return code;
}

function showScreen(el) {
  [lobbyScreen, waitingScreen, gameScreen].forEach((s) => s.classList.add("hidden"));
  el.classList.remove("hidden");
  const header = document.getElementById("site-header");
  if (header) header.classList.toggle("hidden", el === gameScreen);
}

// =========================================================================
// 3. LOBBY: OPRET, JOIN & KOPIER KODE
// =========================================================================
document.getElementById("create-btn").addEventListener("click", async () => {
  errorEl.textContent = "";
  myName = document.getElementById("player-name").value.trim() || "Spiller 1";
  let mapChoice = document.getElementById("setting-map").value;
  if (mapChoice === "RANDOM") {
    const maps = ["CYBER", "DESERT", "FOREST"];
    mapChoice = maps[Math.floor(Math.random() * maps.length)];
  }
  const killGoal = Number(document.getElementById("setting-kills").value) || 10;

  roomCode = generateCode();

  await set(ref(db, `shooterRooms/${roomCode}`), {
    status: "waiting",
    hostId: myId,
    settings: { map: mapChoice, killGoal },
    players: {
      [myId]: {
        id: myId,
        name: myName,
        color: PLAYER_COLORS[0],
        x: 0,
        y: 1.7,
        z: 0,
        yaw: 0,
        hp: 100,
        kills: 0,
        deaths: 0
      }
    }
  });

  onDisconnect(ref(db, `shooterRooms/${roomCode}/players/${myId}`)).remove();

  document.getElementById("display-room-code").textContent = roomCode;
  document.getElementById("waiting-settings-info").textContent =
    `${MAP_LABELS[mapChoice] || mapChoice} · Først til ${killGoal} kills`;

  showScreen(waitingScreen);
  listenToRoom(roomCode);
});

document.getElementById("join-btn").addEventListener("click", async () => {
  errorEl.textContent = "";
  myName = document.getElementById("player-name").value.trim() || "Spiller 2";
  const inputCode = document.getElementById("room-code-input").value.trim().toUpperCase();

  if (inputCode.length !== 4) {
    errorEl.textContent = "Indtast en gyldig 4-tegns kode.";
    return;
  }

  const roomRef = ref(db, `shooterRooms/${inputCode}`);
  const snap = await get(roomRef);

  if (!snap.exists()) {
    errorEl.textContent = "Lobbyen findes ikke. Tjek koden.";
    return;
  }

  const data = snap.val();
  const existingPlayers = data.players ? Object.values(data.players) : [];
  if (existingPlayers.length >= 6) {
    errorEl.textContent = "Lobbyen er fuld (maks 6 spillere).";
    return;
  }

  roomCode = inputCode;
  const color = PLAYER_COLORS[existingPlayers.length % PLAYER_COLORS.length];

  await update(ref(db, `shooterRooms/${roomCode}/players/${myId}`), {
    id: myId,
    name: myName,
    color,
    x: (Math.random() - 0.5) * 20,
    y: 1.7,
    z: (Math.random() - 0.5) * 20,
    yaw: 0,
    hp: 100,
    kills: 0,
    deaths: 0
  });

  onDisconnect(ref(db, `shooterRooms/${roomCode}/players/${myId}`)).remove();

  document.getElementById("display-room-code").textContent = roomCode;
  const mapChoice = data.settings?.map || "CYBER";
  const killGoal = data.settings?.killGoal || 10;
  document.getElementById("waiting-settings-info").textContent =
    `${MAP_LABELS[mapChoice] || mapChoice} · Først til ${killGoal} kills`;

  showScreen(waitingScreen);
  listenToRoom(roomCode);
});

document.getElementById("copy-link-btn").addEventListener("click", () => {
  const displayedCode = document.getElementById("display-room-code").textContent.trim();
  const codeToCopy = displayedCode && displayedCode !== "----" ? displayedCode : roomCode;
  navigator.clipboard.writeText(codeToCopy);
  document.getElementById("copy-feedback").textContent = `Koden ${codeToCopy} er kopieret!`;
});

// =========================================================================
// 4. REALTIME LOBBY & KAMP-SYNKRONISERING
// =========================================================================
let matchStarted = false;
let lastHitId = "";

function listenToRoom(code) {
  onValue(ref(db, `shooterRooms/${code}`), (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      if (matchStarted) location.href = "index.html";
      return;
    }
    currentRoom = data;

    const playersList = data.players ? Object.values(data.players) : [];

    if (data.status === "waiting") {
      const listEl = document.getElementById("waiting-players-list");
      listEl.innerHTML = "";
      playersList.forEach((p) => {
        const chip = document.createElement("div");
        chip.className = "waiting-player-chip";
        chip.innerHTML = `<span class="color-dot" style="background:${p.color || "#facc15"};"></span>${p.name}${p.id === data.hostId ? " 👑" : ""}`;
        listEl.appendChild(chip);
      });

      const startBtn = document.getElementById("start-match-btn");
      const hintEl = document.getElementById("waiting-hint");

      if (data.hostId === myId) {
        startBtn.classList.remove("hidden");
        if (playersList.length >= 2) {
          startBtn.disabled = false;
          hintEl.textContent = `Klar! ${playersList.length} spillere i lobbyen — tryk Start kamp!`;
        } else {
          startBtn.disabled = true;
          hintEl.textContent = "Venter på mindst 2 spillere...";
        }
      } else {
        startBtn.classList.add("hidden");
        hintEl.textContent = `Venter på at hosten starter kampen (${playersList.length} spillere klar)...`;
      }
    }

    if (data.status === "playing" && !matchStarted) {
      matchStarted = true;
      showScreen(gameScreen);
      initFPSArena(data);
    }

    if (matchStarted) {
      syncFPSState(data, playersList);
    }
  });
}

document.getElementById("start-match-btn").addEventListener("click", async () => {
  if (!currentRoom || currentRoom.hostId !== myId) return;
  await update(ref(db, `shooterRooms/${roomCode}`), { status: "playing" });
});

document.getElementById("leave-game-btn").addEventListener("click", async () => {
  if (roomCode) {
    await remove(ref(db, `shooterRooms/${roomCode}/players/${myId}`));
  }
  location.href = "index.html";
});

document.getElementById("sound-toggle-btn").addEventListener("click", (e) => {
  soundEnabled = !soundEnabled;
  e.target.textContent = soundEnabled ? "🔊" : "🔇";
});

// =========================================================================
// 5. 3D FPS ARENA MOTOR (THREE.JS + POINTER LOCK)
// =========================================================================
let scene, camera, renderer;
let playerPos = new THREE.Vector3(0, 1.7, 0);
let velocityY = 0;
let isGrounded = true;
let yaw = 0;
let pitch = 0;
let keys = {};
let isLocked = false;
let isDead = false;
let myHp = 100;
let currentWeapon = 0;
let lastShotTime = 0;
let lastSyncTime = 0;
let matchOver = false;
let remotePlayers = {};
let colliders = [];

const WEAPONS = [
  { name: "PULSE RIFLE", damage: 24, cooldown: 160 },
  { name: "PLASMA SHOTGUN", damage: 55, cooldown: 650 },
  { name: "RAIL SNIPER", damage: 100, cooldown: 1050 }
];

const SPAWN_POINTS = [
  [-18, -18], [18, -18], [-18, 18], [18, 18], [0, -22], [0, 22]
];

function createEnemyMesh(hexColor) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: hexColor });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.55), mat);
  torso.position.y = 1.05;
  torso.userData.isHitbox = true;
  group.add(torso);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfcd5b5 })
  );
  head.position.y = 1.98;
  head.userData.isHitbox = true;
  head.userData.isHead = true;
  group.add(head);

  return group;
}

function initFPSArena(data) {
  const mapType = data.settings?.map || "CYBER";
  const killGoal = data.settings?.killGoal || 10;

  document.getElementById("hud-goal-label").textContent = `FØRST TIL ${killGoal} KILLS`;
  document.getElementById("hud-map-label").textContent = MAP_LABELS[mapType] || mapType;
  document.getElementById("hud-room-label").textContent = roomCode;

  const canvas = document.getElementById("game-canvas");
  scene = new THREE.Scene();

  const skyHex = mapType === "DESERT" ? 0xd97706 : mapType === "FOREST" ? 0x065f46 : 0x0f172a;
  const floorHex = mapType === "DESERT" ? 0xfbbf24 : mapType === "FOREST" ? 0x15803d : 0x1e293b;
  const wallHex = mapType === "DESERT" ? 0x92400e : mapType === "FOREST" ? 0x14532d : 0x3b82f6;

  scene.background = new THREE.Color(skyHex);
  scene.fog = new THREE.Fog(skyHex, 15, 75);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 120);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.1));
  const dir = new THREE.DirectionalLight(0xffffff, 0.9);
  dir.position.set(14, 30, 12);
  scene.add(dir);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 54),
    new THREE.MeshStandardMaterial({ color: floorHex })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Ydervægge og dækningsblokke i arenaen
  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex });
  const blocks = [
    [0, 2, -27, 54, 4, 1],
    [0, 2, 27, 54, 4, 1],
    [-27, 2, 0, 1, 4, 54],
    [27, 2, 0, 1, 4, 54],
    [-9, 1.5, -9, 3.5, 3, 3.5],
    [9, 1.5, -9, 3.5, 3, 3.5],
    [-9, 1.5, 9, 3.5, 3, 3.5],
    [9, 1.5, 9, 3.5, 3, 3.5],
    [0, 1.2, 0, 4.5, 2.4, 4.5]
  ];
  blocks.forEach(([x, y, z, w, h, d]) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    colliders.push({ minX: x - w / 2 - 0.5, maxX: x + w / 2 + 0.5, minZ: z - d / 2 - 0.5, maxZ: z + d / 2 + 0.5 });
  });

  respawnMe();

  const lockOverlay = document.getElementById("lock-overlay");
  document.getElementById("resume-lock-btn").addEventListener("click", () => {
    canvas.requestPointerLock();
  });

  document.addEventListener("pointerlockchange", () => {
    isLocked = document.pointerLockElement === canvas;
    lockOverlay.classList.toggle("hidden", isLocked || matchOver);
  });

  document.addEventListener("mousemove", (e) => {
    if (!isLocked || isDead || matchOver) return;
    yaw -= e.movementX * 0.0022;
    pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0022, -Math.PI / 2.2, Math.PI / 2.2);
  });

  document.addEventListener("mousedown", (e) => {
    if (!isLocked || isDead || matchOver || e.button !== 0) return;
    shootWeapon();
  });

  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "Digit1") selectWeapon(0);
    if (e.code === "Digit2") selectWeapon(1);
    if (e.code === "Digit3") selectWeapon(2);
    if (e.code === "Space" && isGrounded && !isDead) {
      velocityY = 7.5;
      isGrounded = false;
    }
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  let prevTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - prevTime) / 1000, 0.1);
    prevTime = now;

    if (!matchOver) {
      updateFPSMovement(dt, now);
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}

function selectWeapon(idx) {
  currentWeapon = idx;
  document.querySelectorAll(".weapon-slot").forEach((el, i) => {
    el.classList.toggle("active", i === idx);
  });
}

function respawnMe() {
  const sp = SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
  playerPos.set(sp[0], 1.7, sp[1]);
  velocityY = 0;
  myHp = 100;
  isDead = false;
  document.getElementById("death-banner").classList.add("hidden");
  updateHpHud(100);
  update(ref(db, `shooterRooms/${roomCode}/players/${myId}`), {
    x: playerPos.x,
    y: playerPos.y,
    z: playerPos.z,
    hp: 100
  });
}

function updateHpHud(hp) {
  document.getElementById("hp-value").textContent = Math.max(0, hp);
  document.getElementById("hp-bar-fill").style.width = `${Math.max(0, hp)}%`;
}

function shootWeapon() {
  const now = performance.now();
  const w = WEAPONS[currentWeapon];
  if (now - lastShotTime < w.cooldown) return;
  lastShotTime = now;

  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0, 0), camera);

  const hitTargets = [];
  Object.entries(remotePlayers).forEach(([pid, entry]) => {
    if (entry.mesh.visible) {
      entry.mesh.children.forEach((child) => {
        child.userData.targetId = pid;
        hitTargets.push(child);
      });
    }
  });

  const hits = ray.intersectObjects(hitTargets, false);
  if (hits.length > 0) {
    const hitObj = hits[0].object;
    const targetId = hitObj.userData.targetId;
    const dmg = hitObj.userData.isHead ? Math.round(w.damage * 1.5) : w.damage;

    const hm = document.getElementById("hitmarker");
    hm.classList.remove("hidden");
    setTimeout(() => hm.classList.add("hidden"), 140);

    update(ref(db, `shooterRooms/${roomCode}/lastHit`), {
      id: myId + "_" + Date.now(),
      shooterId: myId,
      shooterName: myName,
      targetId,
      damage: dmg
    });
  }
}

function updateFPSMovement(dt, now) {
  if (!isDead) {
    const speed = keys["ShiftLeft"] ? 10.5 : 6.8;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

    const move = new THREE.Vector3();
    if (keys["KeyW"]) move.add(forward);
    if (keys["KeyS"]) move.sub(forward);
    if (keys["KeyD"]) move.add(right);
    if (keys["KeyA"]) move.sub(right);

    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed * dt);
      const nextX = playerPos.x + move.x;
      const nextZ = playerPos.z + move.z;

      const blockedX = colliders.some((c) => nextX > c.minX && nextX < c.maxX && playerPos.z > c.minZ && playerPos.z < c.maxZ);
      const blockedZ = colliders.some((c) => playerPos.x > c.minX && playerPos.x < c.maxX && nextZ > c.minZ && nextZ < c.maxZ);

      if (!blockedX) playerPos.x = nextX;
      if (!blockedZ) playerPos.z = nextZ;
    }

    velocityY -= 19 * dt;
    playerPos.y += velocityY * dt;
    if (playerPos.y <= 1.7) {
      playerPos.y = 1.7;
      velocityY = 0;
      isGrounded = true;
    }
  }

  camera.position.copy(playerPos);
  const euler = new THREE.Euler(pitch, yaw, 0, "YXZ");
  camera.quaternion.setFromEuler(euler);

  if (now - lastSyncTime > 75 && !isDead) {
    lastSyncTime = now;
    update(ref(db, `shooterRooms/${roomCode}/players/${myId}`), {
      x: Number(playerPos.x.toFixed(2)),
      y: Number(playerPos.y.toFixed(2)),
      z: Number(playerPos.z.toFixed(2)),
      yaw: Number(yaw.toFixed(2))
    });
  }
}

function syncFPSState(data, playersList) {
  if (!scene) return;
  const killGoal = data.settings?.killGoal || 10;

  // Live leaderboard
  const lb = document.getElementById("live-leaderboard");
  lb.innerHTML = "";
  [...playersList].sort((a, b) => (b.kills || 0) - (a.kills || 0)).forEach((p) => {
    const row = document.createElement("div");
    row.className = "lb-row";
    row.innerHTML = `<span class="color-dot" style="background:${p.color || "#facc15"};"></span>${p.name}: <strong>${p.kills || 0}</strong>`;
    lb.appendChild(row);

    if (!matchOver && (p.kills || 0) >= killGoal) {
      matchOver = true;
      if (document.pointerLockElement) document.exitPointerLock();
      document.getElementById("lock-overlay").classList.add("hidden");
      document.getElementById("winner-title").textContent = `🏆 ${p.name.toUpperCase()} VANDT!`;

      const standings = document.getElementById("final-standings");
      standings.innerHTML = "";
      [...playersList].sort((a, b) => (b.kills || 0) - (a.kills || 0)).forEach((sp, i) => {
        const sRow = document.createElement("div");
        sRow.className = "standing-row";
        sRow.innerHTML = `<span>#${i + 1} ${sp.name}</span><span>${sp.kills || 0} kills</span>`;
        standings.appendChild(sRow);
      });
      document.getElementById("gameover-modal").classList.remove("hidden");
    }
  });

  // Opdater modstandernes 3D-modeller
  playersList.forEach((p) => {
    if (p.id === myId) return;
    let entry = remotePlayers[p.id];
    if (!entry) {
      const mesh = createEnemyMesh(p.color || "#ef4444");
      scene.add(mesh);
      entry = { mesh };
      remotePlayers[p.id] = entry;
    }
    entry.mesh.visible = (p.hp ?? 100) > 0;
    entry.mesh.position.set(p.x || 0, (p.y || 1.7) - 1.7, p.z || 0);
    entry.mesh.rotation.y = p.yaw || 0;
  });

  // Håndter skade når jeg bliver ramt
  const hit = data.lastHit;
  if (hit && hit.id !== lastHitId) {
    lastHitId = hit.id;
    if (hit.targetId === myId && !isDead) {
      myHp = Math.max(0, myHp - (hit.damage || 25));
      updateHpHud(myHp);

      const flash = document.getElementById("hit-flash");
      flash.classList.remove("hidden");
      setTimeout(() => flash.classList.add("hidden"), 180);

      update(ref(db, `shooterRooms/${roomCode}/players/${myId}`), { hp: myHp });

      if (myHp <= 0) {
        isDead = true;
        const killer = data.players?.[hit.shooterId];
        if (killer) {
          update(ref(db, `shooterRooms/${roomCode}/players/${hit.shooterId}`), {
            kills: (killer.kills || 0) + 1
          });
        }
        document.getElementById("death-killer-text").textContent = `Elimineret af ${hit.shooterName || "modstander"}`;
        document.getElementById("death-banner").classList.remove("hidden");

        let cd = 3;
        document.getElementById("respawn-countdown").textContent = cd;
        const timer = setInterval(() => {
          cd--;
          document.getElementById("respawn-countdown").textContent = Math.max(1, cd);
          if (cd <= 0) {
            clearInterval(timer);
            respawnMe();
          }
        }, 1000);
      }
    }
  }
}
