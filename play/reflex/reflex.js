import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  get,
  update,
  onValue,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-database.js";

const firebaseConfig = {
  databaseURL: "https://nfcmedia-9025b-default-rtdb.europe-west1.firebasedatabase.app"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// =========================================================================
// STATE & KONSTANTER
// =========================================================================
const MODE_NAMES = {
  MIX: "🎲 Mix (Alle 4 modes)",
  CLASSIC: "⚡ Klassisk Grøn",
  TARGET: "🎯 Target Snap",
  KEY: "🔢 Hurtig Tast",
  FAKEOUT: "🛑 Fake-Out Fælde"
};

const VALID_KEYS = ["A", "S", "D", "W"];

let myRole = null; // "p1" eller "p2"
let myName = "";
let roomCode = null;
let roomRef = null;
let roomData = null;

// Lokal runde-styring
let currentRoundNum = 0;
let roundTimers = [];
let signalStartPerf = 0;
let roundPhase = "IDLE"; // "WAITING" | "FAKE" | "ACTIVE" | "SUBMITTED"
let activeDiscipline = "CLASSIC";
let targetKeyLetter = "A";
let hasSubmittedThisRound = false;

// =========================================================================
// HJÆLPERE
// =========================================================================
function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function clearAllTimers() {
  roundTimers.forEach((id) => clearTimeout(id));
  roundTimers = [];
}

function pickDiscipline(selectedMode) {
  if (selectedMode !== "MIX") return selectedMode;
  const pool = ["CLASSIC", "TARGET", "KEY", "FAKEOUT"];
  return pool[Math.floor(Math.random() * pool.length)];
}

function buildRoundPayload(roundNumber, selectedMode) {
  const discipline = pickDiscipline(selectedMode);
  const delayMs = 1800 + Math.floor(Math.random() * 2700); // 1.8 - 4.5 sek
  const fakeDelayMs = 900 + Math.floor(Math.random() * 1100);
  const fakeColor = Math.random() < 0.5 ? "BLUE" : "PURPLE";

  return {
    number: roundNumber,
    discipline,
    delayMs,
    fakeDelayMs,
    fakeColor,
    targetX: 18 + Math.floor(Math.random() * 64), // 18% - 82%
    targetY: 22 + Math.floor(Math.random() * 56), // 22% - 78%
    requiredKey: VALID_KEYS[Math.floor(Math.random() * VALID_KEYS.length)],
    p1Result: null,
    p2Result: null,
    resolved: false,
    winner: null,
    summary: ""
  };
}

// =========================================================================
// LOBBY: OPRET & DELTAG
// =========================================================================
document.getElementById("create-btn").addEventListener("click", async () => {
  const nameInput = document.getElementById("player-name").value.trim();
  const modeVal = document.getElementById("setting-mode").value;
  const roundsVal = parseInt(document.getElementById("setting-rounds").value, 10) || 5;
  const errEl = document.getElementById("lobby-error");

  if (!nameInput) {
    errEl.textContent = "Indtast dit navn først!";
    return;
  }

  errEl.textContent = "";
  myName = nameInput;
  myRole = "p1";
  roomCode = generateRoomCode();
  roomRef = ref(db, `reflex_rooms/${roomCode}`);

  const initialRoom = {
    code: roomCode,
    status: "waiting",
    mode: modeVal,
    bestOf: roundsVal,
    targetWins: Math.ceil(roundsVal / 2),
    p1: { name: myName, score: 0, lastMs: null },
    p2: null,
    round: null,
    matchWinner: null,
    createdAt: Date.now()
  };

  await set(roomRef, initialRoom);
  onDisconnect(roomRef).remove();
  enterWaitingRoom();
});

document.getElementById("join-btn").addEventListener("click", async () => {
  const nameInput = document.getElementById("player-name").value.trim();
  const codeInput = document.getElementById("room-code-input").value.trim().toUpperCase();
  const errEl = document.getElementById("lobby-error");

  if (!nameInput) {
    errEl.textContent = "Indtast dit navn først!";
    return;
  }
  if (codeInput.length !== 4) {
    errEl.textContent = "Indtast en gyldig 4-bogstavs kode!";
    return;
  }

  const targetRef = ref(db, `reflex_rooms/${codeInput}`);
  const snap = await get(targetRef);

  if (!snap.exists()) {
    errEl.textContent = "Lobbyen blev ikke fundet.";
    return;
  }

  const data = snap.val();
  if (data.p2) {
    errEl.textContent = "Lobbyen er allerede fuld (2/2 spillere).";
    return;
  }

  errEl.textContent = "";
  myName = nameInput;
  myRole = "p2";
  roomCode = codeInput;
  roomRef = targetRef;

  await update(roomRef, {
    p2: { name: myName, score: 0, lastMs: null }
  });
  onDisconnect(ref(db, `reflex_rooms/${roomCode}/p2`)).remove();

  enterWaitingRoom();
});

function enterWaitingRoom() {
  document.getElementById("lobby-screen").classList.add("hidden");
  document.getElementById("waiting-screen").classList.remove("hidden");
  document.getElementById("display-room-code").textContent = roomCode;

  if (myRole === "p1") {
    document.getElementById("lobby-mode-switcher").classList.remove("hidden");
    document.getElementById("host-start-btn").classList.remove("hidden");
  } else {
    document.getElementById("guest-wait-msg").classList.remove("hidden");
  }

  listenToRoom();
}

document.getElementById("copy-code-btn").addEventListener("click", () => {
  navigator.clipboard.writeText(roomCode);
  const fb = document.getElementById("copy-feedback");
  fb.textContent = "Kode kopieret! Send den til din modstander.";
  setTimeout(() => (fb.textContent = ""), 2500);
});

document.getElementById("lobby-mode-select").addEventListener("change", (e) => {
  if (myRole === "p1" && roomRef) {
    update(roomRef, { mode: e.target.value });
  }
});

document.getElementById("host-start-btn").addEventListener("click", async () => {
  if (myRole !== "p1" || !roomData || !roomData.p2) return;
  const firstRound = buildRoundPayload(1, roomData.mode);
  await update(roomRef, {
    status: "playing",
    round: firstRound
  });
});

// =========================================================================
// REALTIME FIREBASE LISTENER
// =========================================================================
function listenToRoom() {
  onValue(roomRef, (snap) => {
    if (!snap.exists()) {
      alert("Lobbyen blev lukket af hosten.");
      location.href = "index.html";
      return;
    }

    roomData = snap.val();

    // Opdater venterum
    if (roomData.status === "waiting") {
      document.getElementById("lobby-mode-select").value = roomData.mode;
      document.getElementById("waiting-rules-info").textContent =
        `${MODE_NAMES[roomData.mode]} · Bedst af ${roomData.bestOf} (Først til ${roomData.targetWins})`;

      document.getElementById("slot-p1-name").textContent = roomData.p1?.name || "Spiller 1";
      const p2Slot = document.getElementById("slot-p2");
      const startBtn = document.getElementById("host-start-btn");

      if (roomData.p2) {
        p2Slot.classList.remove("empty");
        document.getElementById("slot-p2-name").textContent = roomData.p2.name;
        if (myRole === "p1") {
          startBtn.disabled = false;
          startBtn.textContent = "START 1v1 DUEL NU ⚡";
        }
      } else {
        p2Slot.classList.add("empty");
        document.getElementById("slot-p2-name").textContent = "Venter på modstander...";
        if (myRole === "p1") {
          startBtn.disabled = true;
          startBtn.textContent = "VENTER PÅ MODSTANDER...";
        }
      }
      return;
    }

    // Skift til spil-arena
    document.getElementById("waiting-screen").classList.add("hidden");
    document.getElementById("game-screen").classList.remove("hidden");

    updateScoreboardUI(roomData);

    // Kamp afsluttet
    if (roomData.status === "finished") {
      clearAllTimers();
      showGameOverModal(roomData);
      return;
    } else {
      document.getElementById("gameover-modal").classList.add("hidden");
    }

    // Ny runde startet?
    if (roomData.round && roomData.round.number !== currentRoundNum) {
      currentRoundNum = roomData.round.number;
      startLocalRound(roomData.round);
    }

    // Host tjekker om begge har svaret (eller om en har lavet tyvstart)
    if (myRole === "p1" && roomData.round && !roomData.round.resolved) {
      evaluateRoundAsHost(roomData);
    }

    // Vis runde-resultat når resolved = true
    if (roomData.round && roomData.round.resolved) {
      showRoundResult(roomData.round);
    }
  });
}

// =========================================================================
// SCOREBOARD & UI
// =========================================================================
function renderPips(containerId, score, targetWins) {
  const el = document.getElementById(containerId);
  el.innerHTML = "";
  for (let i = 0; i < targetWins; i++) {
    const pip = document.createElement("span");
    pip.className = i < score ? "pip won" : "pip";
    el.appendChild(pip);
  }
}

function updateScoreboardUI(data) {
  const p1 = data.p1 || { name: "Spiller 1", score: 0, lastMs: null };
  const p2 = data.p2 || { name: "Spiller 2", score: 0, lastMs: null };

  document.getElementById("hud-p1-label").textContent = myRole === "p1" ? "DIG (HOST)" : "MODSTANDER";
  document.getElementById("hud-p2-label").textContent = myRole === "p2" ? "DIG" : "MODSTANDER";

  document.getElementById("hud-p1-name").textContent = p1.name;
  document.getElementById("hud-p2-name").textContent = p2.name;

  renderPips("hud-p1-pips", p1.score, data.targetWins);
  renderPips("hud-p2-pips", p2.score, data.targetWins);

  document.getElementById("hud-p1-ms").textContent =
    p1.lastMs === "FOUL" ? "TYVSTART!" : p1.lastMs ? `${p1.lastMs} ms` : "— ms";
  document.getElementById("hud-p2-ms").textContent =
    p2.lastMs === "FOUL" ? "TYVSTART!" : p2.lastMs ? `${p2.lastMs} ms` : "— ms";

  document.getElementById("hud-round-badge").textContent = `RUNDE ${data.round?.number || 1}`;
  document.getElementById("hud-mode-badge").textContent = MODE_NAMES[data.mode] || data.mode;
  document.getElementById("hud-target-txt").textContent = `Først til ${data.targetWins}`;
}

// =========================================================================
// AFVIKLING AF EN RUNDE LOKALT
// =========================================================================
function startLocalRound(round) {
  clearAllTimers();
  hasSubmittedThisRound = false;
  roundPhase = "WAITING";
  activeDiscipline = round.discipline;
  targetKeyLetter = round.requiredKey;

  const pad = document.getElementById("reaction-pad");
  const badge = document.getElementById("pad-badge");
  const title = document.getElementById("pad-title");
  const sub = document.getElementById("pad-subtitle");
  const targetBtn = document.getElementById("snap-target-btn");
  const keyWrap = document.getElementById("key-buttons-wrap");
  const resBanner = document.getElementById("round-result-banner");

  resBanner.classList.add("hidden");
  targetBtn.classList.add("hidden");
  keyWrap.classList.add("hidden");

  pad.className = "reaction-pad state-wait";

  if (activeDiscipline === "CLASSIC") {
    badge.textContent = "⚡ KLASSISK GRØN";
    title.textContent = "VENT PÅ GRØN...";
    sub.textContent = "Klik eller tryk SPACE så snart skærmen bliver grøn!";
  } else if (activeDiscipline === "TARGET") {
    badge.textContent = "🎯 TARGET SNAP";
    title.textContent = "GØR MUSEN KLAR...";
    sub.textContent = "Ram den gule skydeskive så snart den dukker op!";
  } else if (activeDiscipline === "KEY") {
    badge.textContent = "🔢 HURTIG TAST";
    title.textContent = "HOLD ØJE MED SKÆRMEN...";
    sub.textContent = "Tryk på det rigtige bogstav (tastatur eller knap) når det vises!";
  } else if (activeDiscipline === "FAKEOUT") {
    badge.textContent = "🛑 FAKE-OUT FÆLDE";
    title.textContent = "VENT PÅ GRØN (IKKE BLÅ/LILLA!)";
    sub.textContent = "Lad dig ikke snyde af forkerte farver!";
  }

  // Hvis FAKEOUT: vis falsk farve først
  if (activeDiscipline === "FAKEOUT") {
    const tFake = setTimeout(() => {
      if (hasSubmittedThisRound || roundPhase === "ACTIVE") return;
      roundPhase = "FAKE";
      pad.className =
        round.fakeColor === "BLUE"
          ? "reaction-pad state-fake-blue"
          : "reaction-pad state-fake-purple";
      title.textContent = round.fakeColor === "BLUE" ? "BLÅ! IKKE KLIK!" : "LILLA! IKKE KLIK!";
      sub.textContent = "DET ER EN FÆLDE! VENT PÅ GRØN!";
    }, round.fakeDelayMs);
    roundTimers.push(tFake);
  }

  // Selve GO-signalet
  const totalWait =
    activeDiscipline === "FAKEOUT" ? round.fakeDelayMs + round.delayMs : round.delayMs;

  const tGo = setTimeout(() => {
    if (hasSubmittedThisRound) return;
    roundPhase = "ACTIVE";
    signalStartPerf = performance.now();

    if (activeDiscipline === "CLASSIC" || activeDiscipline === "FAKEOUT") {
      pad.className = "reaction-pad state-go";
      title.textContent = "KLIK NU!!";
      sub.textContent = "HURTIGST VINDER!";
    } else if (activeDiscipline === "TARGET") {
      pad.className = "reaction-pad state-target";
      title.textContent = "";
      sub.textContent = "";
      targetBtn.style.left = `${round.targetX}%`;
      targetBtn.style.top = `${round.targetY}%`;
      targetBtn.classList.remove("hidden");
    } else if (activeDiscipline === "KEY") {
      pad.className = "reaction-pad state-key";
      title.textContent = `TRYK: [ ${targetKeyLetter} ]`;
      sub.textContent = "Brug tastaturet eller tryk på knappen nedenfor!";
      keyWrap.classList.remove("hidden");
    }
  }, totalWait);

  roundTimers.push(tGo);
}

// =========================================================================
// SPILLERENS INPUT (KLIK, TARGET, TASTATUR)
// =========================================================================
async function submitPlayerAttempt(resultObj) {
  if (hasSubmittedThisRound || !roomData || !roomData.round || roomData.round.resolved) return;
  hasSubmittedThisRound = true;
  roundPhase = "SUBMITTED";
  clearAllTimers();

  const pad = document.getElementById("reaction-pad");
  const title = document.getElementById("pad-title");
  const sub = document.getElementById("pad-subtitle");
  document.getElementById("snap-target-btn").classList.add("hidden");
  document.getElementById("key-buttons-wrap").classList.add("hidden");

  if (resultObj.foul) {
    pad.className = "reaction-pad state-foul";
    title.textContent = "TYVSTART! ❌";
    sub.textContent = resultObj.reason || "Du reagerede for tidligt!";
  } else {
    pad.className = "reaction-pad state-locked";
    title.textContent = `${resultObj.ms} ms ⚡`;
    sub.textContent = "Venter på modstanderens resultat...";
  }

  const field = myRole === "p1" ? "p1Result" : "p2Result";
  await update(ref(db, `reflex_rooms/${roomCode}/round`), {
    [field]: resultObj
  });
}

// Klik direkte på feltet (gælder CLASSIC og FAKEOUT, samt tyvstart i alle modes)
document.getElementById("reaction-pad").addEventListener("pointerdown", (e) => {
  if (e.target.closest("#snap-target-btn") || e.target.closest(".reflex-key-btn")) return;
  if (hasSubmittedThisRound || !roomData?.round || roomData.round.resolved) return;

  if (roundPhase === "WAITING" || roundPhase === "FAKE") {
    const reason =
      roundPhase === "FAKE" ? "Du faldt i fælden på en forkert farve!" : "Du klikkede før signalet!";
    submitPlayerAttempt({ foul: true, ms: 9999, reason });
    return;
  }

  if (roundPhase === "ACTIVE" && (activeDiscipline === "CLASSIC" || activeDiscipline === "FAKEOUT")) {
    const ms = Math.max(1, Math.round(performance.now() - signalStartPerf));
    submitPlayerAttempt({ foul: false, ms });
  }
});

// Target Snap skydeskive klik
document.getElementById("snap-target-btn").addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  if (roundPhase !== "ACTIVE" || activeDiscipline !== "TARGET") return;
  const ms = Math.max(1, Math.round(performance.now() - signalStartPerf));
  submitPlayerAttempt({ foul: false, ms });
});

// Hurtig Tast: klik på skærmknapper (mobil/mus)
document.querySelectorAll(".reflex-key-btn").forEach((btn) => {
  btn.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    if (roundPhase !== "ACTIVE" || activeDiscipline !== "KEY") return;
    const pressed = btn.dataset.key;
    if (pressed === targetKeyLetter) {
      const ms = Math.max(1, Math.round(performance.now() - signalStartPerf));
      submitPlayerAttempt({ foul: false, ms });
    } else {
      submitPlayerAttempt({
        foul: true,
        ms: 9999,
        reason: `Forkert tast (${pressed})! Du skulle trykke ${targetKeyLetter}.`
      });
    }
  });
});

// Tastatur (SPACE til Classic/Fakeout, og A/S/D/W til Hurtig Tast)
window.addEventListener("keydown", (e) => {
  if (!roomData || roomData.status !== "playing" || hasSubmittedThisRound) return;
  if (!roomData.round || roomData.round.resolved) return;

  const key = e.key.toUpperCase();

  if (roundPhase === "WAITING" || roundPhase === "FAKE") {
    if (e.code === "Space" || VALID_KEYS.includes(key)) {
      e.preventDefault();
      submitPlayerAttempt({ foul: true, ms: 9999, reason: "Du trykkede på en tast før signalet!" });
    }
    return;
  }

  if (roundPhase === "ACTIVE") {
    if ((activeDiscipline === "CLASSIC" || activeDiscipline === "FAKEOUT") && e.code === "Space") {
      e.preventDefault();
      const ms = Math.max(1, Math.round(performance.now() - signalStartPerf));
      submitPlayerAttempt({ foul: false, ms });
    } else if (activeDiscipline === "KEY" && VALID_KEYS.includes(key)) {
      e.preventDefault();
      if (key === targetKeyLetter) {
        const ms = Math.max(1, Math.round(performance.now() - signalStartPerf));
        submitPlayerAttempt({ foul: false, ms });
      } else {
        submitPlayerAttempt({
          foul: true,
          ms: 9999,
          reason: `Forkert tast (${key})! Du skulle trykke ${targetKeyLetter}.`
        });
      }
    }
  }
});

// =========================================================================
// HOST AFGØR RUNDEN & STARTER NÆSTE
// =========================================================================
async function evaluateRoundAsHost(data) {
  const r = data.round;
  const p1R = r.p1Result;
  const p2R = r.p2Result;

  // Hvis en har lavet tyvstart, taber vedkommende øjeblikkeligt uden at vente
  const p1Fouled = p1R && p1R.foul;
  const p2Fouled = p2R && p2R.foul;

  if (!p1Fouled && !p2Fouled && (!p1R || !p2R)) {
    return; // Venter stadig på begge
  }

  let winner = null;
  let summary = "";
  const p1Name = data.p1.name;
  const p2Name = data.p2.name;

  if (p1Fouled) {
    winner = "p2";
    summary = `${p1Name} lavede tyvstart! Point til ${p2Name}.`;
  } else if (p2Fouled) {
    winner = "p1";
    summary = `${p2Name} lavede tyvstart! Point til ${p1Name}.`;
  } else if (p1R.ms <= p2R.ms) {
    winner = "p1";
    summary = `${p1Name} (${p1R.ms} ms) slog ${p2Name} (${p2R.ms} ms)!`;
  } else {
    winner = "p2";
    summary = `${p2Name} (${p2R.ms} ms) slog ${p1Name} (${p1R.ms} ms)!`;
  }

  const newP1Score = data.p1.score + (winner === "p1" ? 1 : 0);
  const newP2Score = data.p2.score + (winner === "p2" ? 1 : 0);

  const updates = {
    "round/resolved": true,
    "round/winner": winner,
    "round/summary": summary,
    "p1/score": newP1Score,
    "p2/score": newP2Score,
    "p1/lastMs": p1Fouled ? "FOUL" : p1R ? p1R.ms : null,
    "p2/lastMs": p2Fouled ? "FOUL" : p2R ? p2R.ms : null
  };

  await update(roomRef, updates);

  // Tjek om kampen er vundet, eller start næste runde efter 2.8 sek
  setTimeout(async () => {
    if (newP1Score >= data.targetWins || newP2Score >= data.targetWins) {
      await update(roomRef, {
        status: "finished",
        matchWinner: newP1Score >= data.targetWins ? "p1" : "p2"
      });
    } else {
      const nextRound = 
