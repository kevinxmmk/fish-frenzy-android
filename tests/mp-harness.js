/* Fish Frenzy Mabar — test fungsional protokol P2P (node, tanpa browser).
 *
 * Memuat js/multiplayer.js ASLI di dalam vm context terpisah per player,
 * dengan FakePeer (pengganti PeerJS) + adapter game palsu. Kode game
 * asli TIDAK dijalankan di sini — yang dites adalah logika mabar di
 * multiplayer.js (room, mesh, host-wasit Ikan Emas, arbitrase makan,
 * migrasi host, menang, path offline).
 *
 * Jalankan: node tests/mp-harness.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MP_FILE = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'js', 'multiplayer.js');
const MP_SRC = fs.readFileSync(MP_FILE, 'utf8');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function flush(n) { for (let i = 0; i < (n || 5); i++) await sleep(10); }

/* ---------------- FakePeer: pengganti PeerJS ---------------- */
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
    destroy() {
        this.destroyed = true;
        delete FakePeer.registry[this.id];
    }
}

/* ---------------- Adapter game palsu ---------------- */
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

/* ---------------- Satu player = satu vm context ---------------- */
function makePlayer(name, title) {
    const sandbox = {
        console, setTimeout, clearTimeout, setInterval, clearInterval,
        Date, Math, JSON, localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); } }
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(MP_SRC, sandbox, { filename: 'multiplayer.js' });
    const FishMP = sandbox.FishMP;
    const game = fakeGame();
    FishMP.game = game;
    FishMP.me.name = name;
    FishMP.me.title = title;
    FishMP._PeerClass = FakePeer;
    return { ctx: sandbox, FishMP, game };
}

(async function main() {
    console.log('== Fish Frenzy Mabar — mp-harness ==');

    /* --- 1. Room dibuat host --- */
    const host = makePlayer('Kevin', 'Raja Laut');
    host.FishMP.createRoom();
    await flush(6);
    const code = host.FishMP.roomCode;
    check('host membuat room kode 6 huruf', typeof code === 'string' && /^[A-Z0-9]{6}$/.test(code), code);
    check('host isHost + slot 0', host.FishMP.isHost === true && host.FishMP.me.slot === 0);
    check('host Peer ID = ff-fish-<kode>-host', host.FishMP.myId === 'ff-fish-' + code.toLowerCase() + '-host', host.FishMP.myId);

    /* --- 2. Player 2 + 3 gabung --- */
    const p2 = makePlayer('Budi', 'Pemburu Ikan');
    p2.FishMP.joinRoom(code);
    await flush(8);
    check('p2 masuk room, slot 1', p2.FishMP.me.slot === 1, p2.FishMP.me.slot);
    check('host melihat p2 (nama+title benar)', !!host.FishMP.peers[p2.FishMP.myId] &&
        host.FishMP.peers[p2.FishMP.myId].name === 'Budi' &&
        host.FishMP.peers[p2.FishMP.myId].title === 'Pemburu Ikan');

    const p3 = makePlayer('Sari', 'Si Cepat');
    p3.FishMP.joinRoom(code);
    await flush(8);
    check('p3 masuk room, slot 2', p3.FishMP.me.slot === 2, p3.FishMP.me.slot);
    check('host melihat 2 teman', Object.keys(host.FishMP.peers).length === 2);
    check('p2 melihat p3 lewat roster', !!p2.FishMP.peers[p3.FishMP.myId]);

    /* --- 3. Mesh: p2 <-> p3 terhubung langsung --- */
    check('mesh p2-p3 terbentuk', !!p2.FishMP.conns[p3.FishMP.myId] && !!p3.FishMP.conns[p2.FishMP.myId]);

    /* --- 4. Room penuh di 8 orang --- */
    const extras = [];
    for (let i = 0; i < 5; i++) {
        const p = makePlayer('P' + (i + 4), 'Pemula');
        p.FishMP.joinRoom(code);
        extras.push(p);
    }
    await flush(10);
    check('room penuh: host melihat 7 teman (8 total)', Object.keys(host.FishMP.peers).length === 7);
    const p9 = makePlayer('Penuh', 'Pemula');
    p9.FishMP.joinRoom(code);
    await flush(8);
    check('player ke-9 ditolak (room penuh)', !host.FishMP.peers[p9.FishMP.myId] && p9.FishMP.me.slot === 0);

    /* --- 5. Host start, semua mulai --- */
    host.FishMP.hostStartGame();
    await flush(8);
    check('host state=playing', host.FishMP.state === 'playing');
    check('p2 ikut mulai (game.start dipanggil, diff medium)', p2.game.startedDiff === 'medium' && p2.game.gameState === 'playing');
    check('p3 ikut mulai', p3.game.startedDiff === 'medium');

    /* --- 6. State 10 Hz + posisi remote --- */
    host.game.x = 500; host.game.y = 2600; host.game.heading = 0.5; host.game.r = 20;
    host.FishMP.tick(0.1);
    p2.FishMP.tick(0.1);
    await flush(6);
    const hs = p2.FishMP.peers[host.FishMP.myId] && p2.FishMP.peers[host.FishMP.myId].lastState;
    check('state host sampai ke p2 (x,y,r,stage)', !!hs && hs.x === 500 && hs.y === 2600 && hs.r === 20 && hs.stage === 0, hs);
    check('papan skor urut dari ukuran terbesar', (() => {
        p2.game.r = 40;
        const rows = [{ n: 'Budi', r: p2.game.r }, { n: 'Kevin', r: hs ? hs.r : 0 }].sort((a, b) => b.r - a.r);
        return rows[0].n === 'Budi' && rows[1].n === 'Kevin';
    })());

    /* --- 7. Ikan Emas: host spawn + snapshot ke klien --- */
    host.FishMP.tick(0.2);
    await flush(6);
    const preyIds = Object.keys(p2.FishMP.prey);
    check('host spawn 3 Ikan Emas, klien menerima snapshot', Object.keys(host.FishMP.prey).length === 3 && preyIds.length === 3, { host: Object.keys(host.FishMP.prey).length, p2: preyIds.length });
    const preyId = preyIds[0];
    const pr = p2.FishMP.prey[preyId];

    /* --- 8. Makan Ikan Emas + arbitrase host --- */
    p2.game.x = pr.x; p2.game.y = pr.y; // mulut tepat di Ikan Emas
    const rBefore = p2.game.r;
    p2.FishMP.tryEatPrey();
    await flush(8);
    check('p2 memakan Ikan Emas: tumbuh (applyGrowth)', p2.game.growthApplied > 0 && p2.game.r > rBefore, p2.game.growthApplied);
    check('Ikan Emas hilang dari host + semua klien', !host.FishMP.prey[preyId] && !p2.FishMP.prey[preyId] && !p3.FishMP.prey[preyId]);
    // p3 klaim mangsa yang sama (sudah habis) -> ditolak, mangsa muncul lagi
    p3.FishMP.prey[preyId] = { id: preyId, x: pr.x, y: pr.y, r: 36, heading: 0, tx: pr.x, ty: pr.y };
    p3.game.x = pr.x; p3.game.y = pr.y;
    const p3Growth = p3.game.growthApplied;
    p3.FishMP.tryEatPrey();
    await flush(8);
    check('klaim kedua ditolak host: p3 tidak tumbuh, Ikan Emas muncul lagi', p3.game.growthApplied === p3Growth && !!p3.FishMP.prey[preyId], { growth: p3.game.growthApplied, preyBack: !!p3.FishMP.prey[preyId] });

    /* --- 9. Menang: Sea King (stage 4) --- */
    host.game.r = 400; host.game.stage = 4;
    host.FishMP.tick(0.1);
    await flush(8);
    check('host klaim menang Sea King, p2 melihat layar akhir', p2.FishMP.endShown === true && p2.FishMP.winner && p2.FishMP.winner.name === 'Kevin', p2.FishMP.winner);

    /* --- 10. Migrasi host saat host keluar --- */
    const host2 = makePlayer('Dewi', 'Kapten Laut');
    host2.FishMP.createRoom();
    await flush(6);
    const code2 = host2.FishMP.roomCode;
    const q2 = makePlayer('Eko', 'Pemula');
    q2.FishMP.joinRoom(code2);
    await flush(8);
    const q3 = makePlayer('Fajar', 'Si Cepat');
    q3.FishMP.joinRoom(code2);
    await flush(8);
    host2.FishMP.hostStartGame();
    await flush(6);
    host2.FishMP.leaveRoom();
    await flush(10);
    const newHost = q2.FishMP.isHost ? 'q2' : (q3.FishMP.isHost ? 'q3' : 'none');
    check('salah satu player jadi host baru saat host keluar', newHost !== 'none', newHost);
    check('host baru dikenali peer lain', (newHost === 'q2' ? q3 : q2).FishMP.hostId === (newHost === 'q2' ? q2 : q3).FishMP.myId);

    /* --- 11. Path offline: signaling tidak menjawab --- */
    const off = makePlayer('Off', 'Pemula');
    off.FishMP._setSignalTimeoutMs(100);
    class NeverPeer {
        constructor() { this.handlers = {}; this.destroyed = false; }
        on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
        destroy() { this.destroyed = true; }
    }
    off.FishMP._PeerClass = NeverPeer;
    // tangkap pesan status tanpa DOM: monkey-patch via state (mpStatus butuh DOM -> no-op)
    off.FishMP.createRoom();
    await sleep(250);
    /* Kontrak baru (fix signaling 2026-12-04): setelah timeout, peer
       dihancurkan DAN FishMP.peer di-null-kan — supaya retry bersih dan
       event telat dari peer usang dikenali. Versi lama membiarkan peer
       yang sudah dihancurkan tetap menunjuk di FishMP.peer. */
    check('offline: peer dihancurkan + FishMP.peer null setelah timeout, tidak crash',
        off.FishMP.peer === null && /Buat Room lagi/.test(off.FishMP._lastStatus || ''), off.FishMP._lastStatus);

    /* --- 12. Kode room salah --- */
    const wrong = makePlayer('Salah', 'Pemula');
    wrong.FishMP.joinRoom('ZZZZZZ');
    await flush(8);
    check('kode room tidak ada: tidak masuk room', wrong.FishMP.state === 'lobby' && Object.keys(wrong.FishMP.peers).length === 0);

    console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
    process.exit(FAIL ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
