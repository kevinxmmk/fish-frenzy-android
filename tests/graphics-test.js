/* Fish Frenzy — Grafik lebih bagus: test (node, tanpa browser).
 *
 * Yang dites:
 *  A. Statis — penanda fitur grafik ada di file yang diubah
 *     (sisik, bayangan, kilau animasi, ekor harmonik ke-2, cincin
 *     makan, sparkle, gelembung ambient, karang, air lebih dalam).
 *  B. Fungsional — sim/effects.js ASLI dimuat di vm: burst() sekarang
 *     menyertakan sparkle putih, eatRing() membuat cincin yang
 *     mengembang lalu hilang di updateEffects().
 *  C. Fungsional — js/skins.js ASLI (seperti tests/skins-test.js):
 *     semua skin benda tergambar tanpa throw DAN teksturnya nyata
 *     (spons: pori-pori padat, sabun: ada cap SABUN, kasur: ada
 *     kancing, stop kontak: ada tulisan 220V, LPG: ada 3 KG).
 *  D. node --check untuk semua JS yang diubah.
 *
 * Jalankan: node tests/graphics-test.js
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
function read(rel) { return fs.readFileSync(path.join(ASSETS, rel), 'utf8'); }

console.log('== Fish Frenzy — Grafik lebih bagus ==');

/* ---------- A. Penanda statis ---------- */
const renderSrc = read('render/render.js');
const scenerySrc = read('render/scenery.js');
const effectsSrc = read('sim/effects.js');
const stateSrc = read('sim/state.js');
const gameSrc = read('game.js');
const playerSrc = read('sim/player.js');
const skinsSrc = read('js/skins.js');

check('render.js: preset coral ada (high/medium)', /coral: true/.test(renderSrc));
check('render.js: bayangan ikan (drawFishShadow)', renderSrc.includes('function drawFishShadow'));
check('render.js: bayangan dipanggil untuk NPC + pemain',
    (renderSrc.match(/drawFishShadow\(/g) || []).length >= 3);
check('render.js: sisik (arc berlapis + garis lateral)',
    renderSrc.includes('sisik') && renderSrc.includes('lateral'));
check('render.js: sisik hanya kalau cukup besar di layar (r * z >= 18)',
    renderSrc.includes('r * z >= 18'));
check('render.js: sisik tidak digambar di preset flat',
    /if \(!gfx\.flat && r \* z >= 18\)/.test(renderSrc));
check('render.js: ekor harmonik ke-2 (S, bukan papan kaku)',
    renderSrc.includes('Math.sin(wagPhase * 2 - 1.1)'));
check('render.js: kilau bergerak mengikuti renang (glint)',
    renderSrc.includes('glint') && renderSrc.includes('Math.sin(wagPhase * 0.5)'));
check('render.js: pari berbintik (tekstur sayap)',
    renderSrc.includes('pale spots') || renderSrc.includes('bintik'));
check('render.js: cincin makan digambar (rings)',
    renderSrc.includes('rings') && renderSrc.includes('eat rings'));
check('render.js: partikel sparkle digambar bintang 4 titik',
    renderSrc.includes('pt.spark'));
check('scenery.js: air lebih dalam (dasar hampir midnight)',
    scenerySrc.includes('lerp(118, 2, df)') && scenerySrc.includes('lerp(240, 38, df)'));
check('scenery.js: sinar matahari lebih kuat (0.3)',
    scenerySrc.includes('0.3 * strength'));
check('scenery.js: gelembung ambient naik (tanpa state)',
    scenerySrc.includes('ambient bubbles') && scenerySrc.includes('BCELL'));
check('scenery.js: karang (drawCoral + CORAL_COLORS)',
    scenerySrc.includes('function drawCoral') && scenerySrc.includes('CORAL_COLORS'));
check('scenery.js: karang hanya kalau preset coral',
    scenerySrc.includes('cam.gfx.coral'));
check('scenery.js: motes lebih padat',
    scenerySrc.includes('0.62'));
check('effects.js: burst menyertakan sparkle putih',
    effectsSrc.includes('spark: true') && effectsSrc.includes("color: '#ffffff'"));
check('effects.js: eatRing ada + cincin di-update (hilang)',
    effectsSrc.includes('function eatRing') && /for \(let i = rings\.length - 1/.test(effectsSrc));
check('state.js: array rings ada', stateSrc.includes('const rings = []'));
check('game.js: rings masuk ke view renderer', gameSrc.includes('particles, bubbles, rings'));
check('player.js: eatRing di semua makanan pemain',
    (playerSrc.match(/eatRing\(/g) || []).length >= 5);
check('player.js: logika makan tidak berubah (queueGrowth tetap)',
    playerSrc.includes('queueGrowth(f.r * f.r, player, true)'));

/* ---------- B. Fungsional: effects.js di vm ---------- */
const effCtx = {
    console,
    Math, performance: { now: () => 1000 },
    rand: (a, b) => a + (b - a) * 0.5,
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
    onScreenX: () => true,
    gravityForR: () => 450,
    surfaceWave: () => 0,
    SURFACE_Y: 400,
    particles: [], bubbles: [], drops: [], foams: [], feathers: [], rings: [],
    player: { x: 0, y: 0, r: 15 },
    screenW: 800, currentZoom: () => 1,
    GameEvents: { emit: () => {} }
};
vm.createContext(effCtx);
vm.runInContext(effectsSrc, effCtx);

effCtx.particles.length = 0; effCtx.rings.length = 0;
vm.runInContext('burst(100, 200, "#ff0000", 12, 100)', effCtx);
const sparks = effCtx.particles.filter((p) => p.spark);
check('burst(12): partikel biasa 12', effCtx.particles.filter((p) => !p.spark).length === 12);
check('burst(12): ada sparkle putih (3)', sparks.length === 3 && sparks.every((p) => p.color === '#ffffff'));
check('burst: sparkle lebih lambat dari partikel biasa',
    sparks.every((p) => Math.hypot(p.vx, p.vy) <= 100 * 0.4 + 1));

vm.runInContext("eatRing(50, 60, 20, '#ff8a65')", effCtx);
check('eatRing: 1 cincin dibuat', effCtx.rings.length === 1);
check('eatRing: warna + ukuran tersimpan',
    effCtx.rings[0].color === '#ff8a65' && effCtx.rings[0].r === 18);
vm.runInContext('updateEffects(0.2)', effCtx);
check('updateEffects(0.2): cincin masih ada (life 0.45-0.2)',
    effCtx.rings.length === 1 && effCtx.rings[0].life > 0);
vm.runInContext('updateEffects(0.3)', effCtx);
check('updateEffects(+0.3): cincin hilang setelah 0.45 detik', effCtx.rings.length === 0);

/* ---------- C. Fungsional: tekstur skins.js ---------- */
function makeStorage(initial) {
    const data = Object.assign({}, initial || {});
    return {
        getItem: (k) => (k in data ? data[k] : null),
        setItem: (k, v) => { data[k] = String(v); },
        removeItem: (k) => { delete data[k]; },
        _data: data
    };
}
function fakeCtx() {
    const calls = [];
    const ctx = new Proxy({}, {
        get(t, prop) {
            if (prop === '_calls') return calls;
            if (typeof prop === 'string') return function () { calls.push(prop); };
            return undefined;
        },
        set(t, prop, v) { t[prop] = v; return true; }
    });
    return ctx;
}
const SKINS_FILE = path.join(ASSETS, 'js', 'skins.js');
global.localStorage = makeStorage();
delete require.cache[require.resolve(SKINS_FILE)];
const FishSkins = require(SKINS_FILE);

function drawCount(id) {
    const ctx = fakeCtx();
    const ok = FishSkins.drawBodySkin(ctx, id, 60, 36, 24, 0, 1, 0.6);
    const arcs = ctx._calls.filter((c) => c === 'arc').length;
    const texts = [];
    // Proxy tidak menyimpan argumen; hitung fillText lewat _calls saja (ada/tidak)
    const hasText = ctx._calls.includes('fillText');
    return { ok, arcs, calls: ctx._calls, hasText };
}
const BODY_IDS = ['sponge', 'soap', 'sandal', 'outlet', 'noodle', 'lpg', 'gallon', 'mattress', 'ricecooker'];
for (const id of BODY_IDS) {
    let res;
    try { res = drawCount(id); } catch (e) { res = { ok: false, arcs: 0, calls: [], hasText: false, err: String(e) }; }
    check('skin ' + id + ' tergambar tanpa throw', res.ok === true, res.err);
}
const sponge = drawCount('sponge');
check('spons: pori-pori padat (>= 16 arc pori + scrub)',
    sponge.arcs >= 30, { arcs: sponge.arcs });
const soap = drawCount('soap');
check('sabun: ada cap teks (fillText SABUN)', soap.hasText && skinsSrc.includes("fillText('SABUN'"));
const outlet = drawCount('outlet');
check('stop kontak: ada tulisan 220V', outlet.hasText && skinsSrc.includes("fillText('220V'"));
const lpg = drawCount('lpg');
check('gas LPG: ada tulisan kapasitas 3 KG', lpg.hasText && skinsSrc.includes("fillText('3 KG'"));
const mattress = drawCount('mattress');
check('kasur: kancing + jahitan (arc banyak)', mattress.arcs >= 12, { arcs: mattress.arcs });
const crown = (() => {
    const ctx = fakeCtx();
    try { FishSkins.drawAccessory(ctx, 'crown', 60, 36, 24, 0, 1, 0.6); return { ok: true, calls: ctx._calls }; }
    catch (e) { return { ok: false, calls: [] }; }
})();
check('mahkota: aksesori + kilau permata tanpa throw',
    crown.ok && skinsSrc.includes('kilau permata'));

/* ---------- D. node --check ---------- */
for (const f of ['render/render.js', 'render/scenery.js', 'sim/effects.js', 'sim/state.js',
    'sim/player.js', 'game.js', 'js/skins.js', 'js/multiplayer.js']) {
    try {
        execFileSync('node', ['--check', path.join(ASSETS, f)], { stdio: 'pipe' });
        check('node --check ' + f, true);
    } catch (e) {
        check('node --check ' + f, false, String(e.stderr || e.message).slice(0, 200));
    }
}

console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
process.exit(FAIL ? 1 : 0);
