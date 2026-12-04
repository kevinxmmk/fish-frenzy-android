'use strict';

/* =====================================================================
   Fish Frenzy — Backsound (musik latar hasil generate Web Audio)
   ---------------------------------------------------------------------
   Musik latar orisinal yang dibuat di tempat dengan Web Audio API
   (bukan file lagu, bukan musik berhak cipta): pad akor yang tenang
   + melodi pentatonik + bass lembut, loop 16 detik, tempo pelan,
   nuansa bawah laut.

   - Dijalankan hanya saat bermain (game.js memanggil FishMusic.start/
     pause/resume/stop di startGame/pauseGame/resumeGame/endGame dan
     saat kembali ke menu). Berhenti di menu / layar akhir, jalan lagi
     saat main. Ada interval pengaman yang menyinkronkan dengan
     `gameState` kalau ada transisi yang terlewat.
   - Tidak bentrok dengan efek suara: musik punya gain sendiri
     (musicGain) yang masuk ke audioOut yang sama dengan SFX — jadi
     tombol Suara mati tetap membisukan semuanya, dan volume musik
     diatur terpisah (default 50%).
   - Butuh AudioContext yang sudah dibuat (ensureAudio() di core/
     audio.js, dipanggil startGame dari gestur pemain), jadi tidak
     pernah mencoba membuat audio sebelum ada interaksi.
   - Kalau Web Audio tidak tersedia / audioCtx belum ada, semua
     pemanggilan jadi no-op yang aman (bukan crash).

   Preferensi (localStorage): fishFrenzy.music ('on'/'off', default
   on), fishFrenzy.musicVol (0..1, default 0.5).
   ===================================================================== */

(function (root) {

var HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';
var MUSIC_KEY = 'fishFrenzy.music';
var MUSIC_VOL_KEY = 'fishFrenzy.musicVol';

/* ---- Komposisi orisinal (loop 16 detik) ----
   Akor (masing-masing 4 detik): Am9 – Fmaj7 – Cmaj7 – G6.
   Melodi pentatonik A minor, 32 langkah @ 0.5 detik; 0 = diam. */
var STEP_DUR = 0.5;          /* detik per langkah melodi */
var CHORD_DUR = 4;           /* detik per akor */
var CHORDS = [
    { name: 'Am9',   pad: [110.00, 130.81, 164.81, 246.94], bass: 55.00 },  /* A2 C3 E3 B3 / A1 */
    { name: 'Fmaj7', pad: [87.31, 110.00, 130.81, 164.81], bass: 43.65 },  /* F2 A2 C3 E3 / F1 */
    { name: 'Cmaj7', pad: [130.81, 164.81, 196.00, 246.94], bass: 65.41 }, /* C3 E3 G3 B3 / C2 */
    { name: 'G6',    pad: [98.00, 123.47, 146.83, 164.81], bass: 49.00 }   /* G2 B2 D3 E3 / G1 */
];
/* Frekuensi melodi (A4..A5 pentatonik). Pola 32 langkah, satu loop. */
var MELODY_NOTES = { A4: 440.00, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.00 };
var MELODY = [
    'A4', 0, 'C5', 'E5', 0, 'G5', 0, 'E5',
    'D5', 0, 'C5', 0, 'A4', 0, 0, 0,
    'C5', 0, 'E5', 'G5', 0, 'A5', 0, 'G5',
    'E5', 0, 'D5', 'C5', 0, 'A4', 0, 0
];
var LOOP_STEPS = MELODY.length; /* 32 langkah = 16 detik = 4 akor */

function clampVol(v) {
    v = Number(v);
    if (isNaN(v)) return 0.5;
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}
/* Akor yang berbunyi pada langkah ke-`step` (0..31). */
function chordAt(step) {
    var idx = Math.floor(((step % LOOP_STEPS) + LOOP_STEPS) % LOOP_STEPS * STEP_DUR / CHORD_DUR) % CHORDS.length;
    return CHORDS[idx];
}
/* Frekuensi melodi pada langkah ke-`step`, atau 0 kalau langkah itu diam. */
function melodyAt(step) {
    var n = MELODY[((step % LOOP_STEPS) + LOOP_STEPS) % LOOP_STEPS];
    return n ? (MELODY_NOTES[n] || 0) : 0;
}

function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } }
function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

var FishMusic = {
    enabled: true,
    volume: 0.5,
    playing: false,     /* scheduler jalan */
    _timer: null,
    _musicGain: null,   /* gain musik -> audioOut (master SFX) */
    _step: 0,           /* langkah melodi berikutnya */
    _nextTime: 0,       /* waktu (audioCtx) langkah berikutnya */
    _padNodes: [],      /* osilator pad yang sedang berbunyi (untuk stop) */
    _syncTimer: null
};
try { FishMusic.enabled = load(MUSIC_KEY) !== 'off'; } catch (e) { /* default on */ }
try {
    var sv = parseFloat(load(MUSIC_VOL_KEY));
    if (!isNaN(sv)) FishMusic.volume = clampVol(sv);
} catch (e) { /* default 0.5 */ }
root.FishMusic = FishMusic;

/* AudioContext sudah dibuat oleh ensureAudio() (startGame) atau belum. */
function audioReady() {
    try {
        if (typeof audioCtx === 'undefined' || !audioCtx) return false;
        if (audioCtx.state === 'suspended') audioCtx.resume();
        return true;
    } catch (e) { return false; }
}
function ensureMusicGain() {
    if (FishMusic._musicGain) return FishMusic._musicGain;
    try {
        if (typeof audioCtx === 'undefined' || !audioCtx || typeof audioOut === 'undefined' || !audioOut) return null;
        var g = audioCtx.createGain();
        g.gain.value = FishMusic.volume * 0.9;
        g.connect(audioOut);
        FishMusic._musicGain = g;
        return g;
    } catch (e) { return null; }
}
function applyVolume() {
    if (!FishMusic._musicGain) return;
    try { FishMusic._musicGain.gain.setTargetAtTime(FishMusic.volume * 0.9, audioCtx.currentTime, 0.1); } catch (e) { /* abaikan */ }
}

/* Satu not pad (attack lambat, release lambat) untuk satu akor. */
function playPadChord(chord, t0) {
    var gain = FishMusic._musicGain;
    if (!gain) return;
    chord.pad.forEach(function (f) {
        try {
            var osc = audioCtx.createOscillator();
            var g = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, t0);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(0.045, t0 + 1.2);
            g.gain.setValueAtTime(0.045, t0 + CHORD_DUR - 1.2);
            g.gain.linearRampToValueAtTime(0.0001, t0 + CHORD_DUR + 0.4);
            osc.connect(g).connect(gain);
            osc.start(t0);
            osc.stop(t0 + CHORD_DUR + 0.5);
            FishMusic._padNodes.push(osc);
        } catch (e) { /* abaikan */ }
    });
    try {
        var bass = audioCtx.createOscillator();
        var bg = audioCtx.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(chord.bass, t0);
        bg.gain.setValueAtTime(0.0001, t0);
        bg.gain.linearRampToValueAtTime(0.07, t0 + 1.0);
        bg.gain.setValueAtTime(0.07, t0 + CHORD_DUR - 1.0);
        bg.gain.linearRampToValueAtTime(0.0001, t0 + CHORD_DUR + 0.4);
        bass.connect(bg).connect(gain);
        bass.start(t0);
        bass.stop(t0 + CHORD_DUR + 0.5);
        FishMusic._padNodes.push(bass);
    } catch (e) { /* abaikan */ }
}

/* Satu petik melodi (sine, decay cepat, pelan). */
function playMelodyNote(freq, t0) {
    var gain = FishMusic._musicGain;
    if (!gain || !freq) return;
    try {
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.085, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
        osc.connect(g).connect(gain);
        osc.start(t0);
        osc.stop(t0 + 1.0);
    } catch (e) { /* abaikan */ }
}

/* Scheduler lookahead: jadwalkan semua langkah sampai 0.4 detik ke
   depan, tiap 120 ms. Akor dipetik di awal tiap 8 langkah. */
function scheduleAhead() {
    if (!FishMusic.playing) return;
    try {
        var ahead = audioCtx.currentTime + 0.4;
        while (FishMusic._nextTime < ahead) {
            var t0 = FishMusic._nextTime;
            var step = FishMusic._step;
            if (step % 8 === 0) playPadChord(chordAt(step), t0);
            var f = melodyAt(step);
            if (f) playMelodyNote(f, t0);
            FishMusic._step = (step + 1) % LOOP_STEPS;
            FishMusic._nextTime = t0 + STEP_DUR;
        }
    } catch (e) { /* abaikan */ }
}

function startScheduler() {
    if (FishMusic._timer) return;
    try { FishMusic._nextTime = audioCtx.currentTime + 0.1; } catch (e) { FishMusic._nextTime = 0; }
    FishMusic._timer = setInterval(scheduleAhead, 120);
    scheduleAhead();
}
function stopScheduler() {
    if (FishMusic._timer) { clearInterval(FishMusic._timer); FishMusic._timer = null; }
    FishMusic._padNodes.forEach(function (o) { try { o.stop(); } catch (e) { /* abaikan */ } });
    FishMusic._padNodes = [];
}

FishMusic.start = function () {
    if (!FishMusic.enabled || FishMusic.playing) return false;
    if (!audioReady()) return false; /* belum ada gestur / ctx: diam saja */
    if (!ensureMusicGain()) return false;
    applyVolume();
    FishMusic.playing = true;
    startScheduler();
    return true;
};
FishMusic.stop = function () {
    if (!FishMusic.playing && !FishMusic._timer) return;
    FishMusic.playing = false;
    stopScheduler();
};
FishMusic.pause = function () { FishMusic.stop(); }; /* jeda = musik berhenti, lanjut = mulai lagi dari langkah berikut */
FishMusic.resume = function () {
    if (!FishMusic.enabled) return false;
    try {
        if (typeof gameState !== 'undefined' && gameState !== 'playing') return false;
    } catch (e) { /* abaikan */ }
    return FishMusic.start();
};
/* Dipanggil game.js: startGame / pauseGame / resumeGame / endGame /
   kembali ke menu. Semuanya no-op kalau musik dimatikan. */
FishMusic.onGameStart = function () { FishMusic.start(); };
FishMusic.onPause = function () { FishMusic.pause(); };
FishMusic.onResume = function () { FishMusic.resume(); };
FishMusic.onGameEnd = function () { FishMusic.stop(); };
FishMusic.onMenu = function () { FishMusic.stop(); };

FishMusic.setEnabled = function (on) {
    FishMusic.enabled = !!on;
    store(MUSIC_KEY, FishMusic.enabled ? 'on' : 'off');
    if (!FishMusic.enabled) FishMusic.stop();
    else {
        try {
            if (typeof gameState !== 'undefined' && gameState === 'playing') FishMusic.start();
        } catch (e) { /* abaikan */ }
    }
    showMusic();
    return FishMusic.enabled;
};
FishMusic.toggle = function () { return FishMusic.setEnabled(!FishMusic.enabled); };
FishMusic.setVolume = function (v) {
    FishMusic.volume = clampVol(v);
    store(MUSIC_VOL_KEY, String(FishMusic.volume));
    applyVolume();
    return FishMusic.volume;
};

/* ---------------- UI: tombol Nyala/Mati + slider volume ---------------- */
function showMusic() {
    if (!HAS_DOM) return;
    var btns = document.querySelectorAll('[data-music]');
    btns.forEach(function (b) {
        b.classList.toggle('active', (b.dataset.music === 'on') === FishMusic.enabled);
    });
    var sliders = document.querySelectorAll('.musicVol');
    sliders.forEach(function (s) { s.value = Math.round(FishMusic.volume * 100); });
}
FishMusic._showMusic = showMusic;

function bindMusicUI() {
    if (!HAS_DOM) return;
    var btns = document.querySelectorAll('[data-music]');
    btns.forEach(function (btn) {
        btn.addEventListener('click', function () { FishMusic.setEnabled(btn.dataset.music === 'on'); });
    });
    var sliders = document.querySelectorAll('.musicVol');
    sliders.forEach(function (s) {
        s.addEventListener('input', function () { FishMusic.setVolume(Number(s.value) / 100); });
    });
    showMusic();
}

/* Pengaman: sinkronkan dengan gameState tiap 2 detik, kalau ada
   transisi yang terlewat hook game.js (misalnya demo restart). */
function syncWithGame() {
    try {
        if (typeof gameState === 'undefined') return;
        if (gameState === 'playing') { if (FishMusic.enabled && !FishMusic.playing) FishMusic.start(); }
        else if (FishMusic.playing) FishMusic.stop();
    } catch (e) { /* abaikan */ }
}

if (HAS_DOM) {
    try { bindMusicUI(); } catch (e) { /* abaikan */ }
    try { FishMusic._syncTimer = setInterval(syncWithGame, 2000); } catch (e) { /* abaikan */ }
}

/* ---------------- Hook test ---------------- */
FishMusic._chordAt = chordAt;
FishMusic._melodyAt = melodyAt;
FishMusic._clampVol = clampVol;
FishMusic._chords = CHORDS;
FishMusic._melody = MELODY;
FishMusic._syncWithGame = syncWithGame;
if (typeof module !== 'undefined' && module.exports) module.exports = FishMusic;

})(typeof window !== 'undefined' ? window : globalThis);
