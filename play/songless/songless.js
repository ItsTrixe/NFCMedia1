/* =========================================
   NFCMedia Play – Songless Logic
   Bruger iTunes Search API (30s previews)
   ========================================= */

const CLIP_DURATIONS = [0.1, 0.5, 1.5, 4, 10, 30];
const MAX_GUESSES = CLIP_DURATIONS.length;
const XP_REWARDS = [150, 110, 80, 55, 35, 20];

const RANKS = [
  { name: 'Bronze',   minXP: 0,    icon: '🥉' },
  { name: 'Sølv',     minXP: 150,  icon: '🥈' },
  { name: 'Guld',     minXP: 400,  icon: '🥇' },
  { name: 'Platin',   minXP: 800,  icon: '💎' },
  { name: 'Diamant',  minXP: 1400, icon: '👑' },
  { name: 'Legende',  minXP: 2400, icon: '🔥' }
];

// Søgeord pr. genre/årti til iTunes Search API
const GENRE_QUERIES = {
  all:    ['top hits 2024', 'billboard hot 100', 'greatest hits pop'],
  dansk:  ['dansk pop hits', 'gilli', 'lukas graham', 'rasmus seebach', 'tobias rahim', 'medina'],
  pop:    ['pop hits', 'dua lipa', 'the weeknd', 'taylor swift', 'bruno mars'],
  hiphop: ['hip hop hits', 'drake', 'kendrick lamar', 'travis scott', 'eminem'],
  rock:   ['classic rock hits', 'queen', 'foo fighters', 'arctic monkeys', 'linkin park'],
  '80s':  ['80s hits', 'michael jackson', 'madonna', 'a-ha', 'whitney houston'],
  '90s':  ['90s hits', 'oasis', 'nirvana', 'backstreet boys', 'spice girls'],
  '00s':  ['2000s hits', 'rihanna', 'outkast', 'coldplay', 'usher'],
  '10s':  ['2010s hits', 'ed sheeran', 'avicii', 'calvin harris', 'billie eilish']
};

const STORAGE_KEY = 'nfcmedia_songless_stats_v1';

// --- STATE ---
let stats = loadStats();
let selectedMode = 'daily';
let currentGameType = 'solo'; // 'solo' | '1v1'
let roomCode = '';
let roundNumber = 1;
let sessionScore = 0;

let currentSong = null;
let songPool = [];
let guessStep = 0; // 0..5
let guessHistory = []; // 'skip' | 'wrong:...' | 'correct'
let roundOver = false;
let selectedTrackFromList = null;

let clipTimeout = null;
let progressInterval = null;
let searchDebounce = null;

// --- DOM ELEMENTS ---
const viewMenu = document.getElementById('view-menu');
const viewLobby = document.getElementById('view-lobby');
const viewGame = document.getElementById('view-game');

const playerNameInput = document.getElementById('player-name');
const genreSelect = document.getElementById('genre-select');
const filterSection = document.getElementById('filter-section');
const menuError = document.getElementById('menu-error');

const audioPlayer = document.getElementById('audio-player');
const btnPlayClip = document.getElementById('btn-play-clip');
const playBtnIcon = document.getElementById('play-btn-icon');
const vinylDisc = document.getElementById('vinyl-disc');
const albumCover = document.getElementById('album-cover');
const vinylQuestion = document.getElementById('vinyl-question');
const clipStatus = document.getElementById('clip-status');
const timelineUnlocked = document.getElementById('timeline-unlocked');
const timelineProgress = document.getElementById('timeline-progress');

const guessesList = document.getElementById('guesses-list');
const songSearch = document.getElementById('song-search');
const autocompleteList = document.getElementById('autocomplete-list');
const btnSkip = document.getElementById('btn-skip');
const btnSubmitGuess = document.getElementById('btn-submit-guess');
const guessInputArea = document.getElementById('guess-input-area');

const roundResult = document.getElementById('round-result');
const resultTitle = document.getElementById('result-title');
const resultSongInfo = document.getElementById('result-song-info');
const resultXpInfo = document.getElementById('result-xp-info');
const sharePreview = document.getElementById('share-preview');
const btnCopyShare = document.getElementById('btn-copy-share');
const btnNextRound = document.getElementById('btn-next-round');
const shareFeedback = document.getElementById('share-feedback');

// --- INIT ---
function init() {
  if (stats.playerName) {
    playerNameInput.value = stats.playerName;
  }
  updateRankUI();
  bindEvents();
}

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    playerName: '',
    xp: 0,
    streak: 0,
    lastDailyDate: '',
    dailyHistory: {}
  };
}

function saveStats() {
  stats.playerName = playerNameInput.value.trim();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch (e) {}
}

function getRankInfo(xp) {
  let current = RANKS[0];
  let next = RANKS[1];
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXP) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  return { current, next };
}

function updateRankUI() {
  const { current, next } = getRankInfo(stats.xp);
  document.getElementById('menu-rank-icon').textContent = current.icon;
  document.getElementById('menu-rank-name').textContent = current.name;
  document.getElementById('menu-xp').textContent = stats.xp;
  document.getElementById('menu-streak').textContent = stats.streak;

  const fillEl = document.getElementById('menu-xp-fill');
  const nextEl = document.getElementById('menu-xp-next');

  if (next) {
    const pct = Math.min(100, Math.round(((stats.xp - current.minXP) / (next.minXP - current.minXP)) * 100));
    fillEl.style.width = `${pct}%`;
    nextEl.textContent = `${next.minXP - stats.xp} XP til ${next.name}`;
  } else {
    fillEl.style.width = '100%';
    nextEl.textContent = 'Maks rank opnået!';
  }
}

function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function seededRandom(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6D2B79F5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- EVENTS ---
function bindEvents() {
  document.querySelectorAll('.mode-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMode = btn.dataset.mode;
      filterSection.style.opacity = selectedMode === 'daily' ? '0.5' : '1';
      genreSelect.disabled = selectedMode === 'daily';
      menuError.textContent = '';
    });
  });

  // Start med Daily filter dimmed
  filterSection.style.opacity = '0.5';
  genreSelect.disabled = true;

  document.getElementById('btn-play-solo').addEventListener('click', () => {
    saveStats();
    currentGameType = 'solo';
    roomCode = '';
    roundNumber = 1;
    sessionScore = 0;
    startGame();
  });

  document.getElementById('btn-create-room').addEventListener('click', () => {
    saveStats();
    currentGameType = '1v1';
    roomCode = generateRoomCode();
    openLobby();
  });

  document.getElementById('btn-join-room').addEventListener('click', () => {
    const code = document.getElementById('join-code-input').value.trim().toUpperCase();
    if (code.length < 4) {
      menuError.textContent = 'Indtast en gyldig rumkode.';
      return;
    }
    saveStats();
    currentGameType = '1v1';
    roomCode = code;
    openLobby();
  });

  document.getElementById('btn-lobby-back').addEventListener('click', showMenu);
  document.getElementById('btn-game-back').addEventListener('click', showMenu);

  document.getElementById('btn-copy-code').addEventListener('click', () => {
    navigator.clipboard?.writeText(roomCode);
    document.getElementById('copy-feedback').textContent = 'Rumkode kopieret!';
  });

  document.getElementById('btn-start-1v1').addEventListener('click', () => {
    roundNumber = 1;
    sessionScore = 0;
    startGame();
  });

  btnPlayClip.addEventListener('click', playCurrentClip);
  btnSkip.addEventListener('click', handleSkip);
  btnSubmitGuess.addEventListener('click', handleGuess);
  btnNextRound.addEventListener('click', () => {
    if (selectedMode === 'daily') {
      showMenu();
      return;
    }
    roundNumber++;
    loadRound();
  });

  btnCopyShare.addEventListener('click', () => {
    navigator.clipboard?.writeText(sharePreview.textContent);
    shareFeedback.textContent = 'Resultat kopieret – send det til dine venner!';
  });

  // Live Autocomplete via iTunes Search API
  songSearch.addEventListener('input', () => {
    selectedTrackFromList = null;
    btnSubmitGuess.disabled = true;
    const q = songSearch.value.trim();
    clearTimeout(searchDebounce);
    if (q.length < 2) {
      autocompleteList.classList.add('hidden');
      return;
    }
    searchDebounce = setTimeout(() => fetchAutocomplete(q), 250);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) {
      autocompleteList.classList.add('hidden');
    }
  });
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function showView(view) {
  stopAudio();
  viewMenu.classList.add('hidden');
  viewLobby.classList.add('hidden');
  viewGame.classList.add('hidden');
  view.classList.remove('hidden');
}

function showMenu() {
  updateRankUI();
  showView(viewMenu);
}

function openLobby() {
  document.getElementById('lobby-code').textContent = roomCode;
  document.getElementById('lobby-player-name').textContent = stats.playerName || 'Dig';
  document.getElementById('lobby-filter-badge').textContent = genreSelect.options[genreSelect.selectedIndex].text;
  document.getElementById('copy-feedback').textContent = '';
  showView(viewLobby);
}

async function startGame() {
  showView(viewGame);
  document.getElementById('hud-score').textContent = sessionScore;
  const badge = document.getElementById('hud-mode-badge');
  badge.textContent = currentGameType === '1v1' ? `1v1 · ${roomCode}` : (selectedMode === 'daily' ? 'DAGLIG' : 'UNLIMITED');

  await buildSongPool();
  loadRound();
}

async function buildSongPool() {
  clipStatus.textContent = 'Henter sange...';
  btnPlayClip.disabled = true;

  const filterKey = selectedMode === 'daily' ? 'all' : genreSelect.value;
  const queries = GENRE_QUERIES[filterKey] || GENRE_QUERIES.all;
  const rng = selectedMode === 'daily'
    ? seededRandom(getTodayKey())
    : (currentGameType === '1v1' ? seededRandom(roomCode) : Math.random);

  const chosenQuery = queries[Math.floor(rng() * queries.length)];

  try {
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(chosenQuery)}&entity=song&limit=25&country=DK`);
    const data = await res.json();
    const valid = (data.results || []).filter(t => t.previewUrl && t.trackName && t.artistName);

    // Deterministisk shuffle for Daily og 1v1
    for (let i = valid.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [valid[i], valid[j]] = [valid[j], valid[i]];
    }
    songPool = valid;
  } catch (e) {
    clipStatus.textContent = 'Kunne ikke hente sange. Tjek din forbindelse.';
  }
}

function loadRound() {
  stopAudio();
  guessStep = 0;
  guessHistory = [];
  roundOver = false;
  selectedTrackFromList = null;

  document.getElementById('hud-round-badge').textContent = selectedMode === 'daily'
    ? getTodayKey()
    : `Runde ${roundNumber}`;

  if (!songPool.length) {
    clipStatus.textContent = 'Ingen sange fundet.';
    return;
  }

  currentSong = songPool[(roundNumber - 1) % songPool.length];
  audioPlayer.src = currentSong.previewUrl;
  audioPlayer.load();

  albumCover.classList.add('hidden');
  vinylQuestion.classList.remove('hidden');
  guessInputArea.classList.remove('hidden');
  roundResult.classList.add('hidden');
  shareFeedback.textContent = '';
  songSearch.value = '';
  btnSubmitGuess.disabled = true;
  btnPlayClip.disabled = false;

  updateTimelineUI();
  renderGuesses();
}

function renderGuesses() {
  guessesList.innerHTML = '';
  for (let i = 0; i < MAX_GUESSES; i++) {
    const div = document.createElement('div');
    div.className = 'guess-slot';
    const item = guessHistory[i];
    if (item === 'skip') {
      div.classList.add('skip');
      div.textContent = `↷ Sprunget over (${CLIP_DURATIONS[i]}s)`;
    } else if (item && item.startsWith('wrong:')) {
      div.classList.add('wrong');
      div.textContent = `✕ ${item.slice(6)}`;
    } else if (item === 'correct') {
      div.classList.add('correct');
      div.textContent = `✓ ${currentSong.artistName} – ${currentSong.trackName}`;
    } else {
      div.textContent = `${i + 1}.`;
    }
    guessesList.appendChild(div);
  }
}

function updateTimelineUI() {
  const dur = CLIP_DURATIONS[Math.min(guessStep, MAX_GUESSES - 1)];
  const pct = (dur / 30) * 100;
  timelineUnlocked.style.width = `${Math.max(3, pct)}%`;
  timelineProgress.style.width = '0%';
  clipStatus.textContent = roundOver
    ? 'Hele 30s preview er låst op'
    : `Låst op: ${dur} sek.`;
}

function playCurrentClip() {
  if (!currentSong) return;
  stopAudio();

  const dur = roundOver ? 30 : CLIP_DURATIONS[guessStep];
  audioPlayer.currentTime = 0;
  audioPlayer.play().catch(() => {});

  playBtnIcon.textContent = '⏸';
  vinylDisc.classList.add('spinning');

  const start = Date.now();
  progressInterval = setInterval(() => {
    const elapsed = (Date.now() - start) / 1000;
    const pct = Math.min(100, (elapsed / 30) * 100);
    timelineProgress.style.width = `${pct}%`;
  }, 40);

  clipTimeout = setTimeout(() => {
    stopAudio();
  }, dur * 1000);
}

function stopAudio() {
  clearTimeout(clipTimeout);
  clearInterval(progressInterval);
  audioPlayer.pause();
  playBtnIcon.textContent = '▶';
  vinylDisc.classList.remove('spinning');
}

async function fetchAutocomplete(query) {
  try {
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=6&country=DK`);
    const data = await res.json();
    autocompleteList.innerHTML = '';
    if (!data.results || !data.results.length) {
      autocompleteList.classList.add('hidden');
      return;
    }
    data.results.forEach(track => {
      const item = document.createElement('div');
      item.className = 'auto-item';
      item.textContent = `${track.artistName} – ${track.trackName}`;
      item.addEventListener('click', () => {
        selectedTrackFromList = track;
        songSearch.value = `${track.artistName} – ${track.trackName}`;
        autocompleteList.classList.add('hidden');
        btnSubmitGuess.disabled = false;
      });
      autocompleteList.appendChild(item);
    });
    autocompleteList.classList.remove('hidden');
  } catch (e) {}
}

function handleSkip() {
  if (roundOver) return;
  stopAudio();
  guessHistory.push('skip');
  if (guessStep >= MAX_GUESSES - 1) {
    finishRound(false);
  } else {
    guessStep++;
    renderGuesses();
    updateTimelineUI();
  }
}

function handleGuess() {
  if (roundOver || !selectedTrackFromList) return;
  stopAudio();

  const guessTitle = selectedTrackFromList.trackName.toLowerCase();
  const targetTitle = currentSong.trackName.toLowerCase();
  const isCorrect =
    selectedTrackFromList.trackId === currentSong.trackId ||
    guessTitle === targetTitle;

  if (isCorrect) {
    guessHistory.push('correct');
    finishRound(true);
  } else {
    guessHistory.push(`wrong:${selectedTrackFromList.artistName} – ${selectedTrackFromList.trackName}`);
    songSearch.value = '';
    selectedTrackFromList = null;
    btnSubmitGuess.disabled = true;

    if (guessStep >= MAX_GUESSES - 1) {
      finishRound(false);
    } else {
      guessStep++;
      renderGuesses();
      updateTimelineUI();
    }
  }
}

function finishRound(won) {
  roundOver = true;
  renderGuesses();
  updateTimelineUI();

  // Vis albumcover
  if (currentSong.artworkUrl100) {
    albumCover.src = currentSong.artworkUrl100.replace('100x100', '300x300');
    albumCover.classList.remove('hidden');
    vinylQuestion.classList.add('hidden');
  }

  guessInputArea.classList.add('hidden');
  roundResult.classList.remove('hidden');

  const xpEarned = won ? XP_REWARDS[guessStep] : 0;
  if (won) {
    sessionScore += xpEarned;
    stats.xp += xpEarned;
    if (selectedMode === 'daily') {
      const today = getTodayKey();
      if (stats.lastDailyDate !== today) {
        stats.streak += 1;
        stats.lastDailyDate = today;
      }
    }
    saveStats();
    document.getElementById('hud-score').textContent = sessionScore;
  }

  resultTitle.textContent = won ? `🎉 RIGTIGT PÅ ${CLIP_DURATIONS[guessStep]}s!` : '😅 DESVÆRRE!';
  resultTitle.className = `result-title ${won ? 'win' : 'lose'}`;
  resultSongInfo.textContent = `${currentSong.artistName} – ${currentSong.trackName}`;
  resultXpInfo.textContent = won ? `+${xpEarned} XP optjent!` : 'Ingen XP denne runde – prøv igen!';

  const { current } = getRankInfo(stats.xp);
  const emojis = guessHistory.map(g => g === 'correct' ? '🟩' : (g === 'skip' ? '⬜' : '🟥')).join('');
  const shareText = `NFCMedia Songless ${selectedMode === 'daily' ? getTodayKey() : ''}\n${emojis}\nRank: ${current.icon} ${current.name} (${stats.xp} XP)`;

  if (selectedMode === 'daily') {
    sharePreview.textContent = shareText;
    sharePreview.classList.remove('hidden');
    btnCopyShare.classList.remove('hidden');
    btnNextRound.textContent = '← TILBAGE TIL MENU';
  } else {
    sharePreview.classList.add('hidden');
    btnCopyShare.classList.add('hidden');
    btnNextRound.textContent = 'NÆSTE SANG →';
  }
}

init();

