(function () {
  // Mobil-menu toggle
  var navBtn = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.nav');
  if (navBtn && nav) {
    navBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      navBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.style.overflow = open ? 'hidden' : '';
    });
  }

  // Samme kategorier & billedstier som i Hvem er hvem?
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
        { name: "Håb", img: "haab.jpg" },
        { name: "idk", img: "idk.jpg" },
        { name: "Guldborg", img: "guldborg.jpg" },
        { name: "Matraws", img: "matraws.jpg" },
        { name: "Max Münster", img: "maxmunster.jpg" }
      ]
    },
    MUSIKERE: {
      folder: "../billeder/musikere/",
      people: [
        { name: "Taylor Swift", img: "taylorswift.jpg" },
        { name: "Drake", img: "drake.jpg" },
        { name: "The Weeknd", img: "theweeknd.jpg" },
        { name: "Billie Eilish", img: "billieeilish.jpg" },
        { name: "Justin Bieber", img: "justinbieber.jpg" },
        { name: "Ed Sheeran", img: "edsheeran.jpg" },
        { name: "Eminem", img: "eminem.jpg" },
        { name: "Rihanna", img: "rihanna.jpg" },
        { name: "Tobias Rahim", img: "tobiasrahim.jpg" },
        { name: "Gilli", img: "gilli.jpg" }
      ]
    },
    PERSONLIG: {
      folder: "../billeder/personlig/",
      people: [
        { name: "Tristan", img: "tristan.jpg" },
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
        rawList.push({
          id: categoryKey.toLowerCase() + "_" + idx,
          name: p.name,
          img: cat.folder + p.img
        });
      });
    } else {
      Object.keys(CHARACTER_CATEGORIES).forEach(function (key) {
        var cat = CHARACTER_CATEGORIES[key];
        cat.people.forEach(function (p, idx) {
          rawList.push({
            id: key.toLowerCase() + "_" + idx,
            name: p.name,
            img: cat.folder + p.img
          });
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
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  // Lydeffekter
  var soundEnabled = true;
  var audioCtx = null;

  function playTone(freqStart, freqEnd, duration, type) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) {}
  }

  function playMatchSound() {
    playTone(523.25, 783.99, 0.16, "sine");
  }

  function playWinFanfare() {
    if (!soundEnabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f, idx) {
      setTimeout(function () { playTone(f, f * 1.05, 0.22, "sine"); }, idx * 90);
    });
  }

  // Tilstand
  var selectedCategory = "YOUTUBERE";
  var selectedCardCount = 20;
  var flippedCards = [];
  var isBoardLocked = false;
  var matchedPairs = 0;
  var totalPairs = 10;
  var movesCount = 0;
  var secondsElapsed = 0;
  var timerInterval = null;
  var gameStarted = false;

  // Initialiser startmenuen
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
          img.src = p.img;
          img.alt = p.name;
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

  function formatTime(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function startTimer() {
    stopTimer();
    timerInterval = setInterval(function () {
      secondsElapsed++;
      document.getElementById("hud-timer").textContent = formatTime(secondsElapsed);
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function startMemoryGame() {
    stopTimer();
    flippedCards = [];
    isBoardLocked = false;
    matchedPairs = 0;
    movesCount = 0;
    secondsElapsed = 0;
    gameStarted = false;

    totalPairs = Math.floor(selectedCardCount / 2);

    // Hent personer fra valgt kategori; hvis der er færre end totalPairs (f.eks. 10 i Musikere og man vælger 30 brikker), fyld op fra alle kategorier
    var pool = getPoolForCategory(selectedCategory);
    if (pool.length < totalPairs) {
      var extraPool = shuffleArray(getPoolForCategory("RANDOM"));
      extraPool.forEach(function (person) {
        if (pool.length < totalPairs && !pool.some(function (p) { return p.name === person.name; })) {
          pool.push(person);
        }
      });
    }

    var chosenPeople = shuffleArray(pool).slice(0, totalPairs);
    var deck = shuffleArray(chosenPeople.concat(chosenPeople));

    document.getElementById("hud-pairs").textContent = "0 / " + totalPairs;
    document.getElementById("hud-moves").textContent = "0";
    document.getElementById("hud-timer").textContent = "00:00";

    var boardEl = document.getElementById("memory-board");
    boardEl.className = "memory-board cards-" + selectedCardCount;
    boardEl.innerHTML = "";

    deck.forEach(function (person) {
      var cardEl = document.createElement("div");
      cardEl.className = "mem-card";
      cardEl.dataset.personId = person.id;

      cardEl.innerHTML =
        '<div class="mem-card-inner">' +
          '<div class="mem-card-face mem-card-back"></div>' +
          '<div class="mem-card-face mem-card-front">' +
            '<img src="' + person.img + '" alt="' + person.name + '">' +
            '<div class="mem-card-name">' + person.name + '</div>' +
          '</div>' +
        '</div>';

      attachFallback(cardEl.querySelector("img"), person.name);

      cardEl.addEventListener("click", function () {
        handleCardClick(cardEl);
      });

      boardEl.appendChild(cardEl);
    });

    document.getElementById("menu-screen").classList.add("hidden");
    document.getElementById("win-modal").classList.add("hidden");
    document.getElementById("game-screen").classList.remove("hidden");
  }

  function handleCardClick(cardEl) {
    if (isBoardLocked) return;
    if (cardEl.classList.contains("flipped") || cardEl.classList.contains("matched")) return;

    if (!gameStarted) {
      gameStarted = true;
      startTimer();
    }

    cardEl.classList.add("flipped");
    flippedCards.push(cardEl);
    playTone(280, 440, 0.07, "triangle");

    if (flippedCards.length === 2) {
      movesCount++;
      document.getElementById("hud-moves").textContent = String(movesCount);
      isBoardLocked = true;

      var first = flippedCards[0];
      var second = flippedCards[1];

      if (first.dataset.personId === second.dataset.personId) {
        setTimeout(function () {
          first.classList.add("matched");
          second.classList.add("matched");
          flippedCards = [];
          isBoardLocked = false;
          matchedPairs++;
          document.getElementById("hud-pairs").textContent = matchedPairs + " / " + totalPairs;
          playMatchSound();

          if (matchedPairs === totalPairs) {
            handleWin();
          }
        }, 320);
      } else {
        setTimeout(function () {
          first.classList.remove("flipped");
          second.classList.remove("flipped");
          flippedCards = [];
          isBoardLocked = false;
          playTone(210, 130, 0.12, "sawtooth");
        }, 850);
      }
    }
  }

  function handleWin() {
    stopTimer();
    playWinFanfare();
    var accuracy = Math.min(100, Math.round((totalPairs / Math.max(1, movesCount)) * 100));

    document.getElementById("win-category-tag").textContent =
      (CATEGORY_LABELS[selectedCategory] || selectedCategory) + " · " + selectedCardCount + " BRIKKER";
    document.getElementById("win-time").textContent = formatTime(secondsElapsed);
    document.getElementById("win-moves").textContent = String(movesCount);
    document.getElementById("win-accuracy").textContent = accuracy + "%";

    setTimeout(function () {
      document.getElementById("win-modal").classList.remove("hidden");
    }, 450);
  }

  // Knapper
  document.getElementById("start-memory-btn").addEventListener("click", startMemoryGame);
  document.getElementById("restart-game-btn").addEventListener("click", startMemoryGame);
  document.getElementById("play-again-btn").addEventListener("click", startMemoryGame);

  document.getElementById("back-menu-btn").addEventListener("click", function () {
    stopTimer();
    document.getElementById("game-screen").classList.add("hidden");
    document.getElementById("menu-screen").classList.remove("hidden");
  });

  document.getElementById("win-menu-btn").addEventListener("click", function () {
    stopTimer();
    document.getElementById("win-modal").classList.add("hidden");
    document.getElementById("game-screen").classList.add("hidden");
    document.getElementById("menu-screen").classList.remove("hidden");
  });

  document.getElementById("sound-toggle-btn").addEventListener("click", function () {
    soundEnabled = !soundEnabled;
    this.textContent = soundEnabled ? "🔊" : "🔇";
  });

  initMenu();
})();

