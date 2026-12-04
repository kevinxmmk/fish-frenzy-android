/* Fish Frenzy — test Minimap mabar + Custom Layout + Backsound (node).
 *
 * Memuat file ASLI tanpa DOM/browser:
 *  - js/multiplayer.js di vm context (tanpa document/window) untuk
 *    pemetaan minimap + toggle minimap.
 *  - js/layout.js dan core/backsound.js via require, dengan
 *    localStorage di-stub (pola tests/skins-test.js).
 *
 * Jalankan: node tests/map-layout-backsound.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const WS = path.join(__dirname, '..');
const ASSETS = path.join(WS, 'app', 'src', 'main', 'assets');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

/* localStorage stub. */
function makeStorage(initial) {
    const data = Object.assign({}, initial || {});
    return {
        getItem: (k) => (k in data ? data[k] : null),
        setItem: (k, v) => { data[k] = String(v); },
        removeItem: (k) => { delete data[k]; },
        _data: data
    };
}

/* ---------------- 1. Minimap (multiplayer.js di vm, tanpa DOM) ---------------- */
console.log('== Minimap mabar ==');
const MP_SRC = fs.readFileSync(path.join(ASSETS, 'js', 'multiplayer.js'), 'utf8');
const storage = makeStorage();
const sandbox = {
    console: console,
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    setInterval: setInterval, clearInterval: clearInterval,
    Date: Date, JSON: JSON, Math: Math,
    localStorage: storage
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(MP_SRC, sandbox);
const FishMP = sandbox.FishMP;
check('FishMP termuat + _minimapPoint ada', !!FishMP && typeof FishMP._minimapPoint === 'function');

var mp = FishMP._minimapPoint;
/* Dunia: permukaan y=400, dasar y=5000 (default saat konstanta game
   tidak ada). Pemain sendiri di (0, 2700). */
var self = mp(0, 2700, 0, 2700, 150, 110);
check('minimap: pemain sendiri di tengah-x', Math.abs(self.x - 75) < 0.01, self);
check('minimap: pemain sendiri di tengah-y kolom air', Math.abs(self.y - (8 + 0.5 * 94)) < 0.01, self);
check('minimap: pemain sendiri inRange', self.inRange === true);
var top = mp(0, 400, 0, 2700, 150, 110);
check('minimap: permukaan (y=400) di tepi atas', Math.abs(top.y - 8) < 0.01, top);
var bot = mp(0, 5000, 0, 2700, 150, 110);
check('minimap: dasar (y=5000) di tepi bawah', Math.abs(bot.y - (110 - 8)) < 0.01, bot);
var right = mp(1600, 2700, 0, 2700, 150, 110);
check('minimap: teman +1600 di tepi kanan', Math.abs(right.x - (150 - 10)) < 0.01 && right.inRange, right);
var left = mp(-1600, 2700, 0, 2700, 150, 110);
check('minimap: teman -1600 di tepi kiri', Math.abs(left.x - 10) < 0.01 && left.inRange, left);
var far = mp(3200, 2700, 0, 2700, 150, 110);
check('minimap: teman +3200 dijepit ke tepi + inRange false', Math.abs(far.x - (150 - 10)) < 0.01 && far.inRange === false, far);
var near = mp(800, 2700, 0, 2700, 150, 110);
check('minimap: teman +800 di setengah jalan ke kanan', Math.abs(near.x - (75 + 0.5 * 65)) < 0.01 && near.inRange, near);
check('minimap: default nyala', FishMP.minimapOn === true);
FishMP.toggleMinimap();
check('minimap: toggle mematikan + tersimpan off', FishMP.minimapOn === false && storage._data['fishFrenzy.minimap'] === 'off');
FishMP.toggleMinimap();
check('minimap: toggle lagi menyalakan + tersimpan on', FishMP.minimapOn === true && storage._data['fishFrenzy.minimap'] === 'on');

/* ---------------- 2. Custom Layout ---------------- */
console.log('== Custom Layout ==');
const LAYOUT_FILE = path.join(ASSETS, 'js', 'layout.js');
function loadLayout(st) {
    global.localStorage = st;
    delete require.cache[require.resolve(LAYOUT_FILE)];
    return require(LAYOUT_FILE);
}
var st1 = makeStorage();
var L1 = loadLayout(st1);
check('layout: bawaan kosong (pakai CSS)', JSON.stringify(L1.get()) === JSON.stringify({ stick: null, buttons: null, mic: null, chat: null }));
check('layout: normalisasi posisi + skala valid', (() => {
    var n = L1._normalize({ stick: { x: 0.1, y: 0.7, scale: 1.2 }, buttons: { x: 0.8, y: 0.7, scale: 0.9 } });
    return n.stick.x === 0.1 && n.stick.scale === 1.2 && n.buttons.scale === 0.9;
})());
check('layout: skala dijepit 0.7..1.5', L1._clampScale(3) === 1.5 && L1._clampScale(0.1) === 0.7 && L1._clampScale(1) === 1);
check('layout: x/y dijepit 0..1, sampah dibuang', (() => {
    var n = L1._normalize({ stick: { x: 2, y: -1, scale: 1 }, buttons: 'bukan-objek' });
    return n.stick.x === 1 && n.stick.y === 0 && n.buttons === null;
})());
check('layout: clampCluster tidak keluar layar', (() => {
    var c = L1._clampCluster(-50, -50, 132, 132, 800, 400);
    return c.x === 0 && c.y === L1.TOP_GUARD_PX;
})());
check('layout: clampCluster menjaga strip atas (HUD/jeda)', (() => {
    var c = L1._clampCluster(100, 10, 132, 132, 800, 400);
    return c.y === L1.TOP_GUARD_PX;
})());
check('layout: clampCluster menahan tepi kanan/bawah', (() => {
    var c = L1._clampCluster(790, 390, 132, 132, 800, 400);
    return c.x === 800 - 132 && c.y === 400 - 132;
})());
check('layout: set + get round-trip + tersimpan', (() => {
    L1.set({ stick: { x: 0.05, y: 0.75, scale: 1.3 }, buttons: null });
    var g = L1.get();
    return g.stick.scale === 1.3 && g.stick.x === 0.05 && !!st1._data['fishFrenzy.layout.v1'];
})());
check('layout: load ulang membaca simpanan', (() => {
    var L2 = loadLayout(st1);
    return L2.get().stick.scale === 1.3;
})());
check('layout: setScale menjepit + menyimpan', (() => {
    var s = L1.setScale('buttons', 9);
    return s === 1.5 && L1.get().buttons.scale === 1.5;
})());
check('layout: klaster mic ikut tersimpan (voice chat)', (() => {
    L1.set({ stick: null, buttons: null, mic: { x: 0.9, y: 0.45, scale: 1.2 } });
    var g = L1.get();
    return g.mic && g.mic.x === 0.9 && g.mic.scale === 1.2 && g.stick === null;
})());
check('layout: reset kembali ke bawaan + hapus simpanan', (() => {
    L1.reset();
    return JSON.stringify(L1.get()) === JSON.stringify({ stick: null, buttons: null, mic: null, chat: null }) && !('fishFrenzy.layout.v1' in st1._data);
})());
check('layout: storage rusak -> bawaan aman', (() => {
    var bad = makeStorage({ 'fishFrenzy.layout.v1': '{bukan json' });
    var L3 = loadLayout(bad);
    return JSON.stringify(L3.get()) === JSON.stringify({ stick: null, buttons: null, mic: null, chat: null });
})());

/* ---------------- 3. Backsound ---------------- */
console.log('== Backsound ==');
const MUSIC_FILE = path.join(ASSETS, 'core', 'backsound.js');
function loadMusic(st) {
    global.localStorage = st;
    delete require.cache[require.resolve(MUSIC_FILE)];
    return require(MUSIC_FILE);
}
var st2 = makeStorage();
var M1 = loadMusic(st2);
check('backsound: 4 akor loop (Am9 Fmaj7 Cmaj7 G6)', M1._chords.length === 4 && M1._chords[0].name === 'Am9' && M1._chords[3].name === 'G6');
check('backsound: chordAt langkah 0-7 = Am9', M1._chordAt(0).name === 'Am9' && M1._chordAt(7).name === 'Am9');
check('backsound: chordAt langkah 8-15 = Fmaj7', M1._chordAt(8).name === 'Fmaj7' && M1._chordAt(15).name === 'Fmaj7');
check('backsound: chordAt langkah 16-23 = Cmaj7', M1._chordAt(16).name === 'Cmaj7');
check('backsound: chordAt langkah 24-31 = G6', M1._chordAt(24).name === 'G6');
check('backsound: chordAt melingkar (langkah 32 = Am9)', M1._chordAt(32).name === 'Am9');
check('backsound: melodi 32 langkah, langkah 0 = A4 440 Hz', M1._melody.length === 32 && M1._melodyAt(0) === 440);
check('backsound: melodi langkah diam = 0', M1._melodyAt(1) === 0 && M1._melodyAt(6) === 0);
check('backsound: semua frekuensi melodi di rentang wajar', M1._melody.every(function (n) {
    return n === 0 || (M1._melodyAt(M1._melody.indexOf(n)) >= 400 && M1._melodyAt(M1._melody.indexOf(n)) <= 900);
}));
check('backsound: clampVol -1->0, 2->1, 0.5->0.5, NaN->0.5',
    M1._clampVol(-1) === 0 && M1._clampVol(2) === 1 && M1._clampVol(0.5) === 0.5 && M1._clampVol(NaN) === 0.5);
check('backsound: default nyala + volume 0.5', M1.enabled === true && M1.volume === 0.5);
check('backsound: start() tanpa AudioContext = false, tidak crash', M1.start() === false && M1.playing === false);
check('backsound: setVolume tersimpan + dijepit', (() => {
    M1.setVolume(0.8);
    var a = M1.volume === 0.8 && st2._data['fishFrenzy.musicVol'] === '0.8';
    M1.setVolume(2);
    return a && M1.volume === 1;
})());
check('backsound: setEnabled(false) mematikan + tersimpan off', (() => {
    M1.setEnabled(false);
    return M1.enabled === false && st2._data['fishFrenzy.music'] === 'off';
})());
check('backsound: setEnabled(true) mengembalikan on', (() => {
    M1.setEnabled(true);
    return M1.enabled === true && st2._data['fishFrenzy.music'] === 'on';
})());
check('backsound: toggle membalik', (() => {
    var before = M1.enabled;
    M1.toggle();
    return M1.enabled === !before;
})());
check('backsound: stop/pause/resume tanpa ctx tidak crash', (() => {
    try { M1.onGameEnd(); M1.onPause(); M1.onResume(); M1.onMenu(); return M1.playing === false; }
    catch (e) { return false; }
})());
check('backsound: load ulang membaca simpanan', (() => {
    var st3 = makeStorage({ 'fishFrenzy.music': 'off', 'fishFrenzy.musicVol': '0.3' });
    var M2 = loadMusic(st3);
    return M2.enabled === false && M2.volume === 0.3;
})());

/* ---------------- 4. Integrasi statis (index.html + game.js) ---------------- */
console.log('== Integrasi statis ==');
const INDEX = fs.readFileSync(path.join(ASSETS, 'index.html'), 'utf8');
['mpMinimap', 'mpMinimapWrap', 'mpMinimapBtn', 'mpMinimapCloseBtn',
 'layoutEditor', 'layoutStickSize', 'layoutBtnsSize', 'layoutSaveBtn',
 'layoutResetBtn', 'layoutCloseBtn', 'layoutStatus'].forEach(function (id) {
    check('index.html punya #' + id, INDEX.includes('id="' + id + '"'));
});
check('index.html: tombol buka editor layout (menu + jeda)', (INDEX.match(/data-layout-open/g) || []).length >= 2);
check('index.html: tombol backsound Nyala/Mati (menu + jeda)', (INDEX.match(/data-music="on"/g) || []).length >= 2);
check('index.html: slider volume backsound (menu + jeda)', (INDEX.match(/class="musicVol"/g) || []).length >= 2);
check('index.html: css/layout.css dimuat', INDEX.includes('css/layout.css'));
check('index.html: core/backsound.js dimuat SEBELUM game.js',
    INDEX.indexOf('core/backsound.js') !== -1 && INDEX.indexOf('core/backsound.js') < INDEX.indexOf('game.js'));
check('index.html: js/layout.js dimuat SETELAH xbox-controller.js',
    INDEX.indexOf('js/layout.js') !== -1 && INDEX.indexOf('xbox-controller.js') < INDEX.indexOf('js/layout.js'));
check('index.html: urutan script mabar tetap (peerjs < multiplayer, xbox < multiplayer)',
    INDEX.indexOf('js/peerjs.min.js') < INDEX.indexOf('js/multiplayer.js') &&
    INDEX.indexOf('xbox-controller.js') < INDEX.indexOf('js/multiplayer.js'));
const GAME = fs.readFileSync(path.join(ASSETS, 'game.js'), 'utf8');
['onGameStart', 'onPause', 'onResume', 'onGameEnd', 'onMenu'].forEach(function (hook) {
    check('game.js memanggil FishMusic.' + hook, GAME.includes('FishMusic.' + hook));
});
check('game.js: hook backsound dijaga typeof (aman kalau file tidak termuat)',
    (GAME.match(/typeof FishMusic/g) || []).length >= 5);

/* ---------------- 5. node --check ---------------- */
console.log('== node --check ==');
['core/backsound.js', 'js/layout.js', 'js/multiplayer.js', 'game.js', 'js/skins.js'].forEach(function (f) {
    try {
        execFileSync('node', ['--check', path.join(ASSETS, f)], { stdio: 'pipe' });
        check('node --check ' + f, true);
    } catch (e) {
        check('node --check ' + f, false, String(e.stderr || e.message).slice(0, 200));
    }
});

console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
process.exit(FAIL ? 1 : 0);
