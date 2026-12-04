/* Fish Frenzy — Mystery Box: auto-aim (node).
 *
 * Memuat file ASLI (constants.js, core/utils.js, core/events.js,
 * sim/fish.js, sim/mystery.js) di dalam vm context, dengan stub
 * game yang sama seperti tests/mystery-test.js. Yang dites:
 * target terdekat yang valid dikunci, ikan yang lebih besar tidak
 * dikunci, diri sendiri tidak pernah jadi target, tidak ada target
 * = tembak lurus searah berenang, bom (tanpa bidik) tidak pakai
 * auto-aim, dan garis bidik mengikuti target yang dikunci.
 *
 * Jalankan: node tests/auto-aim-test.js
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
/* Pemain r=15: bisa makan NPC yang r < 15/1.15 (~13.0). */
const EDIBLE_R = 10;   /* 10 * 1.15 = 11.5 < 15 -> bisa dimakan */
const BIG_R = 20;      /* 20 * 1.15 = 23 > 15 -> tidak bisa dimakan */

console.log('== Fish Frenzy — Mystery Box auto-aim ==');
const ctx = makeWorld();
const M = ctx.Mystery;

/* 1. Tanpa item / tanpa bidik = tidak ada kunci */
M.reset();
check('tanpa item: findAutoTarget null', M.findAutoTarget() === null);
M._grantItem('bomb');
check('bom (aim: false): findAutoTarget null', M.findAutoTarget() === null);
M._grantItem('chili');
check('cabai (self): findAutoTarget null', M.findAutoTarget() === null);

/* 2. Target terdekat yang bisa dimakan dikunci */
M.reset();
ctx.player.x = 0; ctx.player.y = 2700; ctx.player.heading = Math.PI; /* menghadap kiri */
ctx.player.r = 15;
const near = makeNpc(200, 2700, EDIBLE_R, 0);   /* kanan, 200 jauhnya */
const far = makeNpc(-300, 2700, EDIBLE_R, 0);   /* kiri, 300 jauhnya */
const side = makeNpc(0, 3000, EDIBLE_R, 0);     /* bawah, 300 jauhnya */
ctx.npcs = [far, near, side];
M._grantItem('grenade');
const lock = M.findAutoTarget();
check('target terdekat yang bisa dimakan dikunci', lock !== null && lock.ref.kind === 'npc' && lock.ref.fish === near, lock);
check('jarak kunci diukur dari mulut', lock !== null && lock.dist > 0 && lock.dist < 300, lock && lock.dist);

/* 3. Ikan yang lebih besar tidak pernah dikunci */
M.reset();
ctx.npcs = [makeNpc(150, 2700, BIG_R, 0), makeNpc(400, 2700, BIG_R, 0)];
M._grantItem('grenade');
check('hanya ada ikan besar: tidak ada kunci', M.findAutoTarget() === null);
check('ikan besar tidak bisa dimakan (aturan EAT_MARGIN)', M.canEatTarget(BIG_R) === false && M.canEatTarget(EDIBLE_R) === true);
/* Ikan besar di dekat + ikan kecil di jauh: yang kecil yang dikunci */
ctx.npcs = [makeNpc(120, 2700, BIG_R, 0), makeNpc(400, 2700, EDIBLE_R, 0)];
const lock2 = M.findAutoTarget();
check('ikan besar dilewati, ikan kecil yang jauh dikunci', lock2 !== null && lock2.ref.fish.r === EDIBLE_R, lock2);

/* 4. Di luar jangkauan senjata = tidak ada kunci */
M.reset();
ctx.npcs = [makeNpc(900, 2700, EDIBLE_R, 0)]; /* granat range 560 */
M._grantItem('grenade');
check('target di luar jangkauan granat (560): tidak ada kunci', M.findAutoTarget() === null);
M._grantItem('rpg'); /* rpg range 1150 */
check('target yang sama masih dalam jangkauan RPG (1150): dikunci', M.findAutoTarget() !== null);

/* 5. Garis bidik mengikuti target yang dikunci */
M.reset();
ctx.player.heading = Math.PI; /* menghadap kiri, target di kanan */
ctx.npcs = [makeNpc(200, 2900, EDIBLE_R, 0)]; /* kanan-bawah */
M._grantItem('grenade');
const aim = M.aimInfo();
check('garis bidik ada saat pegang granat', aim !== null && aim.item.id === 'grenade');
check('garis bidik terkunci (locked: true)', aim !== null && aim.locked === true, aim);
check('ujung garis bidik = posisi target yang dikunci', aim !== null && aim.x1 === 200 && aim.y1 === 2900, aim);
check('target garis bidik = ikan yang dikunci (🎯)', aim !== null && aim.target !== null && aim.target.ref.kind === 'npc', aim && aim.target);
check('arah garis bidik = arah ke target (bukan arah berenang)', aim !== null && Math.abs(aim.dir - Math.atan2(2900 - 2700, 200 - (-10.5))) < 0.01, aim && aim.dir);

/* 6. Tanpa kunci, garis bidik tetap jalan lurus seperti biasa */
M.reset();
ctx.npcs = [makeNpc(-300, 2700, BIG_R, 0)]; /* besar, di garis berenang (kiri) */
M._grantItem('grenade');
const aim2 = M.aimInfo();
check('tanpa kunci: garis bidik tetap ada', aim2 !== null);
check('tanpa kunci: locked false', aim2 !== null && aim2.locked === false, aim2);
check('tanpa kunci: garis searah berenang (ke kiri)', aim2 !== null && aim2.x1 < aim2.x0, aim2);
check('tanpa kunci: ikan di garis tetap ditandai 🎯 (perilaku lama)', aim2 !== null && aim2.target !== null && aim2.target.ref.kind === 'npc', aim2 && aim2.target);

/* 7. Tembakan meluncur ke target yang dikunci, bukan ke arah berenang */
M.reset();
ctx.player.heading = Math.PI; /* menghadap kiri */
ctx.player.x = 0; ctx.player.y = 2700; ctx.player.r = 15;
ctx.npcs = [makeNpc(250, 2700, EDIBLE_R, 0)]; /* target di kanan */
M._grantItem('grenade');
check('pakai granat dengan kunci = true', M.use() === true);
const pr = M.projectiles()[0];
check('proyektil meluncur ke kanan (ke target), bukan ke kiri', pr !== undefined && pr.vx > 0 && Math.abs(pr.vy) < 1, pr && { vx: pr.vx, vy: pr.vy });
check('kecepatan proyektil = speed granat (520)', pr !== undefined && Math.abs(Math.hypot(pr.vx, pr.vy) - 520) < 0.01, pr && Math.hypot(pr.vx, pr.vy));

/* 8. Tanpa target, tembakan jalan lurus searah berenang (perilaku lama) */
M.reset();
ctx.player.heading = Math.PI;
ctx.npcs = [];
M._grantItem('rpg');
M.use();
const pr2 = M.projectiles()[0];
check('tanpa target: RPG meluncur ke kiri searah berenang', pr2 !== undefined && pr2.vx < 0 && Math.abs(pr2.vy) < 1, pr2 && { vx: pr2.vx, vy: pr2.vy });

/* 9. Jaring juga auto-aim; bom tetap ditaruh di tempat */
M.reset();
ctx.player.heading = Math.PI;
ctx.npcs = [makeNpc(200, 2700, EDIBLE_R, 0)];
M._grantItem('net');
M.use();
const pr3 = M.projectiles()[0];
check('jaring auto-aim ke target', pr3 !== undefined && pr3.vx > 0, pr3 && { vx: pr3.vx, vy: pr3.vy });
M.reset();
M._grantItem('bomb');
M.use();
const pr4 = M.projectiles()[0];
check('bom tetap ditaruh di tempat (tidak bergerak)', pr4 !== undefined && pr4.kind === 'placed' && pr4.vx === 0 && pr4.vy === 0, pr4);

/* 10. Mabar: pemain lain yang lebih kecil dikunci, yang lebih besar tidak.
   Diri sendiri tidak pernah ada di daftar remotePlayers, jadi tidak
   mungkin dikunci — dites lewat daftar yang hanya berisi diri palsu
   tidak relevan; yang dites: remote kecil dikunci, remote besar tidak. */
M.reset();
ctx.player.heading = 0; ctx.player.r = 15;
ctx.npcs = [];
M.mp.active = true;
M.mp.isHost = false;
M.mp.remotePlayers = function () {
    return [
        { x: 400, y: 2700, r: BIG_R, name: 'Raksasa' },
        { x: 250, y: 2700, r: EDIBLE_R, name: 'Kecil' }
    ];
};
M._grantItem('grenade');
const lockMp = M.findAutoTarget();
check('mabar: pemain lain yang kecil dikunci', lockMp !== null && lockMp.ref.kind === 'player' && lockMp.ref.name === 'Kecil', lockMp);
M.mp.remotePlayers = function () {
    return [{ x: 250, y: 2700, r: BIG_R, name: 'Raksasa' }];
};
check('mabar: hanya ada pemain yang lebih besar: tidak ada kunci', M.findAutoTarget() === null);
M.mp.active = false;
M.mp.remotePlayers = null;

/* 11. Demo: tidak ada auto-aim */
M.reset();
ctx.demo = true;
ctx.npcs = [makeNpc(200, 2700, EDIBLE_R, 0)];
M._grantItem('grenade');
check('demo: findAutoTarget null + aimInfo null', M.findAutoTarget() === null && M.aimInfo() === null);
ctx.demo = false;

console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
process.exit(FAIL ? 1 : 0);
