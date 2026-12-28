/* Fish Frenzy Mabar — test live chat P2P (node, tanpa browser).
 *
 * Memuat js/multiplayer.js ASLI di dalam vm context terpisah per player,
 * dengan FakePeer (pengganti PeerJS) + adapter game palsu — pola yang
 * sama seperti tests/mp-harness.js, tapi fokus ke chat: broadcast mesh
 * lewat data channel yang sama, nama + title pengirim, batas 100
 * karakter, anti-spam 1 detik, dan chat mati di single-player.
 *
 * Jalankan: node tests/chat-harness.js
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

/* ---------------- FakePeer: pengganti PeerJS (disalin dari mp-harness) ---------------- */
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
        paused: false, boosting: false, wag: 0, gameState: 'lobby',
        growthApplied: 0, bursts: [], banners: [], startedDiff: null,
        getState() {
            return { x: this.x, y: this.y, heading: this.heading, r: this.r,
                stage: this.stage, alive: this.alive, paused: this.paused,
                boosting: this.boosting, wag: this.wag, gameState: this.gameState };
        },
        applyGrowth(area) { this.growthApplied += area; this.r = Math.sqrt(this.r * this.r + area); return true; },
        burst(x, y, color, n, spread) { this.bursts.push({ x, y, color }); },
        banner(t) { this.banners.push(t); },
        mouth() { return { x: this.x, y: this.y, r: this.r * 0.3 }; },
        start(diff) { this.startedDiff = diff; this.gameState = 'playing'; this.alive = true; return true; },
        screenPos(wx, wy) { return { x: wx, y: wy, z: 1 }; },
        sizeText(r) { return Math.round(r) + ' r'; },
        stageName(r) { return ['Burayak', 'Ikan Kecil', 'Ikan Besar', 'Hiu', 'Raja Laut'][this.stage] || ''; }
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
    console.log('== Fish Frenzy Mabar — chat-harness ==');

    /* --- Setup: 3 player di 1 room (masih di lobby) --- */
    const host = makePlayer('Kevin', 'Raja Laut');
    host.FishMP.createRoom();
    await flush(6);
    const code = host.FishMP.roomCode;
    const p2 = makePlayer('Budi', 'Pemburu Ikan');
    p2.FishMP.joinRoom(code);
    await flush(8);
    const p3 = makePlayer('Sari', 'Si Cepat');
    p3.FishMP.joinRoom(code);
    await flush(8);
    check('setup: 3 player di room', Object.keys(host.FishMP.peers).length === 2 && p2.FishMP.me.slot === 1);

    /* --- 1. Host kirim chat -> p2 + p3 menerima, nama + title benar --- */
    const r1 = host.FishMP.sendChat('halo semua, gas mulai!');
    await flush(6);
    check('host kirim chat ok', r1.ok === true, r1);
    check('host menyimpan pesannya sendiri (self)', host.FishMP.chat.length === 1 && host.FishMP.chat[0].self === true && host.FishMP.chat[0].text === 'halo semua, gas mulai!');
    const m2 = p2.FishMP.chat[0];
    check('p2 menerima chat host (nama+title benar)', !!m2 && m2.name === 'Kevin' && m2.title === 'Raja Laut' && m2.text === 'halo semua, gas mulai!' && m2.self === false, m2);
    const m3 = p3.FishMP.chat[0];
    check('p3 menerima chat host yang sama', !!m3 && m3.name === 'Kevin' && m3.text === 'halo semua, gas mulai!', m3);

    /* --- 2. Balasan p2 -> host + p3 menerima (mesh, bukan relay host) --- */
    host.FishMP._lastChatSent = 0; p2.FishMP._lastChatSent = 0; p3.FishMP._lastChatSent = 0;
    const r2 = p2.FishMP.sendChat('siap, aku sudah di tengah laut');
    await flush(6);
    check('p2 balas chat ok', r2.ok === true, r2);
    check('host menerima balasan p2', host.FishMP.chat.some((m) => m.name === 'Budi' && m.text === 'siap, aku sudah di tengah laut'));
    check('p3 menerima balasan p2', p3.FishMP.chat.some((m) => m.name === 'Budi' && m.text === 'siap, aku sudah di tengah laut'));

    /* --- 3. Pesan terlalu panjang dipotong ke 100 karakter --- */
    p3.FishMP._lastChatSent = 0;
    const longText = 'x'.repeat(150);
    const r3 = p3.FishMP.sendChat(longText);
    await flush(6);
    check('pesan 150 karakter terkirim (ok)', r3.ok === true, r3);
    check('pesan dipotong jadi 100 karakter', p3.FishMP.chat[p3.FishMP.chat.length - 1].text.length === 100 &&
        host.FishMP.chat[host.FishMP.chat.length - 1].text.length === 100);

    /* --- 4. Anti-spam: kirim kedua dalam <1 detik ditolak --- */
    const r4 = p3.FishMP.sendChat('ini spam');
    check('kirim kedua <1 detik ditolak (spam)', r4.ok === false && r4.reason === 'spam', r4);
    check('pesan spam tidak masuk log pengirim', !p3.FishMP.chat.some((m) => m.text === 'ini spam'));
    p3.FishMP._lastChatSent = 0;
    const r4b = p3.FishMP.sendChat('ini spam');
    await flush(6);
    check('setelah jeda, kirim lagi boleh', r4b.ok === true, r4b);

    /* --- 5. Pesan kosong ditolak --- */
    p2.FishMP._lastChatSent = 0;
    const r5 = p2.FishMP.sendChat('   ');
    check('pesan kosong ditolak', r5.ok === false && r5.reason === 'empty', r5);

    /* --- 6. Chat mati di single-player (tidak aktif) --- */
    const solo = makePlayer('Solo', 'Pemula');
    const r6 = solo.FishMP.sendChat('halo?');
    check('single-player (tidak aktif): kirim ditolak', r6.ok === false && r6.reason === 'off', r6);

    /* --- 7. Log dibatasi 50 pesan (yang lama dibuang) --- */
    host.FishMP._lastChatSent = 0;
    for (let i = 0; i < 60; i++) {
        host.FishMP._lastChatSent = 0;
        host.FishMP.sendChat('pesan ke-' + i);
    }
    check('log chat dibatasi 50 pesan', host.FishMP.chat.length === 50, host.FishMP.chat.length);
    check('log hanya menyimpan 50 pesan terakhir (ke-10 s/d ke-59)', host.FishMP.chat[0].text === 'pesan ke-10' && host.FishMP.chat[49].text === 'pesan ke-59');

    /* --- 8. Keluar room membersihkan log chat --- */
    host.FishMP.leaveRoom();
    check('leaveRoom: log chat dibersihkan', host.FishMP.chat.length === 0 && host.FishMP._chatUnread === 0);

    console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
    process.exit(FAIL ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
