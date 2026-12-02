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
// LYDEFFEKTER (Indbygget Web Audio synthesizer - ingen eksterne lydfiler!)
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
// 30 KARAKTERER (Udskift løbende med jeres egne billeder og navne)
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
  { id: 2
