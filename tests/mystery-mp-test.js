/* Fish Frenzy — Mystery Box di mabar: test sinkronisasi P2P (node).
 *
 * Memuat file ASLI (constants.js, core/utils.js, core/events.js,
 * sim/fish.js, sim/mystery.js, js/multiplayer.js) di dalam vm context
 * terpisah per player, dengan FakePeer + adapter game palsu (pola
 * yang sama seperti tests/mp-harness.js). Yang dites: host spawn box
 * → snapshot sampai ke klien; klien ambil box → host sahkan → klien
 * dapat item; granat klien meledak → host (pemain lain) ke-stun
 * 5 detik + NPC host ke-stun, sementara penembak sendiri tidak
 * ke-stun; flag stun ikut terkirim di state 10 Hz.
 *
 * Jalankan: node tests/mystery-mp-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const MP_FILE = path.join(ASSETS, 'js', 'multiplayer.js');
const MP_SRC = fs.readFileSync(MP_FILE, 'utf8');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function flush(n) { for (let i = 0; i < (n || 5); i++) await sleep(10); }

/* ---------------- FakePeer: pengganti PeerJS (salinan mp-harness.js) ---------------- */
class FakeConn {
    constructor(localPeer, remotePeer, remoteId) {
        this.localPeer = localPeer;
        this.remotePeer = remotePeer;
        this.peer = remoteId;
        this.open = false;
        this.handlers = {};
        this.pair = null;
    }
    on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
    emit(ev, arg) { (this.handlers[ev] || []).forEach((fn) => { try { fn(arg); } catch (e) { console.error('handler error', e); } }); }
    send(msg) {
        if (!this.open || !this.pair) return;
        const data = JSON.parse(JSON.stringify(msg));
        setTimeout(() => { if (this.pair.open) this.pair.emit('data', data); }, 0);
    }
    close() {
        if (!this.open) return;
        this.open = false;
        const pair = this.pair;
        setTimeout(() => { this.emit('close'); if (pair && pair.open) { pair.open = false; pair.emit('close'); } }, 0);
    }
}
class FakePeer {
    static registry = {};
    constructor(id) {
        this.id = id;
        this.handlers = {};
        this.destroyed = false;
        if (FakePeer.registry[id]) {
            setTimeout(() => this.emit('error', { type: 'unavailable-id' }), 0);
            this._dup = true;
            return;
        }
        FakePeer.registry[id] = this;
        setTimeout(() => { if (!this.destroyed) this.emit('open', id); }, 0);
    }
    on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
    emit(ev, arg) { (this.handlers[ev] || []).forEach((fn) => { try { fn(arg); } catch (e) { console.error('peer handler error', e); } }); }
    connect(peerId) {
        const target = FakePeer.registry[peerId];
        const out = new FakeConn(this, target, peerId);
        out._fishOutgoing = true;
        if (!target) {
            setTimeout(() => this.emit('error', { type: 'peer-unavailable' }), 0);
            return out;
        }
        const inc = new FakeConn(target, this, this.id);
        out.pair = inc; inc.pair = out;
        setTimeout(() => {
            out.open = true; out.emit('open');
            inc.open = true;
            target.emit('connection', inc);
            inc.emit('open');
        }, 0);
        return out;
    }
    destroy() { this.destroyed = true; delete FakePeer.registry[this.id]; }
}

/* ---------------- Adapter game palsu (salinan mp-harness.js) ---------------- */
function fakeGame() {
    const g = {
        x: 0, y: 2700, heading: 0, r: 15, stage: 0, alive: true,
        paused: false, boosting: false, wag: 0, gameState: 'start',
        growthApplied: 0, bursts: [], banners: [], startedDiff: null,
        getState() {
            return { x: this.x, y: this.y, heading: this.heading, r: this.r,
                stage: this.stage, alive: this.alive, paused: this.paused,
                boosting: this.boosting, wag: this.wag, gameState: this.gameState };
        },
        applyGrowth(area) { this.growthApplied += area; this.r = Math.sqrt(this.r * this.r + area); return true; },
        burst(x, y, color, n, spread) { this.bursts.push({ x, y, color }); },
        banner(t) { this.banners.push(t); },
        mouth() { return { x: this.x + Math.cos(this.heading) * this.r * 0.7, y: this.y + Math.sin(this.heading) * this.r * 0.7, r: this.r * 0.3 }; },
        start(diff) { this.startedDiff = diff; this.gameState = 'playing'; this.alive = true; return true; },
        screenPos(wx, wy) { return { x: wx, y: wy, z: 1 }; },
        sizeText(r) { return Math.round(r) + ' r'; },
        stageName(r) { return ['Fry', 'Small Fish', 'Big Fish', 'Shark', 'Sea King'][this.stage] || ''; }
    };
    return g;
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

/* ---------------- Satu player = satu vm context ---------------- */
function makePlayer(name, title) {
    const sandbox = {
        console, setTimeout, clearTimeout, setInterval, clearInterval,
        Date, Math, JSON, performance: { now: () => Date.now() },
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
    run('sim/fish.js');
    run('sim/mystery.js');
    vm.runInContext(MP_SRC, sandbox, { filename: 'multiplayer.js' });
    const FishMP = sandbox.FishMP;
    const game = fakeGame();
    /* Flag stun di state 10 Hz dibaca dari player game asli; di test,
       sambungkan ke stub player supaya nilainya benar. */
    const _origGetState = game.getState.bind(game);
    game.getState = function () {
        const s = _origGetState();
        s.stun = !!(sandbox.player.stunTimer && sandbox.player.stunTimer > 0);
        return s;
    };
    FishMP.game = game;
    FishMP.me.name = name;
    FishMP.me.title = title;
    FishMP._PeerClass = FakePeer;
    return { ctx: sandbox, FishMP, game, Mystery: sandbox.Mystery };
}
/* Satu frame game di satu context (tiru urutan asli: stunTimer
   berkurang dulu seperti updateNpc, baru updateMystery jalan). */
function step(p, dt) {
    for (const n of p.ctx.npcs) if (n.stunTimer > 0) n.stunTimer = Math.max(0, n.stunTimer - dt);
    if (p.ctx.player.stunTimer > 0) p.ctx.player.stunTimer = Math.max(0, p.ctx.player.stunTimer - dt);
    p.ctx.updateMystery(dt);
}

(async function main() {
    console.log('== Fish Frenzy — Mystery Box di mabar (P2P) ==');

    const host = makePlayer('Kevin', 'Raja Laut');
    const p2 = makePlayer('Budi', 'Pemburu Ikan');
    host.FishMP.createRoom();
    await flush(6);
    const code = host.FishMP.roomCode;
    p2.FishMP.joinRoom(code);
    await flush(8);
    check('room terbentuk (host + p2)', host.FishMP.isHost && p2.FishMP.me.slot === 1, { host: host.FishMP.isHost, slot: p2.FishMP.me.slot });
    host.FishMP.hostStartGame();
    await flush(8);
    check('game mulai di kedua HP', host.FishMP.state === 'playing' && p2.FishMP.state === 'playing');

    /* --- 1. Host spawn box → snapshot sampai ke klien --- */
    host.Mystery._spawnBoxAt(100, 2700);
    host.FishMP.tick(0.1);
    await flush(6);
    check('box host sampai ke klien lewat snapshot mbox', p2.Mystery.boxes().length === 1 && p2.Mystery.boxes()[0].x === 100, p2.Mystery.boxes());
    check('klien TIDAK spawn box sendiri', p2.Mystery.boxes().length === 1);

    /* --- 2. Klien ambil box → host sahkan → klien dapat item --- */
    p2.ctx.player.x = 100; p2.ctx.player.y = 2700; p2.ctx.player.heading = 0; p2.ctx.player.r = 15;
    p2.ctx.updateMystery(0.1);
    await flush(8);
    check('box hilang dari host setelah diambil klien', host.Mystery.boxes().length === 0, host.Mystery.boxes().length);
    check('box hilang dari klien', p2.Mystery.boxes().length === 0);
    check('klien dapat 1 item acak (klaim disahkan host)', p2.Mystery.held() !== null, p2.Mystery.held() && p2.Mystery.held().id);

    /* --- 3. Granat klien meledak → host ke-stun, penembak tidak --- */
    p2.Mystery._grantItem('grenade');
    /* Host berdiri di jalur ledakan; NPC host juga di dekat situ. */
    host.ctx.player.x = 700; host.ctx.player.y = 2700; host.ctx.player.r = 15; host.ctx.player.stunTimer = 0;
    const hostNpc = makeNpc(720, 2700, 20, Math.PI);
    host.ctx.npcs = [hostNpc];
    p2.ctx.player.x = 100; p2.ctx.player.y = 2700; p2.ctx.player.heading = 0; p2.ctx.player.stunTimer = 0;
    p2.ctx.useMysteryItem();
    for (let i = 0; i < 15 && host.ctx.player.stunTimer <= 0; i++) { step(p2, 0.1); await flush(1); }
    check('ledakan granat klien sampai ke host', host.ctx.player.stunTimer === 5, host.ctx.player.stunTimer);
    check('NPC host di radius ledakan ikut ke-stun 5 detik', hostNpc.stunTimer === 5 && hostNpc.speedVar === 0,
        { stun: hostNpc.stunTimer, speedVar: hostNpc.speedVar });
    check('penembak sendiri TIDAK ke-stun ledakannya', p2.ctx.player.stunTimer === 0, p2.ctx.player.stunTimer);
    /* Stun habis → NPC host jalan lagi. */
    for (let i = 0; i < 11; i++) step(host, 0.5);
    check('stun NPC host habis setelah 5 detik', hostNpc.speedVar === 1 && hostNpc.mbStun === 0);

    /* --- 4. Flag stun ikut terkirim di state 10 Hz --- */
    host.ctx.player.stunTimer = 5; /* stun ulang: sudah habis saat recovery NPC di atas */
    host.FishMP.tick(0.1);
    await flush(6);
    const hs = p2.FishMP.peers[host.FishMP.myId] && p2.FishMP.peers[host.FishMP.myId].lastState;
    check('state host membawa stun=true saat ke-stun', !!hs && hs.stun === true, hs && hs.stun);

    /* --- 5. Klaim box yang sudah habis ditolak (tidak dapat item) --- */
    host.Mystery._spawnBoxAt(500, 2700);
    host.FishMP.tick(0.1);
    await flush(6);
    check('box baru sampai ke klien', p2.Mystery.boxes().length === 1);
    /* Host ambil sendiri dulu (wasit langsung sah). */
    host.ctx.player.x = 500; host.ctx.player.y = 2700; host.ctx.player.heading = 0;
    host.ctx.updateMystery(0.1);
    await flush(6);
    check('host mengambil boxnya sendiri', host.Mystery.boxes().length === 0 && host.Mystery.held() !== null);
    /* Klien telat: klaim box yang sudah tidak ada di host. */
    p2.Mystery._spawnBoxAt(500, 2700); /* pura-pura masih lihat box (snapshot telat) */
    p2.Mystery._grantItem('net'); /* pegang jaring dulu, supaya ketahuan kalau klaim memberi item baru */
    const heldBefore = p2.Mystery.held() && p2.Mystery.held().id;
    p2.ctx.player.x = 500; p2.ctx.player.y = 2700; p2.ctx.player.heading = 0;
    p2.ctx.updateMystery(0.1);
    await flush(8);
    check('klaim telat ditolak: klien tidak dapat item baru dari box itu',
        (p2.Mystery.held() && p2.Mystery.held().id) === heldBefore, p2.Mystery.held() && p2.Mystery.held().id);

    console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
    process.exit(FAIL ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
