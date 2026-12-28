/* Kanibal Fish — Perbaikan room "tidak ditemukan" (node, tanpa browser).
 *
 * Yang diuji, dengan multiplayer.js ASLI di dalam vm context:
 *  1. HOST socket putus: peer emit 'disconnected' -> reconnect() otomatis
 *     dipanggil pada peer yang SAMA (id host tidak berubah, peer tidak
 *     dihancurkan), status "Sinyal putus, menyambung lagi…" + sinyal
 *     'down'; saat 'open' lagi -> status kembali "Room ... jadi!" dan
 *     sinyal 'ok'.
 *  2. Keluar room (leaveRoom) TIDAK memicu reconnect: destroy() memicu
 *     'disconnected' sinkron (seperti PeerJS asli), tapi karena
 *     FishMP.peer sudah di-null-kan dulu, handler diam. Sinyal 'idle'.
 *  3. Buat Room ulang juga tidak membangunkan peer lama yang sudah
 *     dihancurkan (reconnect peer lama tidak dipanggil).
 *  4. JOINER retry: connect ke host yang belum ada -> peer-unavailable
 *     TIDAK langsung gagal; connectTo dicoba ulang tiap JOIN_RETRY_MS,
 *     maks JOIN_RETRY_MAX kali, status "mencoba lagi… (percobaan ke-N
 *     dari M)"; setelah semua percobaan habis baru "Room tidak
 *     ditemukan", dan pemain tetap di lobby.
 *  5. JOINER retry berhasil: host muncul di tengah retry -> percobaan
 *     berikutnya tersambung, timer retry berhenti, pesan 'join' terkirim.
 *  6. Indikator sinyal: 'connecting' saat membuat room, 'ok' setelah
 *     'open', 'down' saat putus, 'idle' setelah keluar room.
 *  7. Error 'network' sebelum 'open' tetap fatal: peer dihancurkan +
 *     FishMP.peer null, sinyal 'idle' (tidak ada reconnect palsu).
 *
 * Jalankan: node tests/room-retry-test.js
 *   atau:  MP_FILE=/path/ke/multiplayer.js node tests/room-retry-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MP_FILE = process.env.MP_FILE ||
    path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'js', 'multiplayer.js');
const MP_SRC = fs.readFileSync(MP_FILE, 'utf8');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------- FakeConn + FakePeer ---------------- */
class FakeConn {
    constructor(localPeer, remotePeer, remoteId) {
        this.localPeer = localPeer;
        this.remotePeer = remotePeer;
        this.peer = remoteId;
        this.open = false;
        this.handlers = {};
        this.pair = null;
        this.sent = [];
    }
    on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
    emit(ev, arg) { (this.handlers[ev] || []).forEach((fn) => { try { fn(arg); } catch (e) { console.error('conn handler error', e); } }); }
    send(msg) { this.sent.push(msg); if (!this.open || !this.pair) return;
        const data = JSON.parse(JSON.stringify(msg));
        setTimeout(() => { if (this.pair.open) this.pair.emit('data', data); }, 0); }
    close() {
        if (!this.open) return;
        this.open = false;
        const pair = this.pair;
        setTimeout(() => { this.emit('close'); if (pair && pair.open) { pair.open = false; pair.emit('close'); } }, 0);
    }
}

/* Peer palsu meniru PeerJS 1.5.4 pada perilaku yang dipakai perbaikan ini:
 * - 'open' setelah 0 ms (kecuali neverOpen)
 * - destroy() memicu 'disconnected' SECARA SINKRON (seperti PeerJS asli:
 *   destroy -> disconnect -> emit 'disconnected'), baru menandai destroyed
 * - reconnect() hanya jalan kalau disconnected && !destroyed, lalu 'open' lagi
 * - connect() ke id yang tidak ada di registry -> error 'peer-unavailable'
 * - dropSocket() mensimulasikan socket putus (WiFi/data pindah, HP sleep)
 */
class FakePeer {
    static registry = {};
    constructor(id, options) {
        this.id = id;
        this.options = options || {};
        this.handlers = {};
        this.destroyed = false;
        this.disconnected = false;
        this.reconnectCalls = 0;
        this.connectCalls = 0;
        this._neverOpen = !!FakePeer.neverOpen;
        if (FakePeer.registry[id]) {
            setTimeout(() => this.emit('error', { type: 'unavailable-id' }), 0);
            this._dup = true;
            return;
        }
        FakePeer.registry[id] = this;
        if (!this._neverOpen) setTimeout(() => { if (!this.destroyed) this.emit('open', id); }, 0);
    }
    on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
    emit(ev, arg) { (this.handlers[ev] || []).forEach((fn) => { try { fn(arg); } catch (e) { console.error('peer handler error', e); } }); }
    connect(peerId) {
        this.connectCalls++;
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
    dropSocket() {
        if (this.disconnected) return;
        this.disconnected = true;
        this.emit('disconnected');
    }
    reconnect() {
        if (this.disconnected && !this.destroyed) {
            this.reconnectCalls++;
            this.disconnected = false;
            setTimeout(() => { if (!this.destroyed) this.emit('open', this.id); }, 0);
        } else if (this.destroyed) {
            throw new Error('This peer cannot reconnect to the server. It has already been destroyed.');
        } else {
            throw new Error('Peer cannot reconnect because it is not disconnected from the server!');
        }
    }
    destroy() {
        if (this.destroyed) return;
        /* Urutan PeerJS asli: disconnect() dulu (emit 'disconnected'
           sinkron), baru tandai destroyed. */
        if (!this.disconnected) { this.disconnected = true; this.emit('disconnected'); }
        this.destroyed = true;
        delete FakePeer.registry[this.id];
    }
}

function makePlayer(peerClass, online) {
    const sandbox = {
        console, setTimeout, clearTimeout, setInterval, clearInterval,
        Date, Math, JSON,
        navigator: { onLine: online !== false },
        localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); } }
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(MP_SRC, sandbox, { filename: 'multiplayer.js' });
    const FishMP = sandbox.FishMP;
    FishMP.game = { getState: () => null, banner: () => {}, sizeText: () => '', stageName: () => '' };
    FishMP.me.name = 'Test';
    FishMP.me.title = 'Pemula';
    FishMP._PeerClass = peerClass;
    return { ctx: sandbox, FishMP };
}

(async function main() {
    console.log('== Kanibal Fish — Room retry / reconnect (file: ' + MP_FILE + ') ==');
    FakePeer.registry = {};
    FakePeer.neverOpen = false;

    /* --- 1+6. Host: sinyal connecting -> ok; socket putus -> reconnect
       otomatis dengan peer yang sama; 'open' lagi -> Room jadi! --- */
    const host = makePlayer(FakePeer, true);
    host.FishMP._setSignalTimeoutMs(5000);
    host.FishMP.createRoom();
    check('host: sinyal connecting saat membuat room', host.FishMP._signalState === 'connecting' && /menghubungkan/.test(host.FishMP._lastSignal || ''), host.FishMP._lastSignal);
    await sleep(100);
    const hostCode = host.FishMP.roomCode;
    const hostPeer = host.FishMP.peer;
    check('host: room jadi + sinyal ok', /Room .* jadi!/.test(host.FishMP._lastStatus || '') && host.FishMP._signalState === 'ok' && /terhubung/.test(host.FishMP._lastSignal || ''), { status: host.FishMP._lastStatus, signal: host.FishMP._lastSignal });
    const hostIdBefore = host.FishMP.myId;
    hostPeer.dropSocket();
    /* Cek keadaan 'down' SECARA SINKRON di sini: reconnect() fake
       langsung menjadwalkan 'open' (0 ms), jadi kalau dicek setelah
       sleep, reconnect sudah selesai dan status sudah kembali
       "Room jadi!" (itu justru yang dicek di bawah). Di HP asli
       reconnect butuh waktu (TLS + WebSocket), jadi keadaan 'down'
       ini yang dilihat pemain. */
    check('host putus: reconnect() dipanggil 1x', hostPeer.reconnectCalls === 1, hostPeer.reconnectCalls);
    check('host putus: peer TIDAK dihancurkan', hostPeer.destroyed === false && host.FishMP.peer === hostPeer);
    check('host putus: status "Sinyal putus, menyambung lagi…"', /Sinyal putus, menyambung lagi/.test(host.FishMP._lastStatus || ''), host.FishMP._lastStatus);
    check('host putus: sinyal down', host.FishMP._signalState === 'down' && /putus/.test(host.FishMP._lastSignal || ''), host.FishMP._lastSignal);
    await sleep(100); /* reconnect -> 'open' lagi */
    check('host reconnect: id host TIDAK berubah', host.FishMP.myId === hostIdBefore, { dulu: hostIdBefore, kini: host.FishMP.myId });
    check('host reconnect: status kembali "Room jadi!"', /Room .* jadi!/.test(host.FishMP._lastStatus || '') && (host.FishMP._lastStatus || '').includes(hostCode), host.FishMP._lastStatus);
    check('host reconnect: sinyal ok lagi', host.FishMP._signalState === 'ok', host.FishMP._signalState);

    /* --- 2. leaveRoom TIDAK memicu reconnect --- */
    const rcBefore = hostPeer.reconnectCalls;
    host.FishMP.leaveRoom();
    await sleep(50);
    check('leaveRoom: reconnect TIDAK dipanggil lagi', hostPeer.reconnectCalls === rcBefore, { dulu: rcBefore, kini: hostPeer.reconnectCalls });
    check('leaveRoom: peer dihancurkan + FishMP.peer null', hostPeer.destroyed === true && host.FishMP.peer === null);
    check('leaveRoom: sinyal idle (—)', host.FishMP._signalState === 'idle' && /—/.test(host.FishMP._lastSignal || ''), host.FishMP._lastSignal);

    /* --- 3. Buat Room ulang: peer lama tidak dibangunkan --- */
    FakePeer.registry = {};
    const h2 = makePlayer(FakePeer, true);
    h2.FishMP._setSignalTimeoutMs(5000);
    h2.FishMP.createRoom();
    await sleep(100);
    const oldPeer = h2.FishMP.peer;
    h2.FishMP.createRoom(); /* peer lama di-destroy di dalam startPeer */
    await sleep(100);
    check('buat ulang: peer lama dihancurkan', oldPeer.destroyed === true);
    check('buat ulang: reconnect peer lama TIDAK dipanggil', oldPeer.reconnectCalls === 0, oldPeer.reconnectCalls);
    check('buat ulang: room baru jadi + sinyal ok', /Room .* jadi!/.test(h2.FishMP._lastStatus || '') && h2.FishMP._signalState === 'ok', h2.FishMP._lastStatus);
    h2.FishMP.leaveRoom();

    /* --- 4. Joiner retry: 3 percobaan lalu "Room tidak ditemukan" --- */
    FakePeer.registry = {};
    const joiner = makePlayer(FakePeer, true);
    joiner.FishMP._setSignalTimeoutMs(5000);
    joiner.FishMP._setJoinRetryMs(30);
    joiner.FishMP._setJoinRetryMax(3);
    joiner.FishMP.joinRoom('ABCDEF');
    await sleep(15); /* 'open' + percobaan pertama gagal (retry 30 ms belum jalan) */
    check('join retry: status mencoba lagi (percobaan ke-2 dari 3)', /mencoba lagi/.test(joiner.FishMP._lastStatus || '') && /ke-2 dari 3/.test(joiner.FishMP._lastStatus || ''), joiner.FishMP._lastStatus);
    check('join retry: belum menyerah setelah gagal pertama', !/tidak ditemukan/i.test(joiner.FishMP._lastStatus || ''));
    await sleep(300); /* retry 2x30ms + jeda */
    const jp = joiner.FishMP.peer;
    check('join retry: connectTo dipanggil 3x (1 awal + 2 ulang)', jp.connectCalls === 3, jp.connectCalls);
    check('join retry: setelah semua habis baru "Room tidak ditemukan"', /Room tidak ditemukan/.test(joiner.FishMP._lastStatus || ''), joiner.FishMP._lastStatus);
    check('join retry: tetap di lobby, tidak masuk room', joiner.FishMP.state === 'lobby' && Object.keys(joiner.FishMP.peers).length === 0);
    check('join retry: timer retry sudah berhenti', joiner.FishMP._joinRetryTimer === null);
    joiner.FishMP.leaveRoom();

    /* --- 5. Joiner retry berhasil: host muncul di tengah retry --- */
    FakePeer.registry = {};
    const joiner2 = makePlayer(FakePeer, true);
    joiner2.FishMP._setSignalTimeoutMs(5000);
    joiner2.FishMP._setJoinRetryMs(40);
    joiner2.FishMP._setJoinRetryMax(6);
    joiner2.FishMP.joinRoom('ABCDEF');
    await sleep(50);
    /* Host "muncul" di tengah retry: daftarkan peer host di registry. */
    const lateHost = new FakePeer('ff-fish-abcdef-host');
    await sleep(300);
    const jp2 = joiner2.FishMP.peer;
    const hostConn = joiner2.FishMP.conns['ff-fish-abcdef-host'];
    check('join sukses di tengah retry: akhirnya tersambung ke host', !!hostConn && hostConn.open === true, { calls: jp2.connectCalls, conn: !!hostConn });
    check('join sukses: timer retry berhenti setelah tersambung', joiner2.FishMP._joinRetryTimer === null);
    check('join sukses: pesan join terkirim ke host', hostConn && hostConn.sent.some((m) => m && m.t === 'join'), hostConn && hostConn.sent);
    check('join sukses: TIDAK ada pesan "Room tidak ditemukan"', !/tidak ditemukan/i.test(joiner2.FishMP._lastStatus || ''), joiner2.FishMP._lastStatus);
    joiner2.FishMP.leaveRoom();
    lateHost.destroy();

    /* --- 7. Error network sebelum open tetap fatal, tanpa reconnect --- */
    FakePeer.registry = {};
    class NetErrPeer extends FakePeer {
        constructor(id) { super(id); setTimeout(() => { if (!this.destroyed) this.emit('error', { type: 'network' }); }, 0); }
    }
    const errP = makePlayer(NetErrPeer, true);
    errP.FishMP._setSignalTimeoutMs(5000);
    errP.FishMP.createRoom();
    await sleep(100);
    check('error network: FishMP.peer null', errP.FishMP.peer === null);
    check('error network: sinyal idle (tidak pura-pura menyambung)', errP.FishMP._signalState === 'idle', errP.FishMP._signalState);
    check('error network: pesan spesifik tetap tampil', /Tidak bisa ke server signaling/.test(errP.FishMP._lastStatus || ''), errP.FishMP._lastStatus);

    console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
    process.exit(FAIL ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
