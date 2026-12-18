/* =========================================
   NFCMedia Play – Songless Logic
   Kæmpe sangpulje + Web Audio SFX + Daily Lock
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

// Stort, bredt udvalg af kunstnere & hits i alle kategorier
const GENRE_QUERIES = {
  all: [
    'top hits 2024', 'top hits 2023', 'billboard hot 100', 'global top 50',
    'the weeknd', 'dua lipa', 'bruno mars', 'taylor swift', 'ed sheeran',
    'drake', 'rihanna', 'coldplay', 'billie eilish', 'post malone',
    'harry styles', 'sabrina carpenter', 'olivia rodrigo', 'avicii',
    'calvin harris', 'imagine dragons', 'lady gaga', 'justin bieber'
  ],
  dansk: [
    'gilli', 'tobias rahim', 'lukas graham', 'rasmus seebach', 'medina',
    'kidd', 'kesi', 'benny jamz', 'artigeardit', 'lamin', 'suspekt',
    'nik & jay', 'christopher', 'mø', 'andreas odbjerg', 'burhan g',
    'thomas helmig', 'kim larsen', 'tv-2', 'd-a-d', 'nephew',
    'aphaca', 'blæst', 'mumle', 'annika', 'scarlet pleasure'
  ],
  pop: [
    'dua lipa', 'the weeknd', 'taylor swift', 'bruno mars', 'ariana grande',
    'harry styles', 'sabrina carpenter', 'olivia rodrigo', 'katy perry',
    'lady gaga', 'justin bieber', 'miley cyrus', 'shawn mendes',
    'charlie puth', 'doja cat', 'sza', 'adele', 'sam smith', 'sia',
    'maroon 5', 'onerepublic', 'chappell roan', 'tate mcrae', 'charli xcx'
  ],
  hiphop: [
    'drake', 'kendrick lamar', 'travis scott', 'eminem', 'kanye west',
    'j cole', '21 savage', 'future', 'metro boomin', 'lil uzi vert',
    'playboi carti', '50 cent', 'snoop dogg', 'tupac', 'notorious big',
    'jay-z', 'nas', 'lil wayne', 'nickioffset', 'nicki minaj',
    'cardi b', 'megan thee stallion', 'tyler the creator', 'a$ap rocky',
    'central cee', 'dave', 'stormzy', 'post malone', 'juice wrld', 'xxxtentacion'
  ],
  rock: [
    'queen', 'foo fighters', 'arctic monkeys', 'linkin park', 'nirvana',
    'red hot chili peppers', 'green day', 'blink-182', 'ac/dc', 'metallica',
    'guns n roses', 'bon jovi', 'the killers', 'oasis', 'coldplay',
    'muse', 'radiohead', 'system of a down', 'fall out boy', 'paramore',
    'my chemical romance', 'the rolling stones', 'led zeppelin', 'pink floyd'
  ],
  '80s': [
    'michael jackson', 'madonna', 'a-ha', 'whitney houston', 'prince',
    'cyndi lauper', 'toto', 'journey', 'bon jovi', 'phil collins',
    'depeche mode', 'duran duran', 'tears for fears', 'wham!', 'george michael',
    'bryan adams', 'bruce springsteen', 'queen 80s', 'rick astley', 'eurythmics'
  ],
  '90s': [
    'oasis', 'nirvana', 'backstreet boys', 'spice girls', 'britney spears',
    'red hot chili peppers 90s', 'green day 90s', 'tlc', 'destinys child',
    'dr dre', 'tupac', 'notorious big', 'will smith', 'robbie williams',
    'ace of base', 'aqua', 'blink-182', 'the prodigy', 'blur', 'no doubt'
  ],
  '00s': [
    'rihanna', 'outkast', 'coldplay', 'usher', '50 cent', 'eminem',
    'kanye west', 'beyonce', 'justin timberlake', 'black eyed peas',
    'akon', 'nelly', 'sean paul', 'avril lavigne', 'kelly clarkson',
    'amy winehouse', 'the killers', 'gorillaz', 'linkin park', 'flo rida'
  ],
  '10s': [
    'ed sheeran', 'avicii', 'calvin harris', 'billie eilish', 'drake',
    'bruno mars', 'the weeknd', 'dua lipa', 'david guetta', 'martin garrix',
    'kygo', 'the chainsmokers', 'twenty one pilots', 'imagine dragons',
    'shawn mendes', 'sam smith', 'sia', 'lorde', 'halsey', 'post malone'
  ]
};

const STORAGE_KEY = 'nfcmedia_songless_stats_v2';

// --- WEB AUDIO LYDEFFEKTER ---
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playSFX(type) {
  const ctx = getAudioCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  const tone = (freq, start, duration, wave = 'sine', gainVal = 0.08, endFreq = null) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now + start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + start + duration);
    gain.gain.setValueAtTime(gainVal, now + start);
    gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + duration);
  };

  if (type === 'click') {
    tone(520, 0, 0.05, 'triangle', 0.06, 320);
  } else if (type === 'skip') {
    tone(360, 0, 0.08, 'sine', 0.07, 240);
  } else if (type === 'wrong') {
    tone(220, 0, 0.14, 'sawtooth', 0.07, 150);
    tone(160, 0.12, 0.18, 'sawtooth', 0.07, 110);
  } else if (type === 'win') {
    tone(523.25, 0, 0.12, 'triangle', 0.09);     // C5
    tone(659.25, 0.1, 0.12, 'triangle', 0.09);   // E5
    tone(783.99, 0.2, 0.14, 'triangle', 0.09);   // G5
    tone(1046.5, 0.3, 0.35, 'triangle', 0.1);    // C6
  } else if (type === 'lose') {
    tone(300, 0, 0.16, 'triangle', 0.08, 260);
    tone(250, 0.16, 0.16, 'triangle', 0.08, 200);
    tone(180, 0.32, 0.3, 'triangle', 0.08, 120);
  }
}

// --- STATE ---
let stats = loadStats();
let selectedMode = 'daily';
let currentGameType = 'solo';
let roomCode = '';
let roundNumber = 1;
let sessionScore = 0;

let currentSong = null;
let songPool = [];
let guessStep = 0;
let guessHistory = [];
let roundOver = false;
let selectedTrackFromList = null;

let clipTimeout = null;
let progressInterval = null;
let searchDebounce = null;
let dailyTimerInterval = null;

// --- DOM ELEMENTS ---
const viewMenu = document.getElementById('view-menu');
const viewLobby = document.getElementById('view-lobby');
const viewGame = document.getElementById('view-game');

const playerNameInput = document.getElementById('player-name');
const genreSelect = document.getElementById('genre-select');
const filterSection = document.getElementById('filter-section');
const btnPlaySolo = document.getElementById('btn-play-solo');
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
  updateSoloButtonState();
  dailyTimerInterval = setInterval(updateSoloButtonState, 1000);
}

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('nfcmedia_songless_stats_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        playerName: parsed.playerName || '',
        xp: parsed.xp || 0,
        streak: parsed.streak || 0,
        lastDailyDate: parsed.lastDailyDate || '',
        playedIds: Array.isArray(parsed.playedIds) ? parsed.playedIds : []
      };
    }
  } catch (e) {}
  return {
    playerName: '',
    xp: 0,
    streak: 0,
    lastDailyDate: '',
    playedIds: []
  };
}

function saveStats() {
  stats.playerName = playerNameInput.value.trim();
  if (stats.playedIds.length > 150) {
    stats.playedIds = stats.playedIds.slice(-150);
  }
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

function getTimeUntilMidnight() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diff = Math.max(0, midnight - now);
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function isDailyLocked() {
  return stats.lastDailyDate === getTodayKey();
}

function updateSoloButtonState() {
  if (selectedMode === 'daily' && isDailyLocked()) {
    btnPlaySolo.disabled = true;
    btnPlaySolo.textContent = `🔒 TAGET I DAG · ${getTimeUntilMidnight()}`;
  } else {
    btnPlaySolo.disabled = false;
    btnPlaySolo.textContent = '▶ SPIL SOLO';
  }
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
      playSFX('click');
      document.querySelectorAll('.mode-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMode = btn.dataset.mode;
      filterSection.style.opacity = selectedMode === 'daily' ? '0.5' : '1';
      genreSelect.disabled = selectedMode === 'daily';
      menuError.textContent = '';
      updateSoloButtonState();
    });
  });

  filterSection.style.opacity = '0.5';
  genreSelect.disabled = true;

  btnPlaySolo.addEventListener('click', () => {
    if (selectedMode === 'daily' && isDailyLocked()) return;
    playSFX('click');
    saveStats();
    currentGameType = 'solo';
    roomCode = '';
    roundNumber = 1;
    sessionScore = 0;
    startGame();
  });

  document.getElementById('btn-create-room').addEventListener('click', () => {
    playSFX('click');
    saveStats();
    currentGameType = '1v1';
    roomCode = generateRoomCode();
    openLobby();
  });

  document.getElementById('btn-join-room').addEventListener('click', () => {
    playSFX('click');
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

  document.getElementById('btn-lobby-back').addEventListener('click', () => {
    playSFX('click');
    showMenu();
  });
  document.getElementById('btn-game-back').addEventListener('click', () => {
    playSFX('click');
    showMenu();
  });

  document.getElementById('btn-copy-code').addEventListener('click', () => {
    playSFX('click');
    navigator.clipboard?.writeText(roomCode);
    document.getElementById('copy-feedback').textContent = 'Rumkode kopieret!';
  });

  document.getElementById('btn-start-1v1').addEventListener('click', () => {
    playSFX('click');
    roundNumber = 1;
    sessionScore = 0;
    startGame();
  });

  btnPlayClip.addEventListener('click', () => {
    playSFX('click');
    playCurrentClip();
  });
  btnSkip.addEventListener('click', handleSkip);
  btnSubmitGuess.addEventListener('click', handleGuess);
  btnNextRound.addEventListener('click', () => {
    playSFX('click');
    if (selectedMode === 'daily') {
      showMenu();
      return;
    }
    roundNumber++;
    loadRound();
  });

  btnCopyShare.addEventListener('click', () => {
    playSFX('click');
    navigator.clipboard?.writeText(sharePreview.textContent);
    shareFeedback.textContent = 'Resultat kopieret – send det til dine venner!';
  });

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
  updateSoloButtonState();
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
  clipStatus.textContent = 'Henter et kæmpe udvalg af sange...';
  btnPlayClip.disabled = true;

  const filterKey = selectedMode === 'daily' ? 'all' : genreSelect.value;
  const allQueries = [...(GENRE_QUERIES[filterKey] || GENRE_QUERIES.all)];
  const rng = selectedMode === 'daily'
    ? seededRandom(getTodayKey())
    : (currentGameType === '1v1' ? seededRandom(roomCode) : Math.random);

  for (let i = allQueries.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [allQueries[i], allQueries[j]] = [allQueries[j], allQueries[i]];
  }
  const pickedQueries = allQueries.slice(0, 5);

  try {
    const responses = await Promise.all(
      pickedQueries.map(q =>
        fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=15&country=DK`)
          .then(r => r.json())
          .catch(() => ({ results: [] }))
      )
    );

    const seen = new Set();
    const combined = [];
    responses.forEach(data => {
      (data.results || []).forEach(t => {
        if (!t.previewUrl || !t.trackName || !t.artistName) return;
        const key = `${t.trackName.toLowerCase()}|${t.artistName.toLowerCase()}`;
        if (seen.has(key)) return;
        seen.add(key);
        combined.push(t);
      });
    });

    for (let i = combined.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }

    if (selectedMode === 'unlimited' && currentGameType === 'solo') {
      const unplayed = combined.filter(t => !stats.playedIds.includes(t.trackId));
      const played = combined.filter(t => stats.playedIds.includes(t.trackId));
      songPool = [...unplayed, ...played];
    } else {
      songPool = combined;
    }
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
  if (currentSong.trackId && !stats.playedIds.includes(currentSong.trackId)) {
    stats.playedIds.push(currentSong.trackId);
    saveStats();
  }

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
        playSFX('click');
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
  playSFX('skip');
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
    playSFX('wrong');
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
  playSFX(won ? 'win' : 'lose');
  renderGuesses();
  updateTimelineUI();

  if (currentSong.artworkUrl100) {
    albumCover.src = currentSong.artworkUrl100.replace('100x100', '300x300');
    albumCover.classList.remove('hidden');
    vinylQuestion.classList.add('hidden');
  }

  guessInputArea.classList.add('hidden');
  roundResult.classList.remove('hidden');

  const xpEarned = won ? XP_REWARDS[guessStep] : 0;

  if (selectedMode === 'daily') {
    const today = getTodayKey();
    if (won && stats.lastDailyDate !== today) {
      stats.streak += 1;
    } else if (!won && stats.lastDailyDate !== today) {
      stats.streak = 0;
    }
    stats.lastDailyDate = today;
  }

  if (won) {
    sessionScore += xpEarned;
    stats.xp += xpEarned;
    document.getElementById('hud-score').textContent = sessionScore;
  }
  saveStats();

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
