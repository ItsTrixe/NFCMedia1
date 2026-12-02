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
// JERES INTERNE KARAKTERER (Udskift navne og billeder her!)
// Du kan lægge billeder i mappen play/chars/ (f.eks. "chars/tristan.jpg")
// Lige nu bruger vi dit portræt + automatiske avatarer så I kan teste straks.
// =========================================================================
const CHARACTERS = [
  { id: 1,  name: "Tristan",   img: "../assets/portrait.jpg" },
  { id: 2,  name: "Kamera-Mads", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Mads" },
  { id: 3,  name: "Klipper-Sofie", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Sofie" },
  { id: 4,  name: "Drone-Kasper", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Kasper" },
  { id: 5,  name: "Lyd-Emil",  img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Emil" },
  { id: 6,  name: "NEXT-Lærer", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Laerer" },
  { id: 7,  name: "Producer-Ida", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Ida" },
  { id: 8,  name: "Gaffer-Noah", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Noah" },
  { id: 9,  name: "Praktikanten", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Praktikant" },
  { id: 10, name: "Kunde-Karsten", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Karsten" },
  { id: 11, name: "Sony-Nørden", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Sony" },
  { id: 12, name: "Kaffe-Kongen", img: "https://api.dicebear.com/9.x/avataaars/svg?seed=Kaffe" }
];

// State
let currentRoom = null;
let myRole = null; // 'p1' eller 'p2'
let myName = "";

// DOM elements
const lobbyScreen   = document.getElementById("lobby-screen");
const waitingScreen = document.getElementById("waiting-screen");
const gameScreen    = document.getElementById("game-screen");
const errorMsg      = document.getElementById("lobby-error");
const nameInput     = document.getElementById("player-name");
const codeInput     = document.getElementById("room-code-input");

// Tjek om der er ?code=XXXX i URL'en (fra invitationslink)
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

function getRandomCharacter() {
  return CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
}

// 1. OPRET LOBBY
document.getElementById("create-btn").addEventListener("click", async () => {
  myName = nameInput.value.trim() || "Spiller 1";
  const code = generateRoomCode();
  const p1Char = getRandomCharacter();
  const p2Char = getRandomCharacter();

  currentRoom = code;
  myRole = "p1";

  await set(ref(db, "rooms/" + code), {
    status: "waiting",
    p1: { name: myName, secretId: p1Char.id },
    p2: { name: "", secretId: p2Char.id },
    winner: null,
    reason: ""
  });

  document.getElementById("display-room-code").textContent = code;
  lobbyScreen.classList.add("hidden");
  waitingScreen.classList.remove("hidden");

  listenToRoom(code);
});

// Kopier invitationslink
document.getElementById("copy-link-btn").addEventListener("click", () => {
  const link = `${window.location.origin}${window.location.pathname}?code=${currentRoom}`;
  navigator.clipboard.writeText(link);
  document.getElementById("copy-feedback").textContent = "Link kopieret! Send det til din ven.";
});

// 2. JOIN LOBBY
document.getElementById("join-btn").addEventListener("click", async () => {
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
    status: "playing",
    "p2/name": myName
  });

  listenToRoom(code);
});

// 3. LYT PÅ OPDATERINGER I LOBBYEN
function listenToRoom(code) {
  onValue(ref(db, "rooms/" + code), (snapshot) => {
    const data = snapshot.val();
    if (!data) return;

    if (data.status === "playing") {
      lobbyScreen.classList.add("hidden");
      waitingScreen.classList.add("hidden");
      gameScreen.classList.remove("hidden");
      setupBoard(data);
    }

    if (data.status === "finished" && data.winner) {
      showResult(data);
    }
  });
}

let boardInitialized = false;
let roomDataCache = null;

function setupBoard(data) {
  roomDataCache = data;
  if (boardInitialized) return;
  boardInitialized = true;

  document.getElementById("p1-label").textContent = data.p1.name;
  document.getElementById("p2-label").textContent = data.p2.name;

  // Vis din egen hemmelige karakter
  const mySecretId = data[myRole].secretId;
  const myChar = CHARACTERS.find(c => c.id === mySecretId);
  document.getElementById("my-secret-img").src = myChar.img;
  document.getElementById("my-secret-name").textContent = myChar.name;

  // Byg spillepladen + gæt-dropdown
  const grid = document.getElementById("board-grid");
  const select = document.getElementById("guess-select");
  grid.innerHTML = "";
  select.innerHTML = "";

  CHARACTERS.forEach(char => {
    // Kort på pladen
    const card = document.createElement("div");
    card.className = "char-card";
    card.innerHTML = `<img src="${char.img}" alt="${char.name}"><span>${char.name}</span>`;
    card.addEventListener("click", () => {
      card.classList.toggle("eliminated");
    });
    grid.appendChild(card);

    // Mulighed i gæt-menu
    const opt = document.createElement("option");
    opt.value = char.id;
    opt.textContent = char.name;
    select.appendChild(opt);
  });
}

// 4. GÆT MODSTANDEREN
const guessModal = document.getElementById("guess-modal");
document.getElementById("open-guess-btn").addEventListener("click", () => {
  guessModal.classList.remove("hidden");
});
document.getElementById("cancel-guess-btn").addEventListener("click", () => {
  guessModal.classList.add("hidden");
});

document.getElementById("confirm-guess-btn").addEventListener("click", async () => {
  guessModal.classList.add("hidden");
  const guessedId = Number(document.getElementById("guess-select").value);
  const opponentRole = myRole === "p1" ? "p2" : "p1";
  const actualOpponentSecretId = roomDataCache[opponentRole].secretId;

  const isCorrect = guessedId === actualOpponentSecretId;
  const winnerRole = isCorrect ? myRole : opponentRole;
  const guessedChar = CHARACTERS.find(c => c.id === guessedId);
  const actualChar = CHARACTERS.find(c => c.id === actualOpponentSecretId);

  const reason = isCorrect
    ? `${roomDataCache[myRole].name} gættede rigtigt på ${actualChar.name}!`
    : `${roomDataCache[myRole].name} gættede forkert på ${guessedChar.name} (det var ${actualChar.name}).`;

  await update(ref(db, "rooms/" + currentRoom), {
    status: "finished",
    winner: winnerRole,
    reason: reason
  });
});

function showResult(data) {
  const resultModal = document.getElementById("result-modal");
  const iWon = data.winner === myRole;

  document.getElementById("result-title").textContent = iWon ? "DU VANDT! 🎉" : "DU TABTE! 💀";
  document.getElementById("result-details").textContent = data.reason;
  resultModal.classList.remove("hidden");
}
