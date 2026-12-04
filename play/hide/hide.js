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
const myId = "sc_" + Math.random().toString(36).substring(2, 9);
let myName = "";
let roomCode = "";
let currentRoom = null;
let soundEnabled = true;

const PLAYER_COLORS = ["#3b82f6", "#ef4444", "#22c55e", "#facc15", "#a855f7", "#ec4899"];
const MAP_NAMES = { PLAZA: "Bytorvet", BAZAR: "Bazar", PARK: "Skovpark" };

const TASK_LIST = [
  { id: "t0", name: "Hack Dataterminal", x: -16, z: -16 },
  { id: "t1", name: "Kopier Adgangskort", x: 16, z: -16 },
  { id: "t2", name: "Afbryd Overvågning", x: -16, z: 16 },
  { id: "t3", name: "Upload Filer", x: 16, z: 16 }
];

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
    const maps = ["PLAZA", "BAZAR", "PARK"];
    mapChoice = maps[Math.floor(Math.random() * maps.length)];
  }
  const roundTime = Number(document.getElementById("setting-time").value) || 150;

  roomCode = generateCode();

  await set(ref(db, `hideRooms/${roomCode}`), {
    status: "waiting",
    hostId: myId,
    settings: { map: mapChoice, roundTime },
    players: {
      [myId]: {
        id: myId,
        name: myName,
        color: PLAYER_COLORS[0],
        role: "spy",
        x: 0,
        z: 0,
        rotY: 0,
        caught: false
      }
    }
  });

  onDisconnect(ref(db, `hideRooms/${roomCode}/players/${myId}`)).remove();

  document.getElementById("display-room-code").textContent = roomCode;
  document.getElementById("waiting-settings-info").textContent =
    `${MAP_NAMES[mapChoice] || mapChoice} · ${Math.floor(roundTime / 60)}:${String(roundTime % 60).padStart(2, "0")} min`;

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

  const roomRef = ref(db, `hideRooms/${inputCode}`);
  const snap = await get(roomRef);

  if (!snap.exists()) {
    errorEl.textContent = "Lobbyen findes ikke. Tjek koden.";
    return;
  }

  const data = snap.val();
  if (data.status !== "waiting") {
    errorEl.textContent = "Spillet er allerede i gang.";
    return;
  }

  const existingPlayers = data.players ? Object.values(data.players) : [];
  if (existingPlayers.length >= 6) {
    errorEl.textContent = "Lobbyen er fuld (maks 6 spillere).";
    return;
  }

  roomCode = inputCode;
  const color = PLAYER_COLORS[existingPlayers.length % PLAYER_COLORS.length];

  await update(ref(db, `hideRooms/${roomCode}/players/${myId}`), {
    id: myId,
    name: myName,
    color,
    role: "spy",
    x: (Math.random() - 0.5) * 18,
    z: (Math.random() - 0.5) * 18,
    rotY: 0,
    caught: false
  });

  onDisconnect(ref(db, `hideRooms/${roomCode}/players/${myId}`)).remove();

  document.getElementById("display-room-code").textContent = roomCode;
  const mapChoice = data.settings?.map || "PLAZA";
  const roundTime = data.settings?.roundTime || 150;
  document.getElementById("waiting-settings-info").textContent =
    `${MAP_NAMES[mapChoice] || mapChoice} · ${Math.floor(roundTime / 60)}:${String(roundTime % 60).padStart(2, "0")} min`;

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
// 4. REALTIME LOBBY & SPIL-SYNKRONISERING
// =========================================================================
let gameStarted = false;

function listenToRoom(code) {
  onValue(ref(db, `hideRooms/${code}`), (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      if (gameStarted) location.href = "index.html";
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
          hintEl.textContent = `Klar! ${playersList.length} spillere i lobbyen — tryk Start runde!`;
        } else {
          startBtn.disabled = true;
          hintEl.textContent = "Venter på mindst 2 spillere...";
        }
      } else {
        startBtn.classList.add("hidden");
        hintEl.textContent = `Venter på at hosten starter spillet (${playersList.length} spillere klar)...`;
      }
    }

    if (data.status === "playing" && !gameStarted) {
      gameStarted = true;
      showScreen(gameScreen);
      init3DGame(data);
    }

    if (gameStarted) {
      syncGameState(data);
    }
  });
}

document.getElementById("start-match-btn").addEventListener("click", async () => {
  if (!currentRoom || currentRoom.hostId !== myId) return;
  const playersList = Object.values(currentRoom.players || {});
  if (playersList.length < 2) return;

  const hunterIndex = Math.floor(Math.random() * playersList.length);
  const updates = {
    status: "playing",
    startTime: Date.now(),
    hunterShots: 3,
    tasks: {
      t0: { done: false },
      t1: { done: false },
      t2: { done: false },
      t3: { done: false }
    }
  };

  playersList.forEach((p, idx) => {
    const isHunter = idx === hunterIndex;
    updates[`players/${p.id}/role`] = isHunter ? "hunter" : "spy";
    updates[`players/${p.id}/caught`] = false;
    updates[`players/${p.id}/x`] = (Math.random() - 0.5) * 24;
    updates[`players/${p.id}/z`] = (Math.random() - 0.5) * 24;
  });

  await update(ref(db, `hideRooms/${roomCode}`), updates);
});

document.getElementById("leave-game-btn").addEventListener("click", async () => {
  if (roomCode) {
    await remove(ref(db, `hideRooms/${roomCode}/players/${myId}`));
  }
  location.href = "index.html";
});

document.getElementById("sound-toggle-btn").addEventListener("click", (e) => {
  soundEnabled = !soundEnabled;
  e.target.textContent = soundEnabled ? "🔊" : "🔇";
});

// =========================================================================
// 5. 3D SHADOW CROWD (TOP-DOWN OVERVÅGNINGS-JÆGER + SPION TASKS)
// =========================================================================
let scene, camera, renderer;
let myRole = "spy";
let myPos = new THREE.Vector3(0, 0, 0);
let myRotY = 0;
let keys = {};
let remoteMeshes = {};
let npcList = [];
let taskMeshes = [];
let taskProgress = 0;
let radarCooldown = 0;
let radarActiveTimer = 0;
let lastSyncTime = 0;
let roundEnded = false;

let camTarget = new THREE.Vector3(0, 0, 0);
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function createPersonMesh(shirtColor = 0x38bdf8) {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 1.35, 14),
    new THREE.MeshStandardMaterial({ color: shirtColor })
  );
  body.position.y = 0.85;
  group.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xfcd5b5 })
  );
  head.position.y = 1.85;
  group.add(head);

  return group;
}

function init3DGame(data) {
  const me = data.players[myId];
  myRole = me.role || "spy";
  myPos.set(me.x || 0, 0, me.z || 0);

  const roleBadge = document.getElementById("role-badge-pill");
  const controlsBar = document.getElementById("controls-hint-bar");
  const radarBox = document.getElementById("hunter-radar-box");

  if (myRole === "hunter") {
    roleBadge.className = "role-badge-pill hunter";
    roleBadge.textContent = "🎯 DU ER JÆGER (TOP-DOWN OVERVÅGNING)";
    controlsBar.innerHTML = "<strong>WASD</strong> Flyt kamera  ·  <strong>VENSTRE KLIK</strong> Skyd mistænkt  ·  <strong>Q</strong> Radar";
    radarBox.classList.remove("hidden");
  } else {
    roleBadge.className = "role-badge-pill spy";
    roleBadge.textContent = "🎭 DU ER SPION (LØS TASKS)";
    controlsBar.innerHTML = "<strong>WASD</strong> Gå som NPC  ·  <strong>Hold E</strong> Løs task ved station";
    radarBox.classList.add("hidden");
  }

  const canvas = document.getElementById("game-canvas");
  scene = new THREE.Scene();

  const mapType = data.settings?.map || "PLAZA";
  const skyColor = mapType === "BAZAR" ? 0x92400e : mapType === "PARK" ? 0x064e3b : 0x0f172a;
  const groundColor = mapType === "BAZAR" ? 0xf59e0b : mapType === "PARK" ? 0x16a34a : 0x334155;

  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.Fog(skyColor, 26, 75);

  camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 140);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.2));
  const dir = new THREE.DirectionalLight(0xffffff, 0.95);
  dir.position.set(16, 36, 14);
  scene.add(dir);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(56, 56),
    new THREE.MeshStandardMaterial({ color: groundColor })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const propMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  [[-8, -8], [8, -8], [-8, 8], [8, 8], [0, 0]].forEach(([px, pz]) => {
    const prop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 2.8), propMat);
    prop.position.set(px, 1.1, pz);
    scene.add(prop);
  });

  // De 4 Task-stationer
  TASK_LIST.forEach((t, idx) => {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 0.25, 20),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8 })
    );
    base.position.y = 0.12;
    group.add(base);

    const terminal = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.9, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x60a5fa, emissive: 0x2563eb })
    );
    terminal.position.y = 1.0;
    group.add(terminal);

    group.position.set(t.x, 0, t.z);
    group.userData = { index: idx, id: t.id, name: t.name, x: t.x, z: t.z, done: false, base, terminal };
    scene.add(group);
    taskMeshes.push(group);
  });

  // 34 NPC'er (nogle går til tasks, andre går rundt)
  const crowdColor = 0x38bdf8;
  for (let i = 0; i < 34; i++) {
    const npc = createPersonMesh(crowdColor);
    npc.position.set((Math.random() - 0.5) * 44, 0, (Math.random() - 0.5) * 44);
    npc.userData = { isNpc: true, mesh: npc };
    scene.add(npc);
    npcList.push({
      mesh: npc,
      targetX: (Math.random() - 0.5) * 44,
      targetZ: (Math.random() - 0.5) * 44,
      waitTimer: Math.random() * 3
    });
  }

  // Kun spioner har en fysisk figur på banen — jægeren sidder i top-down overvågningskamera!
  if (myRole === "spy") {
    const myMesh = createPersonMesh(crowdColor);
    myMesh.position.copy(myPos);
    scene.add(myMesh);
    remoteMeshes[myId] = myMesh;
  } else {
    canvas.style.cursor = "crosshair";
  }

  // Jægerens klik-skud fra top-down view
  canvas.addEventListener("pointerdown", (e) => {
    if (myRole !== "hunter" || roundEnded || !currentRoom) return;
    if (e.button !== 0) return;

    const shotsLeft = currentRoom.hunterShots ?? 3;
    if (shotsLeft <= 0) return;

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const targets = [];
    Object.entries(remoteMeshes).forEach(([pid, mesh]) => {
      if (mesh.visible) {
        mesh.children.forEach((child) => {
          child.userData = { playerId: pid };
          targets.push(child);
        });
      }
    });
    npcList.forEach((npc) => {
      npc.mesh.children.forEach((child) => {
        child.userData = { isNpc: true, npcMesh: npc.mesh };
        targets.push(child);
      });
    });

    const hits = raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const hitData = hits[0].object.userData;
      if (hitData.playerId) {
        update(ref(db, `hideRooms/${roomCode}/players/${hitData.playerId}`), { caught: true });
        showEventBanner("🎯 TRÆFFER! Du afslørede en spion!");
      } else if (hitData.isNpc) {
        hitData.npcMesh.visible = false;
        const newShots = Math.max(0, shotsLeft - 1);
        update(ref(db, `hideRooms/${roomCode}`), { hunterShots: newShots });
        showEventBanner(`❌ FORBI! Det var en uskyldig borger (${newShots} skud tilbage)`);
      }
    }
  });

  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "KeyQ" && myRole === "hunter" && radarCooldown <= 0) {
      radarCooldown = 16;
      radarActiveTimer = 3.5;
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

    if (!roundEnded) {
      updateWorld(dt, now);
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}

function showEventBanner(text) {
  const el = document.getElementById("event-banner");
  if (!el) return;
  el.textContent = text;
  el.classList.remove("hidden");
  clearTimeout(el._hideTimer);
  el._hideTimer = setTimeout(() => el.classList.add("hidden"), 3000);
}

function updateWorld(dt, now) {
  let moveX = 0;
  let moveZ = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) moveZ -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) moveZ += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) moveX -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) moveX += 1;

  if (myRole === "hunter") {
    // Top-down overvågningskamera for Jægeren
    const camSpeed = 18;
    if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ);
      camTarget.x = THREE.MathUtils.clamp(camTarget.x + (moveX / len) * camSpeed * dt, -20, 20);
      camTarget.z = THREE.MathUtils.clamp(camTarget.z + (moveZ / len) * camSpeed * dt, -20, 20);
    }
    camera.position.set(camTarget.x, 26, camTarget.z + 11);
    camera.lookAt(camTarget.x, 0, camTarget.z);

    if (radarCooldown > 0) radarCooldown = Math.max(0, radarCooldown - dt);
    if (radarActiveTimer > 0) radarActiveTimer = Math.max(0, radarActiveTimer - dt);
    document.getElementById("radar-status-text").textContent =
      radarCooldown > 0 ? `RADAR (${Math.ceil(radarCooldown)}s)` : "RADAR KLAR [Q]";
  } else {
    // Spion bevægelse & Tasks
    const meData = currentRoom?.players?.[myId];
    const isCaught = meData?.caught;
    const speed = isCaught ? 14 : 4.5;

    if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ);
      myPos.x = THREE.MathUtils.clamp(myPos.x + (moveX / len) * speed * dt, -26, 26);
      myPos.z = THREE.MathUtils.clamp(myPos.z + (moveZ / len) * speed * dt, -26, 26);
      myRotY = Math.atan2(moveX, moveZ);
    }

    const myMesh = remoteMeshes[myId];
    if (myMesh) {
      myMesh.visible = !isCaught;
      myMesh.position.copy(myPos);
      myMesh.rotation.y = myRotY;
    }

    camera.position.set(myPos.x, isCaught ? 22 : 9.5, myPos.z + 11);
    camera.lookAt(myPos.x, 1.0, myPos.z);

    const promptEl = document.getElementById("action-prompt");
    const promptText = document.getElementById("action-prompt-text");
    const hackFill = document.getElementById("hack-bar-fill");

    if (!isCaught) {
      let nearTask = null;
      taskMeshes.forEach((tm) => {
        if (!tm.userData.done && Math.hypot(myPos.x - tm.userData.x, myPos.z - tm.userData.z) < 2.6) {
          nearTask = tm;
        }
      });

      if (nearTask) {
        promptEl.classList.remove("hidden");
        promptText.textContent = `Hold [E]: ${nearTask.userData.name}`;
        if (keys["KeyE"]) {
          taskProgress += dt * 32;
          hackFill.style.width = `${Math.min(100, taskProgress)}%`;
          if (taskProgress >= 100) {
            taskProgress = 0;
            nearTask.userData.done = true;
            update(ref(db, `hideRooms/${roomCode}/tasks/${nearTask.userData.id}`), { done: true });
          }
        } else {
          taskProgress = Math.max(0, taskProgress - dt * 20);
          hackFill.style.width = `${taskProgress}%`;
        }
      } else {
        promptEl.classList.add("hidden");
        taskProgress = 0;
      }
    } else {
      promptEl.classList.add("hidden");
    }

    if (now - lastSyncTime > 85) {
      lastSyncTime = now;
      update(ref(db, `hideRooms/${roomCode}/players/${myId}`), {
        x: Number(myPos.x.toFixed(2)),
        z: Number(myPos.z.toFixed(2)),
        rotY: Number(myRotY.toFixed(2))
      });
    }
  }

  // NPC'er går rundt og stopper nogle gange ved task-stationer for at blende ind
  npcList.forEach((npc) => {
    if (!npc.mesh.visible) return;
    if (npc.waitTimer > 0) {
      npc.waitTimer -= dt;
      return;
    }
    const dx = npc.targetX - npc.mesh.position.x;
    const dz = npc.targetZ - npc.mesh.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.6) {
      if (Math.random() < 0.35) {
        const t = TASK_LIST[Math.floor(Math.random() * TASK_LIST.length)];
        npc.targetX = t.x + (Math.random() - 0.5) * 2.5;
        npc.targetZ = t.z + (Math.random() - 0.5) * 2.5;
      } else {
        npc.targetX = (Math.random() - 0.5) * 44;
        npc.targetZ = (Math.random() - 0.5) * 44;
      }
      npc.waitTimer = 1.2 + Math.random() * 3;
    } else {
      npc.mesh.position.x += (dx / dist) * 4.4 * dt;
      npc.mesh.position.z += (dz / dist) * 4.4 * dt;
      npc.mesh.rotation.y = Math.atan2(dx, dz);
    }
  });
}

function syncGameState(data) {
  if (!scene) return;
  const players = Object.values(data.players || {});
  const crowdColor = 0x38bdf8;

  players.forEach((p) => {
    if (p.role === "hunter") return;
    if (p.id === myId) {
      if (p.caught) {
        document.getElementById("spectator-banner").classList.remove("hidden");
      }
      return;
    }
    let mesh = remoteMeshes[p.id];
    if (!mesh) {
      mesh = createPersonMesh(crowdColor);
      scene.add(mesh);
      remoteMeshes[p.id] = mesh;
    }
    mesh.visible = !p.caught;
    mesh.position.set(p.x || 0, 0, p.z || 0);
    mesh.rotation.y = p.rotY || 0;

    const bodyMesh = mesh.children[0];
    if (bodyMesh) {
      bodyMesh.material.color.setHex(radarActiveTimer > 0 ? 0xfacc15 : crowdColor);
    }
  });

  const tasksObj = data.tasks || {};
  let doneCount = 0;
  TASK_LIST.forEach((t, idx) => {
    if (tasksObj[t.id]?.done) {
      doneCount++;
      const tm = taskMeshes[idx];
      if (tm && !tm.userData.doneVisual) {
        tm.userData.doneVisual = true;
        tm.userData.done = true;
        tm.userData.base.material.color.setHex(0x22c55e);
        tm.userData.terminal.material.color.setHex(0x4ade80);
      }
    }
  });

  const activeSpies = players.filter((p) => p.role === "spy" && !p.caught);
  const roundTime = data.settings?.roundTime || 150;
  const elapsed = Math.floor((Date.now() - (data.startTime || Date.now())) / 1000);
  const remainingSec = Math.max(0, roundTime - elapsed);
  const shotsLeft = data.hunterShots ?? 3;

  document.getElementById("hud-timer").textContent =
    `${String(Math.floor(remainingSec / 60)).padStart(2, "0")}:${String(remainingSec % 60).padStart(2, "0")}`;
  document.getElementById("hud-terminals").textContent = `Tasks: ${doneCount}/4`;
  document.getElementById("hud-spies-left").textContent =
    myRole === "hunter" ? `Spioner fri: ${activeSpies.length} · Skud: ${shotsLeft}` : `Spioner fri: ${activeSpies.length}`;

  if (!roundEnded) {
    if (doneCount >= 4) {
      endShadowCrowdRound("SPIONERNE VANDT!", "Alle 4 tasks blev fuldført!", players);
    } else if (activeSpies.length === 0) {
      endShadowCrowdRound("JÆGEREN VANDT!", "Alle spioner blev afsløret!", players);
    } else if (shotsLeft <= 0) {
      endShadowCrowdRound("SPIONERNE VANDT!", "Jægeren løb tør for skud!", players);
    } else if (remainingSec <= 0) {
      endShadowCrowdRound("JÆGEREN VANDT!", "Tiden løb ud før alle tasks var løst!", players);
    }
  }
}

function endShadowCrowdRound(title, subtitle, players) {
  roundEnded = true;
  document.getElementById("winner-title").textContent = title;
  document.getElementById("winner-subtitle").textContent = subtitle;

  const standings = document.getElementById("final-standings");
  standings.innerHTML = "";
  players.forEach((p) => {
    const row = document.createElement("div");
    row.className = "standing-row";
    row.innerHTML = `<span>${p.name}</span><span>${p.role === "hunter" ? "🎯 Jæger" : p.caught ? "❌ Afsløret" : "🎭 Fri spion"}</span>`;
    standings.appendChild(row);
  });

  document.getElementById("gameover-modal").classList.remove("hidden");
}
