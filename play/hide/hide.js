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
let isHost = false;
let currentRoom = null;
let soundEnabled = true;

const PLAYER_COLORS = ["#3b82f6", "#ef4444", "#22c55e", "#facc15", "#a855f7", "#ec4899"];
const MAP_NAMES = { PLAZA: "Bytorvet", BAZAR: "Bazar", PARK: "Skovpark" };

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
// 3. LOBBY: OPRET, JOIN & KOPIER KODE (FIXED!)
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
  isHost = true;

  const roomRef = ref(db, `hideRooms/${roomCode}`);
  await set(roomRef, {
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
        caught: false,
        hacks: 0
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
  isHost = false;
  const color = PLAYER_COLORS[existingPlayers.length % PLAYER_COLORS.length];

  await update(ref(db, `hideRooms/${roomCode}/players/${myId}`), {
    id: myId,
    name: myName,
    color,
    role: "spy",
    x: (Math.random() - 0.5) * 16,
    z: (Math.random() - 0.5) * 16,
    rotY: 0,
    caught: false,
    hacks: 0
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

// Kopierer ALTID den præcise kode der vises på skærmen!
document.getElementById("copy-link-btn").addEventListener("click", () => {
  const displayedCode = document.getElementById("display-room-code").textContent.trim();
  const codeToCopy = displayedCode && displayedCode !== "----" ? displayedCode : roomCode;
  navigator.clipboard.writeText(codeToCopy);
  document.getElementById("copy-feedback").textContent = `Koden ${codeToCopy} er kopieret!`;
});

// =========================================================================
// 4. REALTIME LOBBY-SYNKRONISERING (LÅSER START-KNAP OP VED >= 2 SPILLERE)
// =========================================================================
let gameStarted = false;

function listenToRoom(code) {
  const roomRef = ref(db, `hideRooms/${code}`);
  onValue(roomRef, (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      if (gameStarted) location.href = "index.html";
      return;
    }
    currentRoom = data;

    const playersList = data.players ? Object.values(data.players) : [];

    // Opdater venterum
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

    // Start 3D spillet når status skifter til playing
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

// Host starter runden
document.getElementById("start-match-btn").addEventListener("click", async () => {
  if (!currentRoom || currentRoom.hostId !== myId) return;
  const playersList = Object.values(currentRoom.players || {});
  if (playersList.length < 2) return;

  // Vælg 1 tilfældig jæger, resten er spioner
  const hunterIndex = Math.floor(Math.random() * playersList.length);
  const updates = {
    status: "playing",
    startTime: Date.now(),
    terminals: {
      t0: { hacked: false, progress: 0 },
      t1: { hacked: false, progress: 0 },
      t2: { hacked: false, progress: 0 },
      t3: { hacked: false, progress: 0 }
    }
  };

  playersList.forEach((p, idx) => {
    const isHunter = idx === hunterIndex;
    updates[`players/${p.id}/role`] = isHunter ? "hunter" : "spy";
    updates[`players/${p.id}/caught`] = false;
    updates[`players/${p.id}/hacks`] = 0;
    updates[`players/${p.id}/x`] = isHunter ? 0 : (Math.random() - 0.5) * 26;
    updates[`players/${p.id}/z`] = isHunter ? 0 : (Math.random() - 0.5) * 26;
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
// 5. 3D SHADOW CROWD SPILMOTOR (THREE.JS)
// =========================================================================
let scene, camera, renderer;
let myRole = "spy";
let myPos = new THREE.Vector3(0, 0, 0);
let myRotY = 0;
let keys = {};
let remoteMeshes = {};
let npcList = [];
let terminalMeshes = [];
let hackProgress = 0;
let radarCooldown = 0;
let radarActiveTimer = 0;
let lastSyncTime = 0;
let roundEnded = false;

function createCharacterMesh(shirtColor = 0x3b82f6) {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 1.3, 12),
    new THREE.MeshStandardMaterial({ color: shirtColor })
  );
  body.position.y = 0.85;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xfcd5b5 })
  );
  head.position.y = 1.8;
  head.castShadow = true;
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
    roleBadge.textContent = "🔦 DU ER JÆGER";
    controlsBar.innerHTML = "<strong>WASD</strong> Løb  ·  <strong>E</strong> Fang spion  ·  <strong>Q</strong> Radar";
    radarBox.classList.remove("hidden");
  } else {
    roleBadge.className = "role-badge-pill spy";
    roleBadge.textContent = "🎭 DU ER SPION (BLEND IND)";
    controlsBar.innerHTML = "<strong>WASD</strong> Gå som NPC  ·  <strong>Hold E</strong> Hack terminal";
    radarBox.classList.add("hidden");
  }

  const canvas = document.getElementById("game-canvas");
  scene = new THREE.Scene();

  const mapType = data.settings?.map || "PLAZA";
  const skyColor = mapType === "BAZAR" ? 0xd97706 : mapType === "PARK" ? 0x065f46 : 0x1e293b;
  const groundColor = mapType === "BAZAR" ? 0xfbbf24 : mapType === "PARK" ? 0x16a34a : 0x475569;

  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.Fog(skyColor, 18, 58);

  camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 120);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.1);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.9);
  dir.position.set(15, 28, 12);
  scene.add(dir);

  // Gulv
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 64),
    new THREE.MeshStandardMaterial({ color: groundColor })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Bygninger / forhindringer
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  const obstacleCoords = [
    [-10, -10], [10, -10], [-10, 10], [10, 10], [0, -16], [0, 16], [-18, 0], [18, 0]
  ];
  obstacleCoords.forEach(([ox, oz]) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.5, 4.5, 3.5), boxMat);
    pillar.position.set(ox, 2.25, oz);
    scene.add(pillar);
  });

  // 4 Dataterminaler som spionerne skal hacke
  const termPositions = [
    [-14, -14], [14, -14], [-14, 14], [14, 14]
  ];
  termPositions.forEach(([tx, tz], idx) => {
    const termMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 2.2, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8 })
    );
    termMesh.position.set(tx, 1.1, tz);
    termMesh.userData = { index: idx, x: tx, z: tz, hacked: false };
    scene.add(termMesh);
    terminalMeshes.push(termMesh);
  });

  // 26 NPC'er som spionerne kan gemme sig iblandt (alle har samme neutrale tøj!)
  const crowdColor = 0x38bdf8;
  for (let i = 0; i < 26; i++) {
    const npc = createCharacterMesh(crowdColor);
    npc.position.set((Math.random() - 0.5) * 44, 0, (Math.random() - 0.5) * 44);
    scene.add(npc);
    npcList.push({
      mesh: npc,
      targetX: (Math.random() - 0.5) * 44,
      targetZ: (Math.random() - 0.5) * 44,
      waitTimer: Math.random() * 2
    });
  }

  // Min egen figur (samme farve som NPC'erne hvis spion, rød kappe hvis jæger)
  const myMesh = createCharacterMesh(myRole === "hunter" ? 0xef4444 : crowdColor);
  myMesh.position.copy(myPos);
  scene.add(myMesh);
  remoteMeshes[myId] = myMesh;

  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "KeyQ" && myRole === "hunter" && radarCooldown <= 0) {
      radarCooldown = 15;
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
      updatePlayerAndWorld(dt, now);
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}

function updatePlayerAndWorld(dt, now) {
  const meData = currentRoom?.players?.[myId];
  const isCaught = meData?.caught;

  // Bevægelse (spioner går i samme tempo som NPC'er for at blende ind; jæger løber hurtigere)
  const speed = isCaught ? 14 : myRole === "hunter" ? 8.2 : 4.6;
  let moveX = 0;
  let moveZ = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) moveZ -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) moveZ += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) moveX -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) moveX += 1;

  if (moveX !== 0 || moveZ !== 0) {
    const len = Math.hypot(moveX, moveZ);
    myPos.x = THREE.MathUtils.clamp(myPos.x + (moveX / len) * speed * dt, -29, 29);
    myPos.z = THREE.MathUtils.clamp(myPos.z + (moveZ / len) * speed * dt, -29, 29);
    myRotY = Math.atan2(moveX, moveZ);
  }

  const myMesh = remoteMeshes[myId];
  if (myMesh) {
    myMesh.visible = !isCaught;
    myMesh.position.copy(myPos);
    myMesh.rotation.y = myRotY;
  }

  // Tredjepersons kamera
  camera.position.set(myPos.x, isCaught ? 14 : 7.5, myPos.z + 9.5);
  camera.lookAt(myPos.x, 1.2, myPos.z);

  // Opdater NPC-mængden
  npcList.forEach((npc) => {
    if (npc.waitTimer > 0) {
      npc.waitTimer -= dt;
      return;
    }
    const dx = npc.targetX - npc.mesh.position.x;
    const dz = npc.targetZ - npc.mesh.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.6) {
      npc.targetX = (Math.random() - 0.5) * 48;
      npc.targetZ = (Math.random() - 0.5) * 48;
      npc.waitTimer = 1 + Math.random() * 2.5;
    } else {
      npc.mesh.position.x += (dx / dist) * 4.4 * dt;
      npc.mesh.position.z += (dz / dist) * 4.4 * dt;
      npc.mesh.rotation.y = Math.atan2(dx, dz);
    }
  });

  // Interaktion med [E]: Hack terminal (Spion) eller Fang spion (Jæger)
  const promptEl = document.getElementById("action-prompt");
  const promptText = document.getElementById("action-prompt-text");
  const hackFill = document.getElementById("hack-bar-fill");

  if (!isCaught && myRole === "spy") {
    let nearTerm = null;
    terminalMeshes.forEach((tm) => {
      if (!tm.userData.hacked && Math.hypot(myPos.x - tm.userData.x, myPos.z - tm.userData.z) < 2.6) {
        nearTerm = tm;
      }
    });

    if (nearTerm) {
      promptEl.classList.remove("hidden");
      promptText.textContent = "Hold [E] for at hacke terminal";
      if (keys["KeyE"]) {
        hackProgress += dt * 34;
        hackFill.style.width = `${Math.min(100, hackProgress)}%`;
        if (hackProgress >= 100) {
          hackProgress = 0;
          nearTerm.userData.hacked = true;
          update(ref(db, `hideRooms/${roomCode}/terminals/t${nearTerm.userData.index}`), { hacked: true });
        }
      } else {
        hackProgress = Math.max(0, hackProgress - dt * 20);
        hackFill.style.width = `${hackProgress}%`;
      }
    } else {
      promptEl.classList.add("hidden");
      hackProgress = 0;
    }
  } else if (myRole === "hunter") {
    // Radar timer
    if (radarCooldown > 0) radarCooldown = Math.max(0, radarCooldown - dt);
    if (radarActiveTimer > 0) radarActiveTimer = Math.max(0, radarActiveTimer - dt);
    document.getElementById("radar-status-text").textContent =
      radarCooldown > 0 ? `RADAR (${Math.ceil(radarCooldown)}s)` : "RADAR KLAR [Q]";

    // Tjek om en spion er tæt på
    let nearSpy = null;
    Object.values(currentRoom?.players || {}).forEach((p) => {
      if (p.id !== myId && p.role === "spy" && !p.caught) {
        if (Math.hypot(myPos.x - p.x, myPos.z - p.z) < 2.6) nearSpy = p;
      }
    });

    if (nearSpy) {
      promptEl.classList.remove("hidden");
      promptText.textContent = `Tryk [E] for at fange ${nearSpy.name}!`;
      hackFill.style.width = "100%";
      if (keys["KeyE"]) {
        update(ref(db, `hideRooms/${roomCode}/players/${nearSpy.id}`), { caught: true });
      }
    } else {
      promptEl.classList.add("hidden");
    }
  }

  // Send position til Firebase ~12 gange i sekundet
  if (now - lastSyncTime > 85) {
    lastSyncTime = now;
    update(ref(db, `hideRooms/${roomCode}/players/${myId}`), {
      x: Number(myPos.x.toFixed(2)),
      z: Number(myPos.z.toFixed(2)),
      rotY: Number(myRotY.toFixed(2))
    });
  }
}

function syncGameState(data) {
  if (!scene) return;
  const players = Object.values(data.players || {});
  const crowdColor = 0x38bdf8;

  // Opdater fjerntliggende spillere
  players.forEach((p) => {
    if (p.id === myId) {
      if (p.caught) {
        document.getElementById("spectator-banner").classList.remove("hidden");
      }
      return;
    }
    let mesh = remoteMeshes[p.id];
    if (!mesh) {
      mesh = createCharacterMesh(p.role === "hunter" ? 0xef4444 : crowdColor);
      scene.add(mesh);
      remoteMeshes[p.id] = mesh;
    }
    mesh.visible = !p.caught;
    mesh.position.set(p.x || 0, 0, p.z || 0);
    mesh.rotation.y = p.rotY || 0;

    // Hvis jægerens radar er aktiv, lys spioner op med gul
    const bodyMesh = mesh.children[0];
    if (bodyMesh && p.role === "spy") {
      bodyMesh.material.color.setHex(radarActiveTimer > 0 ? 0xfacc15 : crowdColor);
    }
  });

  // Opdater terminaler & HUD
  const terms = Object.values(data.terminals || {});
  let hackedCount = 0;
  terms.forEach((t, idx) => {
    if (t.hacked) {
      hackedCount++;
      if (terminalMeshes[idx]) {
        terminalMeshes[idx].userData.hacked = true;
        terminalMeshes[idx].material.color.setHex(0x22c55e);
        terminalMeshes[idx].material.emissive.setHex(0x15803d);
      }
    }
  });

  const activeSpies = players.filter((p) => p.role === "spy" && !p.caught);
  const roundTime = data.settings?.roundTime || 150;
  const elapsed = Math.floor((Date.now() - (data.startTime || Date.now())) / 1000);
  const remainingSec = Math.max(0, roundTime - elapsed);

  document.getElementById("hud-timer").textContent =
    `${String(Math.floor(remainingSec / 60)).padStart(2, "0")}:${String(remainingSec % 60).padStart(2, "0")}`;
  document.getElementById("hud-terminals").textContent = `Terminaler: ${hackedCount}/4`;
  document.getElementById("hud-spies-left").textContent = `Spioner fri: ${activeSpies.length}`;

  // Tjek om runden er slut
  if (!roundEnded) {
    if (hackedCount >= 4) {
      endShadowCrowdRound("SPIONERNE VANDT!", "Alle 4 dataterminaler blev hacket!", players);
    } else if (activeSpies.length === 0) {
      endShadowCrowdRound("JÆGEREN VANDT!", "Alle spioner blev afsløret og fanget!", players);
    } else if (remainingSec <= 0) {
      endShadowCrowdRound("JÆGEREN VANDT!", "Tiden løb ud før alle terminaler blev hacket!", players);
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
    row.innerHTML = `<span>${p.name}</span><span>${p.role === "hunter" ? "🔦 Jæger" : p.caught ? "❌ Fanget" : "🎭 Fri spion"}</span>`;
    standings.appendChild(row);
  });

  document.getElementById("gameover-modal").classList.remove("hidden");
}
