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
// LYDEFFEKTER
// =========================================================================
let soundEnabled = true;
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

const SFX = {
  flipDown() {
    if (!soundEnabled) return;
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(340, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  },
  flipUp() {
    if (!soundEnabled) return;
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(160, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  },
  yourTurn() {
    if (!soundEnabled) return;
    const ctx = getAudioContext();
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.11);
      gain.gain.setValueAtTime(0.16, ctx.currentTime + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.11 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.11);
      osc.stop(ctx.currentTime + i * 0.11 + 0.25);
    });
  },
  win() {
    if (!soundEnabled) return;
    const ctx = getAudioContext();
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.1);
      gain.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.1);
      osc.stop(ctx.currentTime + i * 0.1 + 0.35);
    });
  },
  lose() {
    if (!soundEnabled) return;
    const ctx = getAudioContext();
    [320, 260, 190].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.14);
      gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.28);
    });
  }
};

document.getElementById("sound-toggle-btn").addEventListener("click", (e) => {
  soundEnabled = !soundEnabled;
  e.target.textContent = soundEnabled ? "🔊" : "🔇";
});

// =========================================================================
// 30 KARAKTERER
// =========================================================================
const ALL_CHARACTERS = [
  { id: 1,  name: "Tristan",      img: "../assets/portrait.jpg" },
  { id: 2,  name: "Kamera-Mads",  img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Mads" },
  { id: 3,  name: "Sofie",        img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Sofie" },
  { id: 4,  name: "Drone-Kasper", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Kasper" },
  { id: 5,  name: "Lyd-Emil",     img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Emil" },
  { id: 6,  name: "NEXT-Lærer",   img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Laerer" },
  { id: 7,  name: "Ida",          img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Ida" },
  { id: 8,  name: "Gaffer-Noah",  img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Noah" },
  { id: 9,  name: "Praktikanten", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Praktikant" },
  { id: 10, name: "Karsten",      img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Karsten" },
  { id: 11, name: "Sony-Nørden",  img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Sony" },
  { id: 12, name: "Kaffe-Kongen", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Kaffe" },
  { id: 13, name: "Freja",        img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Freja" },
  { id: 14, name: "Lucas",        img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Lucas" },
  { id: 15, name: "Oliver",       img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Oliver" },
  { id: 16, name: "Emma",         img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Emma" },
  { id: 17, name: "William",      img: "https://api.dicebear.com/9.x/avataaars/svg?seed=William" },
  { id: 18, name: "Clara",        img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Clara" },
  { id: 19, name: "Malthe",       img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Malthe" },
  { id: 20, name: "Alma",         img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Alma" },
  { id: 21, name: "Oscar",        img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Oscar" },
  { id: 22, name: "Agnes",        img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Agnes" },
  { id: 23, name: "Victor",       img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Victor" },
  { id: 24, name: "Ella",         img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Ella" },
  { id: 25, name: "Anton",        img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Anton" },
  { id: 26, name: "Nora",         img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Nora" },
  { id: 27, name: "Alfred",       img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Alfred" },
  { id: 28, name: "Ida-Marie",    img: "https://api.dicebear.com/9.x/avataaars/svg?seed=IdaMarie" },
  { id: 29, name: "Carl",         img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Carl" },
  { id: 30, name: "Luna",         img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Luna" }
];

// State
let currentRoom = null;
let myRole = null;
let myName = "";
let selectedSecretId = null;
let activeCharacters = [];
let renderedRoundKey = null;
let roomCache = null;
let lastKnownTurn = null;
let lastResultRound = null;
let lastPickRound = null;

// Screens
const lobbyScreen   = document.getElementById("lobby-screen");
const waitingScreen = document.getElementById("waiting-screen");
const pickScreen    = document.getElementById("pick-screen");
const gameScreen    = document.getElementById("game-screen");
const errorMsg      = document.getElementById("lobby-error");
const nameInput     = document.getElementById("player-name");
const codeInput     = document.getElementById("room-code-input");

const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("code")) {
  codeInput.value = urlParams.get("code").toUpperCase();
}

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function showOnlyScreen(screenEl) {
  [lobbyScreen, waitingScreen, pickScreen, gameScreen].forEach(s => s.classList.add("hidden"));
  screenEl.classList.remove("hidden");
}

// =========================================================================
// 1. OPRET LOBBY
// =========================================================================
document.getElementById("create-btn").addEventListener("click", async () => {
  try {
    getAudioContext();
  } catch (e) {}

  myName = nameInput.value.trim() || "Spiller 1";
  const charCount = Number(document.getElementById("setting-count").value);
  const maxRounds = Number(document.getElementById("setting-rounds").value);
  const code = generateRoomCode();
  const startingTurn = Math.random() < 0.5 ? "p1" : "p2";

  currentRoom = code;
  myRole = "p1";

  await set(ref(db, "rooms/" + code), {
    status: "waiting",
    round: 1,
    turn: startingTurn,
    settings: {
      charCount: charCount,
      maxRounds: maxRounds
    },
    p1: { name: myName, score: 0, secretId: null, remaining: charCount },
    p2: { name: "", score: 0, secretId: null, remaining: charCount },
    roundWinner: null,
    reason: ""
  });

  document.getElementById("display-room-code").textContent = code;
  const roundTxt = maxRounds === 99 ? "Frie runder" : `Bedst af ${maxRounds}`;
  document.getElementById("waiting-settings-info").textContent = `${charCount} personer · ${roundTxt}`;

  showOnlyScreen(waitingScreen);
  listenToRoom(code);
});

// Kopier selve 4-tegns koden
const copyBtn = document.getElementById("copy-link-btn");
copyBtn.textContent = "KOPIER LOBBYKODE";
copyBtn.addEventListener("click", () => {
  navigator.clipboard.writeText(currentRoom);
  document.getElementById("copy-feedback").textContent = `Koden ${currentRoom} er kopieret!`;
});

// =========================================================================
// 2. JOIN LOBBY
// =========================================================================
document.getElementById("join-btn").addEventListener("click", async () => {
  try {
    getAudioContext();
  } catch (e) {}

  errorMsg.textContent = "";
  myName = nameInput.value.trim() || "Spiller 2";
  const code = codeInput.value.trim().toUpperCase();

  if (code.length !== 4) {
    errorMsg.textContent = "Indtast en gyldig 4-tegns kode.";
    return;
  }

  const roomRef = ref(db, "rooms/" + code);
  const snapshot = await get(roomRef);

  if (!snapshot.exists()) {
    errorMsg.textContent = "Lobbyen findes ikke. Tjek koden.";
    return;
  }

  const data = snapshot.val();
  if (data.status !== "waiting") {
    errorMsg.textContent = "Denne lobby er allerede i gang eller fuld.";
    return;
  }

  currentRoom = code;
  myRole = "p2";

  await update(roomRef, {
    status: "picking",
    "p2/name": myName
  });

  listenToRoom(code);
});

// =========================================================================
// 3. LYT PÅ LOBBY STATE
// =========================================================================
function listenToRoom(code) {
  onValue(ref(db, "rooms/" + code), async (snapshot) => {
    const data = snapshot.val();
    if (!data) return;
    roomCache = data;

    const charCount = data.settings?.charCount || 20;
    activeCharacters = ALL_CHARACTERS.slice(0, charCount);

    if (data.status === "picking") {
      lastResultRound = null;
      lastKnownTurn = null;
      document.getElementById("result-modal").classList.add("hidden");
      showOnlyScreen(pickScreen);
      renderPickScreen(data);

      if (myRole === "p1" && data.p1.secretId && data.p2.secretId) {
        await update(ref(db, "rooms/" + code), {
          status: "playing",
          "p1/remaining": charCount,
          "p2/remaining": charCount
        });
      }
    }

    if (data.status === "playing") {
      document.getElementById("result-modal").classList.add("hidden");
      showOnlyScreen(gameScreen);
      renderGameBoard(data);
      updateTurnUI(data);
      updateLiveOpponentBoard(data);
    }

    if (data.status === "round_over") {
      showRoundResult(data);
    }
  });
}

// =========================================================================
// TUR-SYSTEM
// =========================================================================
function updateTurnUI(data) {
  const banner = document.getElementById("turn-banner");
  const label = document.getElementById("turn-status-label");
  const endTurnBtn = document.getElementById("end-turn-btn");
  const oppRole = myRole === "p1" ? "p2" : "p1";
  const isMyTurn = data.turn === myRole;

  if (isMyTurn) {
    banner.classList.remove("opp-turn");
    banner.classList.add("my-turn");
    label.textContent = "DIN TUR — Stil et spørgsmål og læg brikker ned";
    endTurnBtn.classList.remove("hidden");

    if (lastKnownTurn !== myRole) {
      SFX.yourTurn();
    }
  } else {
    banner.classList.remove("my-turn");
    banner.classList.add("opp-turn");
    label.textContent = `DET ER ${data[oppRole].name.toUpperCase()}S TUR — Svar på deres spørgsmål`;
    endTurnBtn.classList.add("hidden");
  }

  lastKnownTurn = data.turn;
}

document.getElementById("end-turn-btn").addEventListener("click", async () => {
  if (!roomCache || roomCache.turn !== myRole) return;
  const nextTurn = myRole === "p1" ? "p2" : "p1";
  SFX.flipUp();
  await update(ref(db, "rooms/" + currentRoom), {
    turn: nextTurn
  });
});

// =========================================================================
// VÆLG HEMMELIG PERSON
// =========================================================================
function renderPickScreen(data) {
  document.getElementById("pick-round-badge").textContent = `RUNDE ${data.round}`;
  const mySecret = data[myRole].secretId;
  const oppRole = myRole === "p1" ? "p2" : "p1";
  const oppSecret = data[oppRole].secretId;

  const statusText = document.getElementById("pick-status-text");
  const confirmBtn = document.getElementById("confirm-secret-btn");

  if (mySecret && !oppSecret) {
    statusText.textContent = `Du har låst dit valg! Venter på ${data[oppRole].name}...`;
    confirmBtn.disabled = true;
  } else if (!mySecret && oppSecret) {
    statusText.textContent = `${data[oppRole].name} er klar! Vælg din person og lås.`;
  } else if (!mySecret) {
    statusText.textContent = selectedSecretId ? "Klar til at låse dit valg!" : "Vælg en person på listen ovenfor...";
    confirmBtn.disabled = !selectedSecretId;
  }

  if (lastPickRound === data.round) return;
  lastPickRound = data.round;
  selectedSecretId = null;
  confirmBtn.disabled = true;

  const pickGrid = document.getElementById("pick-grid");
  pickGrid.innerHTML = "";

  activeCharacters.forEach(char => {
    const item = document.createElement("div");
    item.className = "pick-item";
    item.dataset.id = char.id;
    item.innerHTML = `<img src="${char.img}" alt="${char.name}"><span>${char.name}</span>`;
    item.addEventListener("click", () => {
      if (roomCache[myRole].secretId) return;
      SFX.flipUp();
      document.querySelectorAll(".pick-item").forEach(el => el.classList.remove("selected"));
      item.classList.add("selected");
      selectedSecretId = char.id;
      confirmBtn.disabled = false;
      statusText.textContent = `Valgt: ${char.name}`;
    });
    pickGrid.appendChild(item);
  });
}

document.getElementById("random-pick-btn").addEventListener("click", () => {
  if (roomCache[myRole].secretId) return;
  const randomChar = activeCharacters[Math.floor(Math.random() * activeCharacters.length)];
  const el = document.querySelector(`.pick-item[data-id="${randomChar.id}"]`);
  if (el) el.click();
});

document.getElementById("confirm-secret-btn").addEventListener("click", async () => {
  if (!selectedSecretId) return;
  SFX.flipDown();
  document.getElementById("confirm-secret-btn").disabled = true;
  await update(ref(db, "rooms/" + currentRoom + "/" + myRole), {
    secretId: selectedSecretId
  });
});

// =========================================================================
// SPILLEBRÆT LOGIK
// =========================================================================
function renderGameBoard(data) {
  const roundKey = `${data.round}-${data.p1.secretId}-${data.p2.secretId}`;
  if (renderedRoundKey === roundKey) return;
  renderedRoundKey = roundKey;

  document.getElementById("hud-p1-name").textContent = data.p1.name;
  document.getElementById("hud-p1-score").textContent = data.p1.score;
  document.getElementById("hud-p2-name").textContent = data.p2.name;
  document.getElementById("hud-p2-score").textContent = data.p2.score;
  document.getElementById("hud-round-label").textContent = `RUNDE ${data.round}`;
  document.getElementById("hud-room-code").textContent = currentRoom;

  const mySecretId = data[myRole].secretId;
  const myChar = activeCharacters.find(c => c.id === mySecretId);
  document.getElementById("my-secret-img").src = myChar.img;
  document.getElementById("my-secret-name").textContent = myChar.name;

  const oppGrid = document.getElementById("opponent-board-grid");
  oppGrid.innerHTML = "";
  activeCharacters.forEach(() => {
    const flap = document.createElement("div");
    flap.className = "opp-flap";
    oppGrid.appendChild(flap);
  });

  const myGrid = document.getElementById("my-board-grid");
  const guessSelect = document.getElementById("guess-select");
  myGrid.innerHTML = "";
  guessSelect.innerHTML = "";

  activeCharacters.forEach(char => {
    const flap = document.createElement("div");
    flap.className = "my-flap";
    flap.innerHTML = `
      <div class="flap-inner">
        <img src="${char.img}" alt="${char.name}">
        <div class="flap-name-badge">${char.name}</div>
      </div>
    `;
    flap.addEventListener("click", () => {
      const isNowFlipped = flap.classList.toggle("flipped");
      if (isNowFlipped) {
        SFX.flipDown();
      } else {
        SFX.flipUp();
      }
      syncMyRemainingCount();
    });
    myGrid.appendChild(flap);

    const opt = document.createElement("option");
    opt.value = char.id;
    opt.textContent = char.name;
    guessSelect.appendChild(opt);
  });
}

function syncMyRemainingCount() {
  const total = activeCharacters.length;
  const flipped = document.querySelectorAll("#my-board-grid .my-flap.flipped").length;
  const remaining = total - flipped;
  update(ref(db, "rooms/" + currentRoom + "/" + myRole), {
    remaining: remaining
  });
}

function updateLiveOpponentBoard(data) {
  const oppRole = myRole === "p1" ? "p2" : "p1";
  const total = activeCharacters.length;
  const oppRemaining = data[oppRole].remaining ?? total;
  const oppFlippedCount = Math.max(0, total - oppRemaining);

  document.getElementById("opponent-remaining-badge").textContent =
    `${data[oppRole].name}s bræt: ${oppRemaining} tilbage`;

  const oppFlaps = document.querySelectorAll("#opponent-board-grid .opp-flap");
  oppFlaps.forEach((el, idx) => {
    if (idx < oppFlippedCount) {
      el.classList.add("down");
    } else {
      el.classList.remove("down");
    }
  });
}

document.getElementById("reset-flaps-btn").addEventListener("click", () => {
  SFX.flipUp();
  document.querySelectorAll("#my-board-grid .my-flap").forEach(el => el.classList.remove("flipped"));
  syncMyRemainingCount();
});

// =========================================================================
// GÆT MODSTANDEREN & RUNDESYSTEM
// =========================================================================
const guessModal = document.getElementById("guess-modal");
document.getElementById("open-guess-btn").addEventListener("click", () => {
  SFX.flipUp();
  guessModal.classList.remove("hidden");
});
document.getElementById("cancel-guess-btn").addEventListener("click", () => {
  guessModal.classList.add("hidden");
});

document.getElementById("confirm-guess-btn").addEventListener("click", async () => {
  guessModal.classList.add("hidden");
  const guessedId = Number(document.getElementById("guess-select").value);
  const oppRole = myRole === "p1" ? "p2" : "p1";
  const actualOppSecretId = roomCache[oppRole].secretId;

  const isCorrect = guessedId === actualOppSecretId;
  const winnerRole = isCorrect ? myRole : oppRole;
  const guessedChar = activeCharacters.find(c => c.id === guessedId);
  const actualChar = activeCharacters.find(c => c.id === actualOppSecretId);

  const newScore = (roomCache[winnerRole].score || 0) + 1;
  const reason = isCorrect
    ? `${roomCache[myRole].name} gættede rigtigt på ${actualChar.name}!`
    : `${roomCache[myRole].name} gættede forkert på ${guessedChar.name} (det var ${actualChar.name}).`;

  await update(ref(db, "rooms/" + currentRoom), {
    status: "round_over",
    roundWinner: winnerRole,
    reason: reason,
    [`${winnerRole}/score`]: newScore
  });
});

function showRoundResult(data) {
  const modal = document.getElementById("result-modal");
  const iWonRound = data.roundWinner === myRole;
  const maxRounds = data.settings?.maxRounds || 3;
  const winsNeeded = maxRounds === 99 ? 999 : Math.ceil(maxRounds / 2);

  if (lastResultRound !== data.round) {
    lastResultRound = data.round;
    if (iWonRound) SFX.win();
    else SFX.lose();
  }

  const p1Wins = data.p1.score || 0;
  const p2Wins = data.p2.score || 0;
  const matchOver = p1Wins >= winsNeeded || p2Wins >= winsNeeded;

  document.getElementById("result-scoreboard").textContent =
    `${data.p1.name}: ${p1Wins}  —  ${data.p2.name}: ${p2Wins}`;
  document.getElementById("result-details").textContent = data.reason;

  const nextControls = document.getElementById("next-round-controls");
  const backBtn = document.getElementById("back-to-lobby-btn");

  if (matchOver) {
    const iWonMatch = (myRole === "p1" && p1Wins >= winsNeeded) || (myRole === "p2" && p2Wins >= winsNeeded);
    document.getElementById("result-subtitle").textContent = "KAMPEN ER AFGJORT";
    document.getElementById("result-title").textContent = iWonMatch ? "DU VANDT KAMPEN! 🏆" : "DU TABTE KAMPEN! 💀";
    nextControls.classList.add("hidden");
    backBtn.classList.remove("hidden");
  } else {
    document.getElementById("result-subtitle").textContent = `RUNDE ${data.round} SLUT`;
    document.getElementById("result-title").textContent = iWonRound ? "DU VANDT RUNDEN! 🎉" : "DU TABTE RUNDEN!";
    nextControls.classList.remove("hidden");
    backBtn.classList.add("hidden");

    if (myRole === "p1") {
      document.getElementById("next-round-btn").classList.remove("hidden");
      document.getElementById("waiting-host-next-msg").classList.add("hidden");
    } else {
      document.getElementById("next-round-btn").classList.add("hidden");
      document.getElementById("waiting-host-next-msg").classList.remove("hidden");
    }
  }

  modal.classList.remove("hidden");
}

document.getElementById("next-round-btn").addEventListener("click", async () => {
  const nextRound = (roomCache.round || 1) + 1;
  const nextStartingTurn = roomCache.turn === "p1" ? "p2" : "p1";
  await update(ref(db, "rooms/" + currentRoom), {
    status: "picking",
    round: nextRound,
    turn: nextStartingTurn,
    roundWinner: null,
    reason: "",
    "p1/secretId": null,
    "p2/secretId": null
  });
});
