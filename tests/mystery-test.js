/* Fish Frenzy — Mystery Box: test logika box + item + stun (node).
 *
 * Memuat file ASLI (constants.js, core/utils.js, core/events.js,
 * sim/fish.js, sim/mystery.js) di dalam vm context, dengan stub
 * game (player, npcs, burst, showBanner). Yang dites: spawn box,
 * ambil box, roll item, pakai tiap senjata, ledakan + stun 5 detik
 * (NPC berhenti total, pemain sendiri TIDAK kena), garis bidik,
 * cooldown, demo (tidak ada box).
 *
 * Jalankan: node tests/mystery-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

/* ctx palsu: mencatat pemanggilan, tidak menggambar apa-apa. */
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

function makeWorld() {
    const sandbox = {
        console, Math, JSON, Date, setTimeout, clearTimeout, setInterval, clearInterval,
        performance: { now: () => Date.now() },
        localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); } }
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    const run = (file) => vm.runInContext(fs.readFileSync(path.join(ASSETS, file), 'utf8'), sandbox, { filename: file });
    run('constants.js');
    run('core/utils.js');
    run('core/events.js');
    /* Stub state game (sim/state.js tidak dimuat — cukup yang dipakai mystery.js). */
    sandbox.player = {
        x: 0, y: 2700, heading: 0, r: 15, turnInput: 0, boost: 1, boosting: false,
        wagPhase: 0, stunTimer: 0, invulnTimer: 0, alive: true, growQueue: [], air: null
    };
    sandbox.npcs = [];
    sandbox.gameState = 'playing';
    sandbox.demo = false;
    sandbox.difficulty = { label: 'Sedang', boostMax: 1.25, boostRegen: 1.25, meal: 0.5 };
    sandbox.screenW = 900;
    sandbox.screenH = 500;
    sandbox.burstCalls = [];
    sandbox.burst = function (x, y, color, n, spread) { sandbox.burstCalls.push({ x, y, color }); };
    sandbox.banners = [];
    sandbox.showBanner = function (t) { sandbox.banners.push(t); };
    sandbox.events = [];
    vm.runInContext('GameEvents.on("mbox", function (d) { __events.push(["mbox", d]); });' +
        'GameEvents.on("blast", function (d) { __events.push(["blast", d]); });' +
        'GameEvents.on("stun", function (d) { __events.push(["stun", d]); });' +
        'GameEvents.on("item-use", function (d) { __events.push(["item-use", d]); });', sandbox);
    sandbox.__events = sandbox.events;
    run('sim/fish.js');
    run('sim/mystery.js');
    return sandbox;
}

function makeNpc(x, y, r, heading) {
    return {
        x, y, r, heading: heading || 0, species: null, wanderTarget: 0, wanderTimer: 1,
        mode: 'wander', air: null, leapTimer: 0, leapDir: 1, leapCooldown: 0,
        stunTimer: 0, wagPhase: 0, hue: 0.5, growQueue: [], thinkTimer: 0, seen: null,
        aimErr: 0, aimErrTarget: 0, aimErrTimer: 0, boost: 1, dashing: false,
        boostCooldown: 0, speedVar: 1
    };
}
/* Satu frame game (tanpa updateNpc): tiru urutan asli — updateNpc
   mengurangi stunTimer dulu, baru updateMystery jalan. */
function step(ctx, dt) {
    for (const n of ctx.npcs) if (n.stunTimer > 0) n.stunTimer = Math.max(0, n.stunTimer - dt);
    if (ctx.player.stunTimer > 0) ctx.player.stunTimer = Math.max(0, ctx.player.stunTimer - dt);
    ctx.updateMystery(dt);
}

console.log('== Fish Frenzy — Mystery Box (logika + stun) ==');
const ctx = makeWorld();
const M = ctx.Mystery;

/* 1. Daftar isi box */
check('6 item, id unik', M.ITEMS.length === 6 && new Set(M.ITEMS.map((s) => s.id)).size === 6, M.ITEMS.map((s) => s.id));
check('ada RPG + granat + bom + jaring + cabai + gelembung',
    ['rpg', 'grenade', 'bomb', 'net', 'chili', 'shield'].every((id) => !!M.itemById(id)));
check('semua item punya nama + emoji + deskripsi + bobot > 0',
    M.ITEMS.every((s) => s.name && s.emoji && s.desc && s.weight > 0));
check('total bobot 100', M.ITEMS.reduce((a, s) => a + s.weight, 0) === 100);
check('STUN_TIME = 5 detik', M.STUN_TIME === 5);
check('granat/RPG/jaring punya garis bidik, bom/cabai/gelembung tidak',
    M.itemById('grenade').aim && M.itemById('rpg').aim && M.itemById('net').aim &&
    !M.itemById('bomb').aim && !M.itemById('chili').aim && !M.itemById('shield').aim);
check('roll deterministik: random 0 = granat, 0.999 = gelembung',
    M.rollItem(() => 0).id === 'grenade' && M.rollItem(() => 0.999).id === 'shield');
check('radius ledakan RPG > granat', M.itemById('rpg').radius > M.itemById('grenade').radius);

/* 2. Spawn box berkala, maks 2 */
M.reset();
check('reset: tidak ada box/item', M.boxes().length === 0 && M.held() === null);
ctx.updateMystery(13);
check('box pertama muncul setelah ~12 detik', M.boxes().length === 1, M.boxes().length);
for (let i = 0; i < 40; i++) ctx.updateMystery(5);
check('box tidak pernah lebih dari 2', M.boxes().length <= 2, M.boxes().length);

/* 3. Ambil box dengan mulut → dapat item, box hilang */
M.reset();
ctx.player.x = 0; ctx.player.y = 2700; ctx.player.heading = 0;
const mouth = ctx.mouthCircle(ctx.player.x, ctx.player.y, ctx.player.r, ctx.player.heading);
M._spawnBoxAt(mouth.x, mouth.y);
check('box ditaruh di mulut (test hook)', M.boxes().length === 1);
ctx.updateMystery(0.1);
check('box hilang setelah diambil', M.boxes().length === 0);
check('dapat 1 item acak', M.held() !== null && !!M.itemById(M.held().id), M.held() && M.held().id);
check('banner "Dapat" tampil', ctx.banners.some((b) => /Dapat/.test(b)), ctx.banners);
check('event mbox terpancar', ctx.events.some((e) => e[0] === 'mbox'), ctx.events);

/* 4. Pakai item tanpa item / cooldown */
M.reset();
check('pakai tanpa item = false', M.use() === false);
M._grantItem('grenade');
check('pegang granat', M.held().id === 'grenade');
check('pakai granat = true, proyektil 1', M.use() === true && M.projectiles().length === 1);
check('slot kosong setelah dipakai', M.held() === null);
M._grantItem('rpg');
check('cooldown 3 detik: pakai langsung = false', M.use() === false);
ctx.updateMystery(3.1);
check('setelah cooldown habis bisa pakai lagi', M.use() === true);

/* 5. Granat meledak → NPC ke-stun 5 detik, berhenti total */
M.reset();
ctx.player.x = 0; ctx.player.y = 2700; ctx.player.heading = 0; ctx.player.r = 15;
const npc = makeNpc(300, 2700, 20, Math.PI);
ctx.npcs = [npc];
M._grantItem('grenade');
M.use();
for (let i = 0; i < 15 && npc.stunTimer <= 0; i++) step(ctx, 0.1);
check('granat meledak di ikan: stunTimer = 5', npc.stunTimer === 5, npc.stunTimer);
check('NPC berhenti total (speedVar = 0)', npc.speedVar === 0);
check('mbStun ~5 (otoritas durasi, berkurang di frame yang sama)', npc.mbStun > 4 && npc.mbStun <= 5, npc.mbStun);
check('ledakan terpancar (event blast + burst oranye)',
    ctx.events.some((e) => e[0] === 'blast') && ctx.burstCalls.some((b) => b.color === '#ff9800'));
check('pemain sendiri TIDAK ke-stun ledakan sendiri', ctx.player.stunTimer === 0, ctx.player.stunTimer);
/* Stun habis → jalan lagi. */
for (let i = 0; i < 11; i++) step(ctx, 0.5);
check('stun habis setelah 5 detik: speedVar balik 1, mbStun 0',
    npc.speedVar === 1 && npc.mbStun === 0 && npc.stunTimer === 0, { speedVar: npc.speedVar, mbStun: npc.mbStun, stunTimer: npc.stunTimer });

/* 6. Ledakan orang lain MEN-stun pemain; ledakan sendiri tidak */
M.reset();
ctx.player.x = 0; ctx.player.y = 2700; ctx.player.stunTimer = 0;
M.mp.selfId = function () { return 'me123'; };
M.applyBlast(0, 2700, 300, 'me123', 'grenade');
check('ledakan sendiri (by = id sendiri) tidak men-stun pemain', ctx.player.stunTimer === 0);
M.applyBlast(0, 2700, 300, 'orang-lain', 'rpg');
check('ledakan pemain lain men-stun pemain 5 detik', ctx.player.stunTimer === 5, ctx.player.stunTimer);
M.applyBlast(0, 2700, 300, null, 'grenade');
check('ledakan single-player (owner null) tidak men-stun pemain', ctx.player.stunTimer === 5, ctx.player.stunTimer);
M.mp.selfId = null;
ctx.player.stunTimer = 0;

/* 7. RPG: cepat + radius besar; kena ikan pertama langsung meledak */
M.reset();
ctx.player.x = 0; ctx.player.y = 2700; ctx.player.heading = 0;
const npc2 = makeNpc(400, 2700, 20, Math.PI);
const npcFar = makeNpc(1500, 2700, 20, Math.PI);
ctx.npcs = [npc2, npcFar];
M._grantItem('rpg');
M.use();
for (let i = 0; i < 10 && npc2.stunTimer <= 0; i++) step(ctx, 0.1);
check('RPG kena ikan pertama → ikan itu stun 5', npc2.stunTimer === 5, npc2.stunTimer);
check('RPG tidak meledak sampai ke ikan jauh', npcFar.stunTimer === 0);

/* 8. Jaring: hanya 1 ikan, tanpa ledakan area */
M.reset();
ctx.player.x = 0; ctx.player.y = 2700; ctx.player.heading = 0;
const npc3 = makeNpc(300, 2700, 20, Math.PI);
const npc4 = makeNpc(320, 2700, 20, Math.PI);
ctx.npcs = [npc3, npc4];
const blastsBefore = ctx.events.filter((e) => e[0] === 'blast').length;
M._grantItem('net');
M.use();
for (let i = 0; i < 10 && npc3.stunTimer <= 0 && npc4.stunTimer <= 0; i++) step(ctx, 0.1);
check('jaring menangkap 1 ikan (tepat 1 yang stun)',
    (npc3.stunTimer === 5) !== (npc4.stunTimer === 5), { n3: npc3.stunTimer, n4: npc4.stunTimer });
check('jaring tidak membuat ledakan area',
    ctx.events.filter((e) => e[0] === 'blast').length === blastsBefore);

/* 9. Bom Waktu: ditaruh, meledak 2 detik kemudian, radius besar */
M.reset();
ctx.player.x = 0; ctx.player.y = 2700; ctx.player.heading = 0;
const npc5 = makeNpc(200, 2700, 20, Math.PI);
ctx.npcs = [npc5];
M._grantItem('bomb');
M.use();
check('bom ditaruh (proyektil placed, diam)', M.projectiles().length === 1 && M.projectiles()[0].kind === 'placed');
for (let i = 0; i < 10; i++) step(ctx, 0.1);
check('bom belum meledak sebelum 2 detik', npc5.stunTimer === 0);
for (let i = 0; i < 15 && npc5.stunTimer <= 0; i++) step(ctx, 0.1);
check('bom meledak setelah 2 detik → ikan dekat stun 5', npc5.stunTimer === 5, npc5.stunTimer);

/* 10. Cabai + gelembung (self) */
M.reset();
ctx.player.boost = 0.2;
M._grantItem('chili');
M.use();
check('cabai: stamina ngebut penuh', ctx.player.boost === 1.25, ctx.player.boost);
ctx.player.boost = 0.1;
ctx.updateMystery(1);
check('cabai: stamina tetap penuh selama 6 detik', ctx.player.boost === 1.25, ctx.player.boost);
M.reset();
ctx.player.invulnTimer = 0;
M._grantItem('shield');
M.use();
check('gelembung: kebal 6 detik', ctx.player.invulnTimer === 6, ctx.player.invulnTimer);

/* 11. Garis bidik */
M.reset();
ctx.player.x = 0; ctx.player.y = 2700; ctx.player.heading = 0; ctx.player.r = 15;
const npc6 = makeNpc(300, 2700, 20, Math.PI);
const npcSide = makeNpc(300, 3200, 20, Math.PI);
ctx.npcs = [npc6, npcSide];
M._grantItem('grenade');
const aim = M.aimInfo();
check('garis bidik ada saat pegang granat', aim !== null && aim.item.id === 'grenade');
check('garis bidik dari mulut searah berenang', aim && aim.x0 > ctx.player.x && Math.abs(aim.y0 - 2700) < 1, aim);
check('garis bidik menandai ikan yang kena garis (🎯)', aim && aim.target && aim.target.ref.kind === 'npc', aim && aim.target);
M._grantItem('bomb');
check('bom tidak punya garis bidik', M.aimInfo() === null);
M._grantItem('rpg');
M.use();
check('setelah dipakai, garis bidik hilang (tidak pegang item)', M.aimInfo() === null);

/* 12. Gambar tidak throw (ctx palsu) */
M.reset();
const fctx = fakeCtx();
M._spawnBoxAt(100, 2700);
M._grantItem('rpg');
M.use();
let threw = false;
try {
    M.drawWorld(fctx, (x, y) => ({ x, y, z: 1 }), 1);
    M.drawAim(fctx, (x, y) => ({ x, y, z: 1 }), 1);
    M.drawStunStars(fctx, 100, 100, 20);
} catch (e) { threw = true; }
check('drawWorld/drawAim/drawStunStars tidak throw (ctx palsu)', !threw);

/* 13. Demo: tidak ada box */
M.reset();
ctx.demo = true;
for (let i = 0; i < 10; i++) ctx.updateMystery(5);
check('mode demo: box tidak spawn', M.boxes().length === 0);
ctx.demo = false;
check('pakai item di demo = false', (() => { ctx.demo = true; M._grantItem('grenade'); const r = M.use(); ctx.demo = false; return r === false; })());

console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
process.exit(FAIL ? 1 : 0);
