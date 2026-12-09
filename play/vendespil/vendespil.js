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

  var CATEGORY_LABELS = {
    YOUTUBERE: "📺 YouTubere",
    MUSIKERE: "🎵 Musikere",
    PERSONLIG: "🏠 Personlig",
    RANDOM: "🎲 Random (Alle)"
  };

 var CHARACTER_CATEGORIES = {
    YOUTUBERE: {
      folder: "../billeder/youtubere/",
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
      folder: "../billeder/musikere/",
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
      folder: "../billeder/personlig/",
      people: [
        { name: "Spiller 1", img: "spiller1.jpg" },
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
    var rawList = [];
    if (categoryKey && categoryKey !== "RANDOM" && CHARACTER_CATEGORIES[categoryKey]) {
      var cat = CHARACTER_CATEGORIES[categoryKey];
      cat.people.forEach(function (p, idx) {
        rawList.push({ id: categoryKey.toLowerCase() + "_" + idx, name: p.name, img: cat.folder + p.img });
      });
    } else {
      Object.keys(CHARACTER_CATEGORIES).forEach(function (key) {
        var cat = CHARACTER_CATEGORIES[key];
        cat.people.forEach(function (p, idx) {
          rawList.push({ id: key.toLowerCase() + "_" + idx, name: p.name, img: cat.folder + p.img });
        });
      });
    }
    var seen = {};
    return rawList.filter(function (item) {
      var k = item.name.trim().toLowerCase();
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    });
  }

  function createFallbackAvatar(name) {
    var initial = (name || "?").charAt(0).toUpperCase();
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">' +
      '<rect width="100%" height="100%" fill="#1e293b"/>' +
      '<text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#f8fafc" font-family="Montserrat, sans-serif" font-size="76" font-weight="900">' + initial + '</text>' +
      '</svg>';
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  function attachFallback(imgEl, personName) {
    imgEl.onerror = function () {
      imgEl.onerror = null;
      imgEl.src = createFallbackAvatar(personName);
    };
  }

  function shuffleArray(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  function buildSmartShuffledDeck(categoryKey, cardCount) {
    var totalPairs = Math.floor(cardCount / 2);
    var pool = getPoolForCategory(categoryKey);
    if (pool.length < totalPairs) {
      var extra = shuffleArray(getPoolForCategory("RANDOM"));
      extra.forEach(function (p) {
        if (pool.length < totalPairs && !pool.some(function (x) { return x.name === p.name; })) pool.push(p);
      });
    }

    var chosen = shuffleArray(pool).slice(0, totalPairs);
    var baseDeck = chosen.concat(chosen).map(function (p) {
      return { id: p.id, name: p.name, img: p.img, matchedBy: null };
    });

    var cols = cardCount === 30 ? 6 : 5;
    var bestDeck = shuffleArray(baseDeck);

    for (var attempt = 0; attempt < 80; attempt++) {
      var candidate = shuffleArray(baseDeck);
      var adjacentPairs = 0;
      for (var i = 0; i < candidate.length; i++) {
        if ((i + 1) % cols !== 0 && i + 1 < candidate.length && candidate[i].id === candidate[i + 1].id) {
          adjacentPairs++;
        }
        if (i + cols < candidate.length && candidate[i].id === candidate[i + cols].id) {
          adjacentPairs++;
        }
      }
      bestDeck = candidate;
      if (adjacentPairs === 0) break;
    }
    return bestDeck;
  }

  function dbGet(p) { return fetch(DB_BASE + "/" + p + ".json").then(function (r) { if (!r.ok) throw new Error("Læsefejl " + r.status); return r.json(); }); }
  function dbSet(p, d) { return fetch(DB_BASE + "/" + p + ".json", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(function (r) { if (!r.ok) throw new Error("Skrivefejl " + r.status); return r.json(); }); }
  function dbPatch(p, d) { return fetch(DB_BASE + "/" + p + ".json", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }).then(function (r) { if (!r.ok) throw new Error("Opdateringsfejl " + r.status); return r.json(); }); }

  var soundEnabled = true, audioCtx = null;
  function playTone(f1, f2, dur, type) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      var osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(f1, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(f2, audioCtx.currentTime + dur);
      gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + dur);
    } catch (e) {}
  }

  var selectedCategory = "YOUTUBERE";
  var selectedCardCount = 20;
  var myRole = null, myName = "", roomCode = null, roomData = null, pollTimer = null;
  var isResolvingTurn = false, isResolvingRps = false, renderedDeckSignature = "";

  function showError(msg) {
    var el = document.getElementById("lobby-error");
    if (el) el.textContent = msg;
  }

  function generateRoomCode() {
    var c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "";
    for (var i = 0; i < 4; i++) s += c.charAt(Math.floor(Math.random() * c.length));
    return s;
  }

  function initMenu() {
    ["YOUTUBERE", "MUSIKERE", "PERSONLIG", "RANDOM"].forEach(function (catKey) {
      var pool = getPoolForCategory(catKey);
      var countEl = document.getElementById("count-" + catKey);
      if (countEl) countEl.textContent = pool.length + " personer";
      var thumbsEl = document.getElementById("thumbs-" + catKey);
      if (thumbsEl) {
        thumbsEl.innerHTML = "";
        pool.slice(0, 4).forEach(function (p) {
          var img = document.createElement("img");
          img.src = p.img; img.alt = p.name;
          attachFallback(img, p.name);
          thumbsEl.appendChild(img);
        });
      }
    });

    updatePreview("YOUTUBERE");

    document.querySelectorAll(".cat-tile").forEach(function (tile) {
      tile.addEventListener("click", function () {
        document.querySelectorAll(".cat-tile").forEach(function (t) { t.classList.remove("active"); });
        tile.classList.add("active");
        selectedCategory = tile.dataset.cat;
        updatePreview(selectedCategory);
        playTone(320, 460, 0.07, "triangle");
      });
    });

    document.querySelectorAll(".size-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll(".size-btn").forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        selectedCardCount = parseInt(btn.dataset.cards, 10) || 20;
        playTone(360, 520, 0.07, "triangle");
      });
    });
  }

  function updatePreview(catKey) {
    var pool = getPoolForCategory(catKey);
    document.getElementById("preview-cat-label").textContent = CATEGORY_LABELS[catKey] || catKey;
    document.getElementById("preview-cat-count").textContent = pool.length + " personer i puljen";
    var grid = document.getElementById("preview-board-grid");
    grid.innerHTML = "";
    pool.slice(0, 8).forEach(function (p) {
      var card = document.createElement("div");
      card.className = "preview-mini-card";
      card.innerHTML = '<img src="' + p.img + '" alt="' + p.name + '"><span>' + p.name + '</span>';
      attachFallback(card.querySelector("img"), p.name);
      grid.appendChild(card);
    });
  }
    document.getElementById("create-1v1-btn").addEventListener("click", function () {
    var nameInput = document.getElementById("player-name").value.trim();
    if (!nameInput) {
      showError("Skriv dit navn i feltet øverst først!");
      document.getElementById("player-name").focus();
      return;
    }

    var btn = document.getElementById("create-1v1-btn");
    showError("");
    btn.disabled = true;
    btn.textContent = "Opretter lobby...";

    myName = nameInput;
    myRole = "p1";
    roomCode = generateRoomCode();

    var deck = buildSmartShuffledDeck(selectedCategory, selectedCardCount);
    var initialRoom = {
      gameType: "vendespil",
      code: roomCode,
      status: "waiting",
      category: selectedCategory,
      cardCount: selectedCardCount,
      p1: { name: myName, score: 0 },
      p2: null,
      rps: { p1Choice: null, p2Choice: null, round: 1, note: "" },
      turn: "p1",
      flippedIndices: [],
      streak: false,
      deck: deck,
      createdAt: Date.now()
    };

    dbSet(roomCode, initialRoom).then(function () {
      roomData = initialRoom;
      enterLobby();
    }).catch(function (err) {
      showError("Fejl: " + (err.message || "Kunne ikke oprette spil"));
      btn.disabled = false;
      btn.textContent = "Opret 1v1 Vendespil 🃏";
    });
  });

  document.getElementById("join-1v1-btn").addEventListener("click", function () {
    var nameInput = document.getElementById("player-name").value.trim();
    var codeInput = document.getElementById("room-code-input").value.trim().toUpperCase();

    if (!nameInput) {
      showError("Skriv dit navn i feltet øverst først!");
      document.getElementById("player-name").focus();
      return;
    }
    if (codeInput.length !== 4) {
      showError("Indtast en gyldig 4-bogstavs kode!");
      return;
    }

    var btn = document.getElementById("join-1v1-btn");
    showError("");
    btn.disabled = true;
    btn.textContent = "Joiner...";

    dbGet(codeInput).then(function (data) {
      if (!data) { showError("Lobbyen blev ikke fundet."); btn.disabled = false; btn.textContent = "Deltag"; return; }
      if (data.gameType !== "vendespil") { showError("Koden hører til et andet spil."); btn.disabled = false; btn.textContent = "Deltag"; return; }
      if (data.p2) { showError("Lobbyen er allerede fuld (2/2)."); btn.disabled = false; btn.textContent = "Deltag"; return; }

      myName = nameInput;
      myRole = "p2";
      roomCode = codeInput;

      return dbPatch(roomCode, {
        status: "rps",
        p2: { name: myName, score: 0 }
      }).then(enterLobby);
    }).catch(function (err) {
      showError("Fejl: " + (err.message || "Kunne ikke joine"));
      btn.disabled = false;
      btn.textContent = "Deltag";
    });
  });

  function enterLobby() {
    document.getElementById("menu-screen").classList.add("hidden");
    document.getElementById("waiting-screen").classList.remove("hidden");
    document.getElementById("display-room-code").textContent = roomCode;
    syncRoom();
    pollTimer = setInterval(syncRoom, 450);
  }

  document.getElementById("copy-code-btn").addEventListener("click", function () {
    if (navigator.clipboard) navigator.clipboard.writeText(roomCode);
    var fb = document.getElementById("copy-feedback");
    fb.textContent = "Kode kopieret! Send den til din modstander.";
    setTimeout(function () { fb.textContent = ""; }, 2500);
  });

  var RPS_ICONS = { ROCK: "✊", SCISSORS: "✌️", PAPER: "🖐️" };

  document.querySelectorAll(".rps-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (!roomData || roomData.status !== "rps") return;
      var myChoiceField = myRole === "p1" ? "p1Choice" : "p2Choice";
      if (roomData.rps && roomData.rps[myChoiceField]) return;

      var choice = btn.dataset.choice;
      document.querySelectorAll(".rps-btn").forEach(function (b) { b.disabled = true; });
      btn.classList.add("selected");
      playTone(400, 600, 0.08, "triangle");

      var patch = {};
      patch[myChoiceField] = choice;
      dbPatch(roomCode + "/rps", patch);
    });
  });

  function evaluateRpsAsHost(data) {
    var rps = data.rps || {};
    if (!rps.p1Choice || !rps.p2Choice || isResolvingRps) return;
    isResolvingRps = true;

    var c1 = rps.p1Choice, c2 = rps.p2Choice;
    if (c1 === c2) {
      dbPatch(roomCode + "/rps", {
        note: "Uafgjort (" + RPS_ICONS[c1] + " mod " + RPS_ICONS[c2] + ")! Vælg igen!"
      }).then(function () {
        setTimeout(function () {
          dbPatch(roomCode + "/rps", {
            p1Choice: null,
            p2Choice: null,
            round: (rps.round || 1) + 1
          }).then(function () { isResolvingRps = false; });
        }, 1600);
      });
      return;
    }

    var p1Wins =
      (c1 === "ROCK" && c2 === "SCISSORS") ||
      (c1 === "SCISSORS" && c2 === "PAPER") ||
      (c1 === "PAPER" && c2 === "ROCK");

    var starter = p1Wins ? "p1" : "p2";
    var winnerName = p1Wins ? data.p1.name : data.p2.name;

    dbPatch(roomCode + "/rps", {
      note: RPS_ICONS[c1] + " mod " + RPS_ICONS[c2] + " — " + winnerName + " vandt og starter!"
    }).then(function () {
      setTimeout(function () {
        dbPatch(roomCode, {
          status: "playing",
          turn: starter,
          flippedIndices: [],
          streak: false
        }).then(function () { isResolvingRps = false; });
      }, 2000);
    });
  }

  function syncRoom() {
    if (!roomCode) return;
    dbGet(roomCode).then(function (data) {
      if (!data) return;
      roomData = data;

      if (data.status === "waiting") {
        document.getElementById("waiting-rules-info").textContent =
          (CATEGORY_LABELS[data.category] || data.category) + " · " + data.cardCount + " brikker";
        document.getElementById("slot-p1-name").textContent = data.p1 ? data.p1.name : "Spiller 1";
        if (data.p2) {
          document.getElementById("slot-p2").classList.remove("empty");
          document.getElementById("slot-p2-name").textContent = data.p2.name;
        }
        return;
      }

      document.getElementById("waiting-screen").classList.add("hidden");

      if (data.status === "rps") {
        document.getElementById("game-screen").classList.add("hidden");
        document.getElementById("win-modal").classList.add("hidden");
        document.getElementById("rps-screen").classList.remove("hidden");
        renderRpsUI(data);
        if (myRole === "p1") evaluateRpsAsHost(data);
        return;
      }

      document.getElementById("rps-screen").classList.add("hidden");
      document.getElementById("game-screen").classList.remove("hidden");

      renderGameBoard(data);
      updateGameHud(data);

      if (myRole === "p1") {
        evaluateFlippedCardsAsHost(data);
      }

      if (data.status === "finished") {
        showWinModal(data);
      } else {
        document.getElementById("win-modal").classList.add("hidden");
      }
    }).catch(function () {});
  }

  function renderRpsUI(data) {
    var rps = data.rps || {};
    var myChoice = myRole === "p1" ? rps.p1Choice : rps.p2Choice;
    var oppChoice = myRole === "p1" ? rps.p2Choice : rps.p1Choice;
    var oppName = myRole === "p1" ? (data.p2 ? data.p2.name : "Modstander") : data.p1.name;

    document.getElementById("rps-p1-label").textContent = "DIG (" + myName + ")";
    document.getElementById("rps-p2-label").textContent = oppName;

    document.getElementById("rps-my-icon").textContent = myChoice ? RPS_ICONS[myChoice] : "❓";
    document.getElementById("rps-my-status").textContent = myChoice ? "Valgt!" : "Vælg dit træk";

    var bothPicked = Boolean(myChoice && oppChoice);
    document.getElementById("rps-opp-icon").textContent = bothPicked ? RPS_ICONS[oppChoice] : (oppChoice ? "✔️" : "❓");
    document.getElementById("rps-opp-status").textContent = bothPicked ? "Valgt!" : (oppChoice ? "Klar!" : "Tænker...");

    document.querySelectorAll(".rps-btn").forEach(function (btn) {
      btn.disabled = Boolean(myChoice);
      btn.classList.toggle("selected", btn.dataset.choice === myChoice);
    });

    var resBanner = document.getElementById("rps-result-banner");
    if (rps.note) {
      resBanner.textContent = rps.note;
      resBanner.classList.remove("hidden");
    } else {
      resBanner.classList.add("hidden");
    }
  }

  function renderGameBoard(data) {
    var deck = data.deck || [];
    var boardEl = document.getElementById("memory-board");
    var sig = data.cardCount + "_" + (deck[0] ? deck[0].id : "") + "_" + (deck[1] ? deck[1].id : "");

    if (renderedDeckSignature !== sig) {
      renderedDeckSignature = sig;
      boardEl.className = "memory-board cards-" + data.cardCount;
      boardEl.innerHTML = "";

      deck.forEach(function (card, index) {
        var cardEl = document.createElement("div");
        cardEl.className = "mem-card";
        cardEl.dataset.index = String(index);
        cardEl.innerHTML =
          '<div class="mem-card-inner">' +
            '<div class="mem-card-face mem-card-back"></div>' +
            '<div class="mem-card-face mem-card-front">' +
              '<img src="' + card.img + '" alt="' + card.name + '">' +
              '<div class="mem-card-name">' + card.name + '</div>' +
            '</div>' +
          '</div>';
        attachFallback(cardEl.querySelector("img"), card.name);

        cardEl.addEventListener("click", function () {
          handleOnlineCardClick(index);
        });

        boardEl.appendChild(cardEl);
      });
    }

    var flipped = data.flippedIndices || [];
    var isMyTurn = data.turn === myRole && data.status === "playing";
    boardEl.classList.toggle("not-my-turn", !isMyTurn);

    var cards = boardEl.querySelectorAll(".mem-card");
    cards.forEach(function (el, idx) {
      var cData = deck[idx];
      if (!cData) return;
      var isMatched = Boolean(cData.matchedBy);
      var isFlipped = flipped.indexOf(idx) !== -1;
      el.classList.toggle("matched", isMatched);
      el.classList.toggle("flipped", isFlipped || isMatched);
    });
  }

  function updateGameHud(data) {
    var p1 = data.p1 || { name: "Spiller 1", score: 0 };
    var p2 = data.p2 || { name: "Spiller 2", score: 0 };

    document.getElementById("hud-p1-role").textContent = myRole === "p1" ? "DIG (HOST)" : "MODSTANDER";
    document.getElementById("hud-p2-role").textContent = myRole === "p2" ? "DIG" : "MODSTANDER";
    document.getElementById("hud-p1-name").textContent = p1.name;
    document.getElementById("hud-p2-name").textContent = p2.name;
    document.getElementById("hud-p1-score").textContent = p1.score + " stik";
    document.getElementById("hud-p2-score").textContent = p2.score + " stik";

    document.getElementById("hud-p1-box").classList.toggle("active-turn", data.turn === "p1");
    document.getElementById("hud-p2-box").classList.toggle("active-turn", data.turn === "p2");

    var isMyTurn = data.turn === myRole;
    var activeName = data.turn === "p1" ? p1.name : p2.name;
    var turnBanner = document.getElementById("turn-banner");
    turnBanner.classList.toggle("my-turn", isMyTurn);
    document.getElementById("turn-text").textContent = isMyTurn ? "DIN TUR! VÆLG 2 KORT" : activeName.toUpperCase() + "S TUR...";

    var totalPairs = Math.floor(data.cardCount / 2);
    var pairsLeft = Math.max(0, totalPairs - (p1.score + p2.score));
    document.getElementById("hud-pairs-left").textContent = pairsLeft + " par tilbage";

    var streakEl = document.getElementById("streak-badge");
    if (data.streak && isMyTurn) {
      streakEl.classList.remove("hidden");
    } else {
      streakEl.classList.add("hidden");
    }
  }

  function handleOnlineCardClick(cardIndex) {
    if (!roomData || roomData.status !== "playing") return;
    if (roomData.turn !== myRole) return;

    var flipped = (roomData.flippedIndices || []).slice();
    if (flipped.length >= 2) return;
    if (flipped.indexOf(cardIndex) !== -1) return;

    var card = roomData.deck[cardIndex];
    if (!card || card.matchedBy) return;

    flipped.push(cardIndex);
    playTone(300, 460, 0.07, "triangle");

    roomData.flippedIndices = flipped;
    renderGameBoard(roomData);

    dbPatch(roomCode, { flippedIndices: flipped });
  }

  function evaluateFlippedCardsAsHost(data) {
    var flipped = data.flippedIndices || [];
    if (flipped.length !== 2 || isResolvingTurn) return;

    isResolvingTurn = true;
    var idx1 = flipped[0], idx2 = flipped[1];
    var card1 = data.deck[idx1], card2 = data.deck[idx2];
    var activeRole = data.turn;

    if (card1 && card2 && card1.id === card2.id) {
      setTimeout(function () {
        playTone(523.25, 783.99, 0.16, "sine");
        var newScore = (data[activeRole].score || 0) + 1;
        var totalPairs = Math.floor(data.cardCount / 2);
        var otherRole = activeRole === "p1" ? "p2" : "p1";
        var allFound = (newScore + (data[otherRole].score || 0)) >= totalPairs;

        var patches = {
          flippedIndices: [],
          streak: true,
          status: allFound ? "finished" : "playing"
        };
        patches["deck/" + idx1 + "/matchedBy"] = activeRole;
        patches["deck/" + idx2 + "/matchedBy"] = activeRole;
        patches[activeRole + "/score"] = newScore;

        dbPatch(roomCode, patches).then(function () {
          isResolvingTurn = false;
        });
      }, 650);
    } else {
      setTimeout(function () {
        playTone(210, 130, 0.12, "sawtooth");
        var nextTurn = activeRole === "p1" ? "p2" : "p1";
        dbPatch(roomCode, {
          flippedIndices: [],
          streak: false,
          turn: nextTurn
        }).then(function () {
          isResolvingTurn = false;
        });
      }, 1150);
    }
  }

  function showWinModal(data) {
    var p1 = data.p1, p2 = data.p2;
    var headline = document.getElementById("win-headline");
    if (p1.score === p2.score) {
      headline.textContent = "UAFGJORT! 🤝";
    } else {
      var winnerRole = p1.score > p2.score ? "p1" : "p2";
      headline.textContent = winnerRole === myRole ? "DU VANDT! 🏆" : "DU TABTE! 💀";
    }

    document.getElementById("win-scoreline").textContent =
      p1.name + " " + p1.score + " stik – " + p2.score + " stik " + p2.name;

    if (myRole === "p1") {
      document.getElementById("rematch-btn").classList.remove("hidden");
      document.getElementById("rematch-wait-txt").classList.add("hidden");
    } else {
      document.getElementById("rematch-btn").classList.add("hidden");
      document.getElementById("rematch-wait-txt").classList.remove("hidden");
    }

    document.getElementById("win-modal").classList.remove("hidden");
  }

  document.getElementById("rematch-btn").addEventListener("click", function () {
    if (myRole !== "p1" || !roomData) return;
    isResolvingTurn = false;
    isResolvingRps = false;
    var freshDeck = buildSmartShuffledDeck(roomData.category, roomData.cardCount);

    dbPatch(roomCode, {
      status: "rps",
      "p1/score": 0,
      "p2/score": 0,
      rps: { p1Choice: null, p2Choice: null, round: 1, note: "" },
      flippedIndices: [],
      streak: false,
      deck: freshDeck
    });
  });

  document.getElementById("leave-match-btn").addEventListener("click", function () {
    location.href = "index.html";
  });

  document.getElementById("sound-toggle-btn").addEventListener("click", function () {
    soundEnabled = !soundEnabled;
    this.textContent = soundEnabled ? "🔊" : "🔇";
  });

  initMenu();
})();
