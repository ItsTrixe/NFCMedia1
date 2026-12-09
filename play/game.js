import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue, onDisconnect } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// =========================================================================
// 1. KATEGORIER & KARAKTERER
// =========================================================================
const CATEGORY_LABELS = {
  RANDOM: "🎲 Random (Alle)",
  YOUTUBERE: "📺 YouTubere",
  MUSIKERE: "🎵 Musikere",
  PERSONLIG: "🏠 Personlig"
};

const CHARACTER_CATEGORIES = {
  YOUTUBERE: {
    folder: "billeder/youtubere/",
    people: [
      { name: "MongoTV", img: "mongotv.jpg" },
      { name: "bruhliver", img: "bruhliver.jpg" },
      { name: "Johnni Gade", img: "johnnigade.jpg" },
      { name: "Søndergaard", img: "søndergaard.jpg" },
      { name: "Futte", img: "futte.jpg" },
      { name: "Rasmus Brohave", img: "rasmusbrohave.jpg" },
      { name: "Morten Münster", img: "mortenmunster.jpg" },
      { name: "Niki Topgaard", img: "nikitopgaard.jpg" },
      { name: "Spørg Casper", img: "spørgcasper.jpg" },
      { name: "Lasse Vestergaard", img: "lassevestergaard.jpg" },
      { name: "Comkean", img: "comkean.jpg" },
      { name: "Mark Tange", img: "marktange.jpg" },
      { name: "Jaxstyle", img: "jaxstyle.jpg" },
      { name: "Gex", img: "gex.jpg" },
      { name: "Den Mandige Elg", img: "denmandigeelg.jpg" },
      { name: "Alexander Husum", img: "alexanderhusum.jpg" },
      { name: "Jeppe Ølgaard", img: "jeppeølgaard.jpg" },
      { name: "Nomi & Loke", img: "nomiogloke.jpg" },
      { name: "Paluch & Momme", img: "paluchogmomme.jpg" },
      { name: "Joachim Stender", img: "joachimstender.jpg" },
      { name: "Albert Dyrelund", img: "albertdyrelund.jpg" },
      { name: "Tristannfc", img: "tristannfc.jpg" },
      { name: "Stupidaagaards", img: "stupidaagaards.jpg" },
      { name: "Håb", img: "håb.jpg" },
      { name: "Dingo", img: "dingo.jpg" },
      { name: "Guldborg", img: "guldborg.jpg" },
      { name: "Matraws", img: "matraws.jpg" },
      { name: "Max Münster", img: "maxmunster.jpg" },
      { name: "Jon & Drøger", img: "jonogdrøger.jpg" },
      { name: "Vercinger", img: "vercinger.jpg" }
    ]
  },

  MUSIKERE: {
    folder: "billeder/musikere/",
    people: [
      { name: "Taylor Swift", img: "taylorswift.jpg" },
      { name: "Drake", img: "drake.jpg" },
      { name: "The Weeknd", img: "theweeknd.jpg" },
      { name: "Justin Bieber", img: "justinbieber.jpg" },
      { name: "Eminem", img: "eminem.jpg" },
      { name: "Rihanna", img: "rihanna.jpg" },
      { name: "Kanye West", img: "kanye.jpg" },
      { name: "Travis Scott", img: "travis.jpg" },
      { name: "Post Malone", img: "post.jpg" },
      { name: "J. Cole", img: "cole.jpg" },
      { name: "Lil Tecca", img: "tecca.jpg" },
      { name: "Metro Boomin", img: "metro.jpg" },
      { name: "Bruno Mars", img: "bruno.jpg" },
      { name: "Dababy", img: "dababy.jpg" },
      { name: "Michael Jackson", img: "jackson.jpg" },
      { name: "Pharrell Williams", img: "pw.jpg" },
      { name: "Queen", img: "queen.jpg" },
      { name: "Pitbull", img: "pit.jpg" },
      { name: "Kendrick Lamar", img: "lamar.jpg" },
      { name: "50 Cent", img: "cent.jpg" },
      { name: "Dr. Dre", img: "dre.jpg" },
      { name: "Jaÿ-Z", img: "jay.jpg" },
      { name: "BigXthaPlug", img: "big.jpg" },
      { name: "Beyoncé", img: "b.jpg" },
      { name: "Jack Harlow", img: "jack.jpg" },
      { name: "SZA", img: "sza.jpg" },
      { name: "21 Savage", img: "21.jpg" },
      { name: "Frank Ocean", img: "frank.jpg" },
      { name: "Mariah Carey", img: "mc.jpg" },
      { name: "Ariana Grande", img: "ag.jpg" },
      { name: "Future", img: "future.jpg" },
      { name: "Lil Wayne", img: "lil.jpg" },
      { name: "A$AP Rocky", img: "rocky.jpg" },
      { name: "Kodak Black", img: "kodak.jpg" },
      { name: "Outkast", img: "out.jpg" },
      { name: "Tyler, The Creator", img: "creator.jpg" },
      { name: "Baby Keem", img: "keem.jpg" },
      { name: "The Notorious B.I.G.", img: "bigg.jpg" },
      { name: "2Pac", img: "pac.jpg" },
      { name: "Ice Cube", img: "cube.jpg" }
    ]
  },

  PERSONLIG: {
    folder: "billeder/personlig/",
    people: [
      { name: "Spiller 1", img: "tristan.jpg" },
      { name: "Spiller 2", img: "spiller2.jpg" },
      { name: "Spiller 3", img: "spiller3.jpg" },
      { name: "Spiller 4", img: "spiller4.jpg" },
      { name: "Spiller 5", img: "spiller5.jpg" },
      { name: "Spiller 6", img: "spiller6.jpg" },
      { name: "Spiller 7", img: "spiller7.jpg" },
      { name: "Spiller 8", img: "spiller8.jpg" },
      { name: "Spiller 9", img: "spiller9.jpg" },
      { name: "Spiller 10", img: "spiller10.jpg" }
    ]
  }
};

function getPoolForCategory(categoryKey) {
  const rawList = [];

  if (categoryKey && categoryKey !== "RANDOM" && CHARACTER_CATEGORIES[categoryKey]) {
    const cat = CHARACTER_CATEGORIES[categoryKey];
    cat.people.forEach((p, idx) => {
      rawList.push({
        id: `${categoryKey.toLowerCase()}_${idx}`,
        name: p.name,
        img: cat.folder + p.img
      });
    });
  } else {
    Object.entries(CHARACTER_CATEGORIES).forEach(([key, cat]) => {
      cat.people.forEach((p, idx) => {
        rawList.push({
          id: `${key.toLowerCase()}_${idx}`,
          name: p.name,
          img: cat.folder + p.img
        });
      });
    });
  }

  const seen = new Set();
  return rawList.filter((item) => {
    const key = item.name.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// =========================================================================
// 2. DIN FIREBASE KONFIGURATION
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
// 3. LYDEFFEKTER
// =========================================================================
let soundEnabled = true;
let audioCtx = null;

function playFlipSound(isDown) {
  if (!soundEnabled) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(isDown ? 260 : 420, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(isDown ? 110 : 580, audioCtx.currentTime + 0.08);
  gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.08);
}

function playWrongSound() {
  if (!soundEnabled) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(210, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(110, audioCtx.currentTime + 0.25);
  gain.gain.setValueAtTime(0.16, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.25);
}

function playWinSound() {
  if (!soundEnabled) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();

  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.09);
    gain.gain.setValueAtTime(0.14, audioCtx.currentTime + i * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + i * 0.09 + 0.3);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + i * 0.09);
    osc.stop(audioCtx.currentTime + i * 0.09 + 0.3);
  });
}

// =========================================================================
// 4. SPIL-TILSTAND, KATEGORI-CARDS & FORLAD SPIL
// =========================================================================
const myId = "p_" + Math.random().toString(36).substring(2, 9);
let myName = "";
let roomCode = "";
let myRole = "";
let currentRoomData = null;
let isLeavingVoluntarily = false;

let activeCharacters = [];
let selectedSecretId = null;
let myEliminatedIds = new Set();
let renderedRound = 0;
let lastResultShownRound = 0;
let lastWrongGuessId = null;

const lobbyScreen = document.getElementById("lobby-screen");
const waitingScreen = document.getElementById("waiting-screen");
const pickScreen = document.getElementById("pick-screen");
const gameScreen = document.getElementById("game-screen");
const guessModal = document.getElementById("guess-modal");
const resultModal = document.getElementById("result-modal");
const errorMsg = document.getElementById("lobby-error");

function createFallbackAvatar(name) {
  const initial = (name || "?").charAt(0).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">
    <rect width="100%" height="100%" fill="#1e293b"/>
    <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#f8fafc" font-family="Montserrat, sans-serif" font-size="76" font-weight="900">${initial}</text>
  </svg>`;
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

function attachFallbackOnError(imgEl, personName) {
  imgEl.onerror = () => {
    imgEl.onerror = null;
    imgEl.src = createFallbackAvatar(personName);
  };
}

function showScreen(screenEl) {
  [lobbyScreen, waitingScreen, pickScreen, gameScreen].forEach((s) => s.classList.add("hidden"));
  screenEl.classList.remove("hidden");
  document.body.classList.toggle("in-match", screenEl === gameScreen);
}

// Udfyld de 4 visuelle kategori-kort + 3D mini-bræt previewet til venstre
function initHomeMenuVisuals() {
  const categories = ["YOUTUBERE", "MUSIKERE", "PERSONLIG", "RANDOM"];
  categories.forEach((catKey) => {
    const pool = getPoolForCategory(catKey);
    const countEl = document.getElementById(`count-${catKey}`);
    if (countEl) countEl.textContent = `${pool.length} personer`;

    const thumbsEl = document.getElementById(`thumbs-${catKey}`);
    if (thumbsEl) {
      thumbsEl.innerHTML = "";
      pool.slice(0, 4).forEach((p) => {
        const img = document.createElement("img");
        img.src = p.img;
        img.alt = p.name;
        attachFallbackOnError(img, p.name);
        thumbsEl.appendChild(img);
      });
    }
  });

  renderPreviewBoard("YOUTUBERE");

  document.querySelectorAll(".cat-tile").forEach((tile) => {
    tile.addEventListener("click", () => {
      document.querySelectorAll(".cat-tile").forEach((t) => t.classList.remove("active"));
      tile.classList.add("active");
      const cat = tile.dataset.cat;
      document.getElementById("setting-category").value = cat;
      renderPreviewBoard(cat);
      playFlipSound(false);
    });
  });
}

function renderPreviewBoard(catKey) {
  const grid = document.getElementById("preview-board-grid");
  if (!grid) return;
  const pool = getPoolForCategory(catKey).slice(0, 8);
  grid.innerHTML = "";
  pool.forEach((p) => {
    const card = document.createElement("div");
    card.className = "preview-mini-card";
    card.innerHTML = `
      <img src="${p.img}" alt="${p.name}">
      <span>${p.name}</span>
    `;
    attachFallbackOnError(card.querySelector("img"), p.name);
    grid.appendChild(card);
  });
}

initHomeMenuVisuals();

async function leaveMatchAndNotify() {
  isLeavingVoluntarily = true;
  if (roomCode) {
    try {
      await update(ref(db, "rooms/" + roomCode), {
        status: "abandoned",
        leftByName: myName || "Din modstander"
      });
    } catch (e) {}
  }
  location.href = "index.html";
}

document.getElementById("leave-game-btn").addEventListener("click", leaveMatchAndNotify);
document.getElementById("cancel-waiting-btn").addEventListener("click", leaveMatchAndNotify);
document.getElementById("leave-pick-btn").addEventListener("click", leaveMatchAndNotify);
document.getElementById("leave-result-btn").addEventListener("click", leaveMatchAndNotify);

window.addEventListener("popstate", () => {
  if (roomCode && currentRoomData && currentRoomData.status !== "abandoned") {
    leaveMatchAndNotify();
  }
});

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
  return code;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// =========================================================================
// 5. OPRET & JOIN LOBBY (FRIE RUNDER)
// =========================================================================
document.getElementById("create-btn").addEventListener("click", async () => {
  errorMsg.textContent = "";
  myName = document.getElementById("player-name").value.trim() || "Spiller 1";
  const category = document.getElementById("setting-category").value;
  const charCount = Number(document.getElementById("setting-count").value);

  roomCode = generateRoomCode();
  myRole = "p1";

  const roomRef = ref(db, "rooms/" + roomCode);
  await set(roomRef, {
    status: "waiting",
    round: 1,
    turn: "p1",
    settings: { category, charCount, totalRounds: 99 },
    players: {
      p1: { id: myId, name: myName, score: 0, secretId: null, remaining: charCount, eliminatedIds: [] }
    }
  });

  onDisconnect(ref(db, "rooms/" + roomCode)).update({
    status: "abandoned",
    leftByName: myName
  });

  document.getElementById("display-room-code").textContent = roomCode;
  const catLabel = CATEGORY_LABELS[category] || category;
  document.getElementById("waiting-settings-info").textContent = `${catLabel} · ${charCount} personer`;

  showScreen(waitingScreen);
  listenToRoom(roomCode);
});

document.getElementById("join-btn").addEventListener("click", async () => {
  errorMsg.textContent = "";
  myName = document.getElementById("player-name").value.trim() || "Spiller 2";
  const inputCode = document.getElementById("room-code-input").value.trim().toUpperCase();

  if (inputCode.length !== 4) {
    errorMsg.textContent = "Indtast en gyldig 4-tegns kode.";
    return;
  }

  const roomRef = ref(db, "rooms/" + inputCode);
  const snapshot = await get(roomRef);

  if (!snapshot.exists()) {
    errorMsg.textContent = "Lobbyen findes ikke. Tjek koden.";
    return;
  }

  const data = snapshot.val();
  if (data.status === "abandoned") {
    errorMsg.textContent = "Denne lobby er lukket.";
    return;
  }
  if (data.players && data.players.p2) {
    errorMsg.textContent = "Lobbyen er allerede fuld (maks 2 spillere).";
    return;
  }

  roomCode = inputCode;
  myRole = "p2";

  const pool = getPoolForCategory(data.settings.category || "RANDOM");
  const actualCount = Math.min(data.settings.charCount, pool.length);
  const pickedChars = shuffleArray(pool).slice(0, actualCount);

  await update(roomRef, {
    status: "picking",
    characters: pickedChars,
    "players/p2": {
      id: myId,
      name: myName,
      score: 0,
      secretId: null,
      remaining: actualCount,
      eliminatedIds: []
    },
    "players/p1/remaining": actualCount,
    "players/p1/eliminatedIds": []
  });

  onDisconnect(ref(db, "rooms/" + roomCode)).update({
    status: "abandoned",
    leftByName: myName
  });

  listenToRoom(roomCode);
});

document.getElementById("copy-link-btn").addEventListener("click", () => {
  navigator.clipboard.writeText(roomCode);
  document.getElementById("copy-feedback").textContent = `Koden ${roomCode} er kopieret!`;
});

// =========================================================================
// 6. REALTIME SYNCHRONIZATION MED FIREBASE
// =========================================================================
function listenToRoom(code) {
  const roomRef = ref(db, "rooms/" + code);
  onValue(roomRef, (snapshot) => {
    const data = snapshot.val();
    if (!data) return;
    currentRoomData = data;

    if (data.status === "abandoned") {
      if (!isLeavingVoluntarily) {
        alert(`${data.leftByName || "Din modstander"} forlod spillet.`);
        location.href = "index.html";
      }
      return;
    }

    if (data.characters) {
      activeCharacters = data.characters;
    }

    if (data.status === "picking") {
      resultModal.classList.add("hidden");
      showScreen(pickScreen);

      if (renderedRound !== data.round) {
        renderedRound = data.round;
        selectedSecretId = null;
        myEliminatedIds.clear();
        lastWrongGuessId = null;
        renderPickGrid(data);
      }

      const me = data.players[myRole];
      if (me && me.secretId) {
        document.getElementById("pick-status-text").textContent = "Valg låst! Venter på modstanderen...";
        document.getElementById("confirm-secret-btn").disabled = true;
      }
    }

    if (data.status === "playing") {
      resultModal.classList.add("hidden");
      showScreen(gameScreen);
      updateGameHUD(data);

      if (document.getElementById("my-board-grid").children.length !== activeCharacters.length) {
        renderBoards(data);
      } else {
        updateOpponentBoardVisuals(data);
      }
    }

    if (data.status === "round_over" || data.status === "match_over") {
      if (lastResultShownRound !== data.round) {
        lastResultShownRound = data.round;
        showResultModal(data);
      }
    }
  });
}

// =========================================================================
// 7. VÆLG HEMMELIG PERSON (SKÆRM 3)
// =========================================================================
function renderPickGrid(data) {
  document.getElementById("pick-round-badge").textContent = `RUNDE ${data.round}`;
  const grid = document.getElementById("pick-grid");
  grid.innerHTML = "";
  const confirmBtn = document.getElementById("confirm-secret-btn");
  confirmBtn.disabled = true;

  activeCharacters.forEach((person) => {
    const card = document.createElement("div");
    card.className = "pick-card";
    card.innerHTML = `
      <img src="${person.img}" alt="${person.name}">
      <span>${person.name}</span>
    `;
    attachFallbackOnError(card.querySelector("img"), person.name);

    card.addEventListener("click", () => {
      if (currentRoomData.players[myRole].secretId) return;
      document.querySelectorAll(".pick-card").forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      selectedSecretId = person.id;
      document.getElementById("pick-status-text").textContent = `Valgt: ${person.name}`;
      confirmBtn.disabled = false;
      playFlipSound(false);
    });
    grid.appendChild(card);
  });
}

document.getElementById("random-pick-btn").addEventListener("click", () => {
  if (currentRoomData.players[myRole].secretId) return;
  const cards = document.querySelectorAll(".pick-card");
  const randIdx = Math.floor(Math.random() * cards.length);
  cards[randIdx].click();
});

document.getElementById("confirm-secret-btn").addEventListener("click", async () => {
  if (!selectedSecretId) return;
  playFlipSound(true);

  const updates = {};
  updates[`players/${myRole}/secretId`] = selectedSecretId;
  await update(ref(db, "rooms/" + roomCode), updates);

  const snap = await get(ref(db, "rooms/" + roomCode));
  const d = snap.val();
  if (d && d.players.p1.secretId && d.players.p2.secretId) {
    const starter = d.round % 2 === 1 ? "p1" : "p2";
    await update(ref(db, "rooms/" + roomCode), {
      status: "playing",
      turn: starter,
      wrongGuessNotice: null
    });
  }
});

// =========================================================================
// 8. DET FYSISKE SPILLEBRÆT & SPEJLVENDT MODSTANDER-BRÆT (SKÆRM 4)
// =========================================================================
function updateGameHUD(data) {
  const p1 = data.players.p1;
  const p2 = data.players.p2;
  const oppRole = myRole === "p1" ? "p2" : "p1";
  const opp = data.players[oppRole];

  document.getElementById("hud-p1-name").textContent = p1.name;
  document.getElementById("hud-p1-score").textContent = p1.score;
  document.getElementById("hud-p2-name").textContent = p2.name;
  document.getElementById("hud-p2-score").textContent = p2.score;

  document.getElementById("hud-round-label").textContent = `RUNDE ${data.round}`;
  document.getElementById("hud-room-code").textContent = roomCode;

  document.getElementById("opponent-remaining-badge").textContent =
    `${opp.name}: ${opp.remaining} tilbage`;

  const banner = document.getElementById("turn-banner");
  const statusLabel = document.getElementById("turn-status-label");
  const endTurnBtn = document.getElementById("end-turn-btn");
  const openGuessBtn = document.getElementById("open-guess-btn");

  const isMyTurn = data.turn === myRole;

  if (data.wrongGuessNotice && data.wrongGuessNotice.id !== lastWrongGuessId) {
    lastWrongGuessId = data.wrongGuessNotice.id;
    playWrongSound();
  }

  if (isMyTurn) {
    banner.className = "turn-banner my-turn";
    if (data.wrongGuessNotice && Date.now() - data.wrongGuessNotice.at < 7000) {
      statusLabel.textContent = `❌ ${data.wrongGuessNotice.guesserName} gættede forkert på ${data.wrongGuessNotice.guessedName}! DIN TUR nu`;
    } else {
      statusLabel.textContent = "DIN TUR — Stil et spørgsmål eller gæt modstanderen";
    }
    endTurnBtn.classList.remove("hidden");
    openGuessBtn.disabled = false;
  } else {
    banner.className = "turn-banner opp-turn";
    if (data.wrongGuessNotice && Date.now() - data.wrongGuessNotice.at < 7000) {
      statusLabel.textContent = `❌ Forkert gæt på ${data.wrongGuessNotice.guessedName}! Turen er gået videre til ${opp.name}`;
    } else {
      statusLabel.textContent = `MODSTANDERENS TUR — ${opp.name} stiller spørgsmål...`;
    }
    endTurnBtn.classList.add("hidden");
    openGuessBtn.disabled = true;
    guessModal.classList.add("hidden");
  }

  const mySecretObj = activeCharacters.find((c) => c.id === data.players[myRole].secretId);
  if (mySecretObj) {
    const secretImgEl = document.getElementById("my-secret-img");
    secretImgEl.src = mySecretObj.img;
    attachFallbackOnError(secretImgEl, mySecretObj.name);
    document.getElementById("my-secret-name").textContent = mySecretObj.name;
  }
}

function renderBoards(data) {
  const count = activeCharacters.length;
  const cols = count <= 10 ? 5 : 10;

  const myGrid = document.getElementById("my-board-grid");
  const oppGrid = document.getElementById("opponent-board-grid");

  myGrid.className = "flaps-grid my-flaps " + (count <= 10 ? "count-10" : count <= 20 ? "count-20" : "count-30");
  myGrid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  oppGrid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;

  myGrid.innerHTML = "";
  oppGrid.innerHTML = "";

  activeCharacters.forEach((person) => {
    const flap = document.createElement("div");
    flap.className = "flap-tile";
    if (myEliminatedIds.has(person.id)) flap.classList.add("flipped-down");

    flap.innerHTML = `
      <div class="flap-card">
        <div class="flap-photo-box">
          <img src="${person.img}" alt="${person.name}">
        </div>
        <div class="flap-label">${person.name}</div>
      </div>
    `;
    attachFallbackOnError(flap.querySelector("img"), person.name);

    flap.addEventListener("click", async () => {
      const isNowDown = flap.classList.toggle("flipped-down");
      playFlipSound(isNowDown);

      if (isNowDown) {
        myEliminatedIds.add(person.id);
      } else {
        myEliminatedIds.delete(person.id);
      }

      const eliminatedArray = Array.from(myEliminatedIds);
      const remainingCount = activeCharacters.length - eliminatedArray.length;

      await update(ref(db, `rooms/${roomCode}/players/${myRole}`), {
        remaining: remainingCount,
        eliminatedIds: eliminatedArray
      });
    });

    myGrid.appendChild(flap);

    const oppSlot = document.createElement("div");
    oppSlot.className = "opp-slot";
    oppSlot.innerHTML = `<div class="opp-mini-flap"></div>`;
    oppGrid.appendChild(oppSlot);
  });

  updateOpponentBoardVisuals(data);
}

function updateOpponentBoardVisuals(data) {
  const oppRole = myRole === "p1" ? "p2" : "p1";
  const oppEliminatedList = Array.isArray(data.players[oppRole].eliminatedIds)
    ? data.players[oppRole].eliminatedIds
    : [];
  const oppEliminatedSet = new Set(oppEliminatedList);

  const oppSlots = document.getElementById("opponent-board-grid").children;
  for (let i = 0; i < oppSlots.length; i++) {
    const person = activeCharacters[i];
    const miniFlap = oppSlots[i].querySelector(".opp-mini-flap");
    if (!miniFlap) continue;
    if (person && oppEliminatedSet.has(person.id)) {
      miniFlap.classList.add("down");
    } else {
      miniFlap.classList.remove("down");
    }
  }
}

document.getElementById("end-turn-btn").addEventListener("click", async () => {
  if (currentRoomData.turn !== myRole) return;
  const nextTurn = myRole === "p1" ? "p2" : "p1";
  playFlipSound(false);
  await update(ref(db, "rooms/" + roomCode), {
    turn: nextTurn,
    wrongGuessNotice: null
  });
});

document.getElementById("reset-flaps-btn").addEventListener("click", async () => {
  myEliminatedIds.clear();
  document.querySelectorAll("#my-board-grid .flap-tile").forEach((f) => f.classList.remove("flipped-down"));
  playFlipSound(false);
  await update(ref(db, `rooms/${roomCode}/players/${myRole}`), {
    remaining: activeCharacters.length,
    eliminatedIds: []
  });
});

document.getElementById("sound-toggle-btn").addEventListener("click", (e) => {
  soundEnabled = !soundEnabled;
  e.target.textContent = soundEnabled ? "🔊" : "🔇";
});

// =========================================================================
// 9. GÆT MODSTANDER (RIGTIGT = VIND RUNDE · FORKERT = TUREN GÅR VIDERE!)
// =========================================================================
document.getElementById("open-guess-btn").addEventListener("click", () => {
  if (!currentRoomData || currentRoomData.turn !== myRole) return;

  const select = document.getElementById("guess-select");
  select.innerHTML = "";
  activeCharacters.forEach((p) => {
    if (!myEliminatedIds.has(p.id)) {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.name;
      select.appendChild(opt);
    }
  });
  if (select.options.length === 0) {
    activeCharacters.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.name;
      select.appendChild(opt);
    });
  }
  guessModal.classList.remove("hidden");
});

document.getElementById("cancel-guess-btn").addEventListener("click", () => {
  guessModal.classList.add("hidden");
});

document.getElementById("confirm-guess-btn").addEventListener("click", async () => {
  if (!currentRoomData || currentRoomData.turn !== myRole) return;
  const guessedId = document.getElementById("guess-select").value;
  guessModal.classList.add("hidden");

  const oppRole = myRole === "p1" ? "p2" : "p1";
  const actualSecretId = currentRoomData.players[oppRole].secretId;
  const guessedObj = activeCharacters.find((c) => c.id === guessedId);
  const actualObj = activeCharacters.find((c) => c.id === actualSecretId);

  const isCorrect = guessedId === actualSecretId;

  if (!isCorrect) {
    playWrongSound();
    await update(ref(db, "rooms/" + roomCode), {
      turn: oppRole,
      wrongGuessNotice: {
        id: myId + "_" + Date.now(),
        guesserName: currentRoomData.players[myRole].name,
        guessedName: guessedObj ? guessedObj.name : "?",
        at: Date.now()
      }
    });
    return;
  }

  const newScore = currentRoomData.players[myRole].score + 1;

  const updates = {};
  updates[`players/${myRole}/score`] = newScore;
  updates["status"] = "round_over";
  updates["wrongGuessNotice"] = null;
  updates["lastResult"] = {
    guesserName: currentRoomData.players[myRole].name,
    guessedName: guessedObj ? guessedObj.name : "?",
    actualName: actualObj ? actualObj.name : "?",
    isCorrect: true,
    winnerRole: myRole
  };

  await update(ref(db, "rooms/" + roomCode), updates);
});

function showResultModal(data) {
  playWinSound();
  const res = data.lastResult;
  const iWon = res.winnerRole === myRole;

  document.getElementById("result-subtitle").textContent = `RUNDE ${data.round} SLUT`;
  document.getElementById("result-title").textContent = iWon
    ? "🎉 DU VANDT RUNDEN!"
    : "😬 DU TABTE RUNDEN";

  document.getElementById("result-details").textContent =
    `${res.guesserName} gættede rigtigt på ${res.actualName}!`;

  document.getElementById("result-scoreboard").innerHTML = `
    <strong>${data.players.p1.name}: ${data.players.p1.score}</strong>  – 
    <strong>${data.players.p2.name}: ${data.players.p2.score}</strong>
  `;

  const nextControls = document.getElementById("next-round-controls");
  const nextBtn = document.getElementById("next-round-btn");
  const waitMsg = document.getElementById("waiting-host-next-msg");

  nextControls.classList.remove("hidden");
  if (myRole === "p1") {
    nextBtn.classList.remove("hidden");
    waitMsg.classList.add("hidden");
  } else {
    nextBtn.classList.add("hidden");
    waitMsg.classList.remove("hidden");
  }

  resultModal.classList.remove("hidden");
}

document.getElementById("next-round-btn").addEventListener("click", async () => {
  if (myRole !== "p1") return;
  const pool = getPoolForCategory(currentRoomData.settings.category || "RANDOM");
  const actualCount = Math.min(currentRoomData.settings.charCount, pool.length);
  const newChars = shuffleArray(pool).slice(0, actualCount);

  await update(ref(db, "rooms/" + roomCode), {
    status: "picking",
    round: currentRoomData.round + 1,
    characters: newChars,
    wrongGuessNotice: null,
    "players/p1/secretId": null,
    "players/p1/remaining": actualCount,
    "players/p1/eliminatedIds": [],
    "players/p2/secretId": null,
    "players/p2/remaining": actualCount,
    "players/p2/eliminatedIds": []
  });
});
