(function () {
  var navBtn = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.nav');
  if (navBtn && nav) {
    navBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      navBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.style.overflow = open ? 'hidden' : '';
    });
  }

  var DB_BASE = "https://nfcmedia-play-default-rtdb.europe-west1.firebasedatabase.app/rooms";
  var MODE_NAMES = { MIX: "🎲 Mix (Alle 4)", CLASSIC: "⚡ Klassisk Grøn", TARGET: "🎯 Target Snap", KEY: "🔢 Hurtig Tast", FAKEOUT: "🛑 Fake-Out Fælde" };
  var VALID_KEYS = ["A", "S", "D", "W"];

  var myRole = null, myName = "", roomCode = null, roomData = null, pollInterval = null;
  var currentRoundNum = 0, roundTimers = [], signalStartPerf = 0, roundPhase = "IDLE";
  var activeDiscipline = "CLASSIC", targetKeyLetter = "A", hasSubmittedThisRound = false, isEvaluatingRound = false;

  function dbGet(p) { return fetch(DB_BASE + "/" + p + ".json").then(function (r) { if (!r.ok) throw new Error("Læsefejl " + r.status); return r.json(); }); }
  function dbSet(p, d) { return fetch(DB_BASE + "/" + p + ".json", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(function (r) { if (!r.ok) throw new Error("Skrivefejl " + r.status); return r.json(); }); }
  function dbPatch(p, d) { return fetch(DB_BASE + "/" + p + ".json", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(function (r) { if (!r.ok) throw new Error("Opdateringsfejl " + r.status); return r.json(); }); }
  function showError(m) { var e = document.getElementById("lobby-error"); if (e) e.textContent = m; }
  function clearAllTimers() { roundTimers.forEach(function (id) { clearTimeout(id); }); roundTimers = []; }

  function generateRoomCode() {
    var c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "";
    for (var i = 0; i < 4; i++) s += c.charAt(Math.floor(Math.random() * c.length));
    return s;
  }

  function buildRoundPayload(num, mode) {
    var disc = mode !== "MIX" ? mode : ["CLASSIC", "TARGET", "KEY", "FAKEOUT"][Math.floor(Math.random() * 4)];
    return {
      number: num, discipline: disc,
      delayMs: 1800 + Math.floor(Math.random() * 2700),
      fakeDelayMs: 900 + Math.floor(Math.random() * 1100),
      fakeColor: Math.random() < 0.5 ? "BLUE" : "PURPLE",
      targetX: 20 + Math.floor(Math.random() * 60),
      targetY: 24 + Math.floor(Math.random() * 52),
      requiredKey: VALID_KEYS[Math.floor(Math.random() * 4)],
      p1Result: null, p2Result: null, resolved: false, winner: null, summary: ""
    };
  }

  window.opretDuel = function () {
    var nameInput = document.getElementById("player-name").value.trim();
    var modeVal = document.getElementById("setting-mode").value;
    var roundsVal = parseInt(document.getElementById("setting-rounds").value, 10) || 5;
    var btn = document.getElementById("create-btn");

    if (!nameInput) { showError("Skriv dit navn i feltet øverst først!"); document.getElementById("player-name").focus(); return; }
    showError("");
    btn.disabled = true;
    btn.textContent = "Opretter duel...";

    myName = nameInput; myRole = "p1"; roomCode = generateRoomCode();
    var initialRoom = {
      gameType: "reflex", code: roomCode, status: "waiting", mode: modeVal,
      bestOf: roundsVal, targetWins: Math.ceil(roundsVal / 2),
      p1: { name: myName, score: 0, lastMs: null }, p2: null, round: null, matchWinner: null, createdAt: Date.now()
    };

    dbSet(roomCode, initialRoom).then(function () {
      roomData = initialRoom;
      enterWaitingRoom();
    }).catch(function (err) {
      showError("Fejl: " + (err.message || "Kunne ikke oprette lobby"));
      btn.disabled = false;
      btn.textContent = "Opret 1v1 duel";
    });
  };

  window.deltagDuel = function () {
    var nameInput = document.getElementById("player-name").value.trim();
    var codeInput = document.getElementById("room-code-input").value.trim().toUpperCase();
    var btn = document.getElementById("join-btn");

    if (!nameInput) { showError("Skriv dit navn i feltet øverst først!"); document.getElementById("player-name").focus(); return; }
    if (codeInput.length !== 4) { showError("Indtast en gyldig 4-bogstavs kode!"); return; }

    showError("");
    btn.disabled = true;
    btn.textContent = "Joiner...";

    dbGet(codeInput).then(function (data) {
      if (!data) { showError("Lobbyen blev ikke fundet."); btn.disabled = false; btn.textContent = "Deltag"; return; }
      if (data.gameType !== "reflex") { showError("Koden hører til et andet spil."); btn.disabled = false; btn.textContent = "Deltag"; return; }
      if (data.p2) { showError("Lobbyen er fuld (2/2)."); btn.disabled = false; btn.textContent = "Deltag"; return; }

      myName = nameInput; myRole = "p2"; roomCode = codeInput;
      return dbPatch(roomCode, { p2: { name: myName, score: 0, lastMs: null } }).then(enterWaitingRoom);
    }).catch(function (err) {
      showError("Fejl: " + (err.message || "Prøv igen"));
      btn.disabled = false;
      btn.textContent = "Deltag";
    });
  };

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
    syncRoomState();
    pollInterval = setInterval(syncRoomState, 400);
  }

  document.getElementById("copy-code-btn").addEventListener("click", function () {
    if (navigator.clipboard) navigator.clipboard.writeText(roomCode);
    var fb = document.getElementById("copy-feedback");
    fb.textContent = "Kode kopieret! Send den til din modstander.";
    setTimeout(function () { fb.textContent = ""; }, 2500);
  });

  document.getElementById("lobby-mode-select").addEventListener("change", function (e) {
    if (myRole === "p1" && roomCode) dbPatch(roomCode, { mode: e.target.value });
  });

  document.getElementById("host-start-btn").addEventListener("click", function () {
    if (myRole !== "p1" || !roomData || !roomData.p2) return;
    dbPatch(roomCode, { status: "playing", round: buildRoundPayload(1, roomData.mode) }).then(syncRoomState);
  });

  function syncRoomState() {
    if (!roomCode) return;
    dbGet(roomCode).then(function (data) {
      if (!data) return;
      roomData = data;

      if (roomData.status === "waiting") {
        document.getElementById("lobby-mode-select").value = roomData.mode;
        document.getElementById("waiting-rules-info").textContent = MODE_NAMES[roomData.mode] + " · Bedst af " + roomData.bestOf + " (Først til " + roomData.targetWins + ")";
        document.getElementById("slot-p1-name").textContent = roomData.p1 ? roomData.p1.name : "Spiller 1";
        var p2Slot = document.getElementById("slot-p2"), startBtn = document.getElementById("host-start-btn");
        if (roomData.p2) {
          p2Slot.classList.remove("empty");
          document.getElementById("slot-p2-name").textContent = roomData.p2.name;
          if (myRole === "p1") { startBtn.disabled = false; startBtn.textContent = "START 1v1 DUEL NU ⚡"; }
        } else {
          p2Slot.classList.add("empty");
          document.getElementById("slot-p2-name").textContent = "Venter på modstander...";
          if (myRole === "p1") { startBtn.disabled = true; startBtn.textContent = "VENTER PÅ MODSTANDER..."; }
        }
        return;
      }

      document.getElementById("waiting-screen").classList.add("hidden");
      document.getElementById("game-screen").classList.remove("hidden");
      updateScoreboardUI(roomData);

      if (roomData.status === "finished") { clearAllTimers(); showGameOverModal(roomData); return; }
      document.getElementById("gameover-modal").classList.add("hidden");

      if (roomData.round && roomData.round.number !== currentRoundNum) {
        currentRoundNum = roomData.round.number;
        isEvaluatingRound = false;
        startLocalRound(roomData.round);
      }
      if (myRole === "p1" && roomData.round && !roomData.round.resolved && !isEvaluatingRound) evaluateRoundAsHost(roomData);
      if (roomData.round && roomData.round.resolved) showRoundResult(roomData.round);
    }).catch(function () {});
  }

  function renderPips(id, score, target) {
    var el = document.getElementById(id); el.innerHTML = "";
    for (var i = 0; i < target; i++) {
      var p = document.createElement("span");
      p.className = i < score ? "pip won" : "pip";
      el.appendChild(p);
    }
  }

  function updateScoreboardUI(d) {
    var p1 = d.p1 || { name: "Spiller 1", score: 0, lastMs: null }, p2 = d.p2 || { name: "Spiller 2", score: 0, lastMs: null };
    document.getElementById("hud-p1-label").textContent = myRole === "p1" ? "DIG (HOST)" : "MODSTANDER";
    document.getElementById("hud-p2-label").textContent = myRole === "p2" ? "DIG" : "MODSTANDER";
    document.getElementById("hud-p1-name").textContent = p1.name;
    document.getElementById("hud-p2-name").textContent = p2.name;
    renderPips("hud-p1-pips", p1.score, d.targetWins);
    renderPips("hud-p2-pips", p2.score, d.targetWins);
    document.getElementById("hud-p1-ms").textContent = p1.lastMs === "FOUL" ? "TYVSTART!" : p1.lastMs ? p1.lastMs + " ms" : "— ms";
    document.getElementById("hud-p2-ms").textContent = p2.lastMs === "FOUL" ? "TYVSTART!" : p2.lastMs ? p2.lastMs + " ms" : "— ms";
    document.getElementById("hud-round-badge").textContent = "RUNDE " + (d.round ? d.round.number : 1);
    document.getElementById("hud-mode-badge").textContent = MODE_NAMES[d.mode] || d.mode;
    document.getElementById("hud-target-txt").textContent = "Først til " + d.targetWins;
  }

  function startLocalRound(round) {
    clearAllTimers();
    hasSubmittedThisRound = false; roundPhase = "WAITING"; activeDiscipline = round.discipline; targetKeyLetter = round.requiredKey;
    var pad = document.getElementById("reaction-pad"), badge = document.getElementById("pad-badge"), title = document.getElementById("pad-title"), sub = document.getElementById("pad-subtitle");
    var targetBtn = document.getElementById("snap-target-btn"), keyWrap = document.getElementById("key-buttons-wrap");
    document.getElementById("round-result-banner").classList.add("hidden");
    targetBtn.classList.add("hidden"); keyWrap.classList.add("hidden");
    pad.className = "reaction-pad state-wait";

    if (activeDiscipline === "CLASSIC") { badge.textContent = "⚡ KLASSISK GRØN"; title.textContent = "VENT PÅ GRØN..."; sub.textContent = "Tryk så snart skærmen bliver grøn!"; }
    else if (activeDiscipline === "TARGET") { badge.textContent = "🎯 TARGET SNAP"; title.textContent = "GØR KLAR..."; sub.textContent = "Ram den gule skydeskive så snart den dukker op!"; }
    else if (activeDiscipline === "KEY") { badge.textContent = "🔢 HURTIG TAST"; title.textContent = "HOLD ØJE MED SKÆRMEN..."; sub.textContent = "Tryk på det rigtige bogstav når det vises!"; }
    else if (activeDiscipline === "FAKEOUT") { badge.textContent = "🛑 FAKE-OUT FÆLDE"; title.textContent = "VENT PÅ GRØN (IKKE BLÅ/LILLA!)"; sub.textContent = "Lad dig ikke snyde af forkerte farver!"; }

    if (activeDiscipline === "FAKEOUT") {
      roundTimers.push(setTimeout(function () {
        if (hasSubmittedThisRound || roundPhase === "ACTIVE") return;
        roundPhase = "FAKE";
        pad.className = round.fakeColor === "BLUE" ? "reaction-pad state-fake-blue" : "reaction-pad state-fake-purple";
        title.textContent = round.fakeColor === "BLUE" ? "BLÅ! IKKE TRYK!" : "LILLA! IKKE TRYK!";
        sub.textContent = "DET ER EN FÆLDE! VENT PÅ GRØN!";
      }, round.fakeDelayMs));
    }

    var wait = activeDiscipline === "FAKEOUT" ? round.fakeDelayMs + round.delayMs : round.delayMs;
    roundTimers.push(setTimeout(function () {
      if (hasSubmittedThisRound) return;
      roundPhase = "ACTIVE"; signalStartPerf = performance.now();
      if (activeDiscipline === "CLASSIC" || activeDiscipline === "FAKEOUT") {
        pad.className = "reaction-pad state-go"; title.textContent = "TRYK NU!!"; sub.textContent = "HURTIGST VINDER!";
      } else if (activeDiscipline === "TARGET") {
        pad.className = "reaction-pad state-target"; title.textContent = ""; sub.textContent = "";
        targetBtn.style.left = round.targetX + "%"; targetBtn.style.top = round.targetY + "%"; targetBtn.classList.remove("hidden");
      } else if (activeDiscipline === "KEY") {
        pad.className = "reaction-pad state-key"; title.textContent = "TRYK: [ " + targetKeyLetter + " ]";
        sub.textContent = "Tryk på knappen nedenfor eller på tastaturet!"; keyWrap.classList.remove("hidden");
      }
    }, wait));
  }

  function submitPlayerAttempt(res) {
    if (hasSubmittedThisRound || !roomData || !roomData.round || roomData.round.resolved) return;
    hasSubmittedThisRound = true; roundPhase = "SUBMITTED"; clearAllTimers();
    var pad = document.getElementById("reaction-pad"), title = document.getElementById("pad-title"), sub = document.getElementById("pad-subtitle");
    document.getElementById("snap-target-btn").classList.add("hidden"); document.getElementById("key-buttons-wrap").classList.add("hidden");

    if (res.foul) { pad.className = "reaction-pad state-foul"; title.textContent = "TYVSTART! ❌"; sub.textContent = res.reason || "Du reagerede for tidligt!"; }
    else { pad.className = "reaction-pad state-locked"; title.textContent = res.ms + " ms ⚡"; sub.textContent = "Venter på modstanderens resultat..."; }

    var patch = {}; patch[myRole === "p1" ? "p1Result" : "p2Result"] = res;
    dbPatch(roomCode + "/round", patch);
  }

  document.getElementById("reaction-pad").addEventListener("pointerdown", function (e) {
    if (e.target.closest("#snap-target-btn") || e.target.closest(".reflex-key-btn")) return;
    if (hasSubmittedThisRound || !roomData || !roomData.round || roomData.round.resolved) return;
    if (roundPhase === "WAITING" || roundPhase === "FAKE") {
      submitPlayerAttempt({ foul: true, ms: 9999, reason: roundPhase === "FAKE" ? "Du faldt i fælden på en forkert farve!" : "Du trykkede før signalet!" });
    } else if (roundPhase === "ACTIVE" && (activeDiscipline === "CLASSIC" || activeDiscipline === "FAKEOUT")) {
      submitPlayerAttempt({ foul: false, ms: Math.max(1, Math.round(performance.now() - signalStartPerf)) });
    }
  });

  document.getElementById("snap-target-btn").addEventListener("pointerdown", function (e) {
    e.stopPropagation();
    if (roundPhase === "ACTIVE" && activeDiscipline === "TARGET") submitPlayerAttempt({ foul: false, ms: Math.max(1, Math.round(performance.now() - signalStartPerf)) });
  });

  document.querySelectorAll(".reflex-key-btn").forEach(function (btn) {
    btn.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      if (roundPhase !== "ACTIVE" || activeDiscipline !== "KEY") return;
      var pressed = btn.dataset.key;
      if (pressed === targetKeyLetter) submitPlayerAttempt({ foul: false, ms: Math.max(1, Math.round(performance.now() - signalStartPerf)) });
      else submitPlayerAttempt({ foul: true, ms: 9999, reason: "Forkert tast (" + pressed + ")! Du skulle trykke " + targetKeyLetter + "." });
    });
  });

  window.addEventListener("keydown", function (e) {
    if (!roomData || roomData.status !== "playing" || hasSubmittedThisRound || !roomData.round || roomData.round.resolved) return;
    var key = e.key.toUpperCase();
    if (roundPhase === "WAITING" || roundPhase === "FAKE") {
      if (e.code === "Space" || VALID_KEYS.indexOf(key) !== -1) { e.preventDefault(); submitPlayerAttempt({ foul: true, ms: 9999, reason: "Du trykkede før signalet!" }); }
    } else if (roundPhase === "ACTIVE") {
      if ((activeDiscipline === "CLASSIC" || activeDiscipline === "FAKEOUT") && e.code === "Space") {
        e.preventDefault(); submitPlayerAttempt({ foul: false, ms: Math.max(1, Math.round(performance.now() - signalStartPerf)) });
      } else if (activeDiscipline === "KEY" && VALID_KEYS.indexOf(key) !== -1) {
        e.preventDefault();
        if (key === targetKeyLetter) submitPlayerAttempt({ foul: false, ms: Math.max(1, Math.round(performance.now() - signalStartPerf)) });
        else submitPlayerAttempt({ foul: true, ms: 9999, reason: "Forkert tast (" + key + ")! Du skulle trykke " + targetKeyLetter + "." });
      }
    }
  });

  function evaluateRoundAsHost(data) {
    var r = data.round, p1R = r.p1Result, p2R = r.p2Result;
    var p1F = p1R && p1R.foul, p2F = p2R && p2R.foul;
    if (!p1F && !p2F && (!p1R || !p2R)) return;

    isEvaluatingRound = true;
    var winner = p1F ? "p2" : p2F ? "p1" : (p1R.ms <= p2R.ms ? "p1" : "p2");
    var summary = p1F ? data.p1.name + " lavede tyvstart! Point til " + data.p2.name + "."
      : p2F ? data.p2.name + " lavede tyvstart! Point til " + data.p1.name + "."
      : winner === "p1" ? data.p1.name + " (" + p1R.ms + " ms) slog " + data.p2.name + " (" + p2R.ms + " ms)!"
      : data.p2.name + " (" + p2R.ms + " ms) slog " + data.p1.name + " (" + p1R.ms + " ms)!";

    var s1 = data.p1.score + (winner === "p1" ? 1 : 0), s2 = data.p2.score + (winner === "p2" ? 1 : 0);
    Promise.all([
      dbPatch(roomCode + "/round", { resolved: true, winner: winner, summary: summary }),
      dbPatch(roomCode + "/p1", { score: s1, lastMs: p1F ? "FOUL" : p1R ? p1R.ms : null }),
      dbPatch(roomCode + "/p2", { score: s2, lastMs: p2F ? "FOUL" : p2R ? p2R.ms : null })
    ]).then(function () {
      setTimeout(function () {
        if (s1 >= data.targetWins || s2 >= data.targetWins) dbPatch(roomCode, { status: "finished", matchWinner: s1 >= data.targetWins ? "p1" : "p2" });
        else dbPatch(roomCode, { round: buildRoundPayload(r.number + 1, data.mode) });
      }, 2800);
    });
  }

  function showRoundResult(round) {
    clearAllTimers(); roundPhase = "SUBMITTED";
    document.getElementById("snap-target-btn").classList.add("hidden"); document.getElementById("key-buttons-wrap").classList.add("hidden");
    document.getElementById("result-headline").textContent = round.winner === myRole ? "DU VANDT RUNDEN! 🔥" : "MODSTANDEREN VANDT RUNDEN!";
    document.getElementById("result-details").textContent = round.summary;
    document.getElementById("round-result-banner").classList.remove("hidden");
  }

  function showGameOverModal(data) {
    document.getElementById("gameover-title").textContent = data.matchWinner === myRole ? "DU VANDT DUELLEN! 🏆" : "DU TABTE DUELLEN! 💀";
    document.getElementById("gameover-stats").textContent = "Slutstilling: " + data.p1.name + " " + data.p1.score + " – " + data.p2.score + " " + data.p2.name;
    if (myRole === "p1") document.getElementById("rematch-host-section").classList.remove("hidden");
    else document.getElementById("rematch-guest-msg").classList.remove("hidden");
    document.getElementById("gameover-modal").classList.remove("hidden");
  }

  document.querySelectorAll(".mode-vote-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (myRole !== "p1" || !roomData) return;
      var m = btn.dataset.mode; currentRoundNum = 0; isEvaluatingRound = false;
      Promise.all([
        dbPatch(roomCode, { status: "playing", mode: m, matchWinner: null, round: buildRoundPayload(1, m) }),
        dbPatch(roomCode + "/p1", { score: 0, lastMs: null }),
        dbPatch(roomCode + "/p2", { score: 0, lastMs: null })
      ]);
    });
  });
})();
