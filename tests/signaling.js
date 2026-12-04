/* Fish Frenzy Mabar — test jalur signaling (node, tanpa browser).
 *
 * Yang diuji, dengan multiplayer.js ASLI di dalam vm context:
 *  1. HP offline (navigator.onLine === false) -> Buat Room langsung
 *     memberi pesan offline, TANPA membuat Peer dan TANPA menunggu
 *     timeout 12 detik.
 *  2. Peer lambat tapi akhirnya 'open' (di dalam timeout) -> room jadi.
 *  3. Peer tidak pernah 'open' (NeverPeer) -> setelah timeout peer
 *     dihancurkan, FishMP.peer === null, pesan timeout MENYEBUT retry
 *     lewat tombol Buat Room (tanpa reload).
 *  4. Peer error 'network' sebelum 'open' -> pesan error spesifik
 *     TIDAK ditimpa pesan timeout (bug lama: error handler tidak
 *     membersihkan timer, jadi 8 detik kemudian pesan spesifik hilang
 *     diganti pesan generik). Peer ikut dihancurkan + FishMP.peer null.
 *  5. Retry tanpa reload: setelah gagal (NeverPeer + timeout), Buat
 *     Room lagi dengan Peer yang bisa 'open' -> room jadi.
 *  6. Opsi PeerJS eksplisit: host 0.peerjs.com, port 443, path '/',
 
 *     secure true, key 'peerjs' (bukan mengandalkan default library).
 *  7. Join Room saat offline -> pesan offline langsung, tidak ada Peer.
 *
 * Test 4 adalah penangkap regresi bug yang dilaporkan user: di APK
 * build #4 yang kelihatan selalu pesan timeout, padahal penyebab
 * aslinya (di kasus itu: izin INTERNET tidak ada di manifest, jadi
 * socket tidak pernah terhubung) seharusnya tampil sebagai pesan
 * error spesifik. Jalankan file ini ke multiplayer.js LAMA (branch)
 * dengan MP_FILE=... untuk melihat test 4 GAGAL di sana.
 *
 * Jalankan: node tests/signaling.js
 *   atau:  MP_FILE=/path/ke/multiplayer.js node tests/signaling.js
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

/* ---------------- Peer palsu ---------------- */
function makePeerClass(behavior) {
    // behavior: { openAfterMs|null, errorType|null, errorAfterMs }
    return class TestPeer {
        static lastOptions = null;
        constructor(id, options) {
            this.id = id;
            this.options = options || {};
            TestPeer.lastOptions = this.options;
            this.handlers = {};
            this.destroyed = false;
            if (behavior.errorType) {
                setTimeout(() => { if (!this.destroyed) this.emit('error', { type: behavior.errorType }); },
                    behavior.errorAfterMs || 0);
            } else if (behavior.openAfterMs !== null && behavior.openAfterMs !== undefined) {
                setTimeout(() => { if (!this.destroyed) this.emit('open', id); }, behavior.openAfterMs);
            }
            // openAfterMs null + tanpa error = tidak pernah menjawab (NeverPeer)
        }
        on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
        emit(ev, arg) { (this.handlers[ev] || []).forEach((fn) => { try { fn(arg); } catch (e) { console.error('handler error', e); } }); }
        connect() { const c = { on() { return this; }, send() {}, close() {} }; return c; }
        destroy() { this.destroyed = true; }
    };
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
    console.log('== Fish Frenzy Mabar — signaling (file: ' + MP_FILE + ') ==');

    /* 1. Offline: langsung pesan offline, tanpa Peer, tanpa menunggu. */
    const off = makePlayer(makePeerClass({ openAfterMs: 0 }), false);
    off.FishMP.createRoom();
    await sleep(50);
    check('offline: tidak ada Peer dibuat', off.FishMP.peer === null || off.FishMP.peer === undefined, !!off.FishMP.peer);
    check('offline: pesan menyebut offline', /offline/i.test(off.FishMP._lastStatus || ''), off.FishMP._lastStatus);
    check('offline: pesan menyuruh nyalakan data/Wi-Fi', /data\/Wi-Fi|Wi-Fi/i.test(off.FishMP._lastStatus || ''), off.FishMP._lastStatus);

    /* 2. Peer lambat (buka setelah 150 ms, timeout 5000 ms) -> room jadi. */
    const slow = makePlayer(makePeerClass({ openAfterMs: 150 }), true);
    slow.FishMP._setSignalTimeoutMs(5000);
    slow.FishMP.createRoom();
    await sleep(400);
    check('peer lambat: room jadi (status Room ... jadi!)', /Room .* jadi!/.test(slow.FishMP._lastStatus || ''), slow.FishMP._lastStatus);
    check('peer lambat: isHost + peer masih hidup', slow.FishMP.isHost === true && slow.FishMP.peer && !slow.FishMP.peer.destroyed);

    /* 3. Peer tidak pernah menjawab -> timeout, peer dihancurkan + null, pesan sebut retry. */
    const never = makePlayer(makePeerClass({ openAfterMs: null }), true);
    never.FishMP._setSignalTimeoutMs(100);
    never.FishMP.createRoom();
    await sleep(300);
    check('timeout: peer dihancurkan', never.FishMP.peer === null || (never.FishMP.peer && never.FishMP.peer.destroyed), never.FishMP.peer && never.FishMP.peer.destroyed);
    check('timeout: FishMP.peer null (bersih buat retry)', never.FishMP.peer === null, never.FishMP.peer);
    check('timeout: pesan menyebut coba lagi lewat Buat Room', /Buat Room lagi/.test(never.FishMP._lastStatus || ''), never.FishMP._lastStatus);

    /* 4. Error 'network' sebelum open -> pesan spesifik TIDAK ditimpa timeout. */
    const errP = makePlayer(makePeerClass({ errorType: 'network', errorAfterMs: 0 }), true);
    errP.FishMP._setSignalTimeoutMs(100);
    errP.FishMP.createRoom();
    await sleep(50);
    const msgAfterError = errP.FishMP._lastStatus || '';
    check('error network: pesan spesifik langsung tampil', /Tidak bisa ke server signaling/.test(msgAfterError), msgAfterError);
    await sleep(300); /* lewati batas timeout lama: pesan harus TETAP yang spesifik */
    check('error network: pesan TIDAK ditimpa pesan timeout', (errP.FishMP._lastStatus || '') === msgAfterError,
        { dulu: msgAfterError, kini: errP.FishMP._lastStatus });
    check('error network: pesan tidak mengandung "tidak menjawab dalam"', !/tidak menjawab dalam/.test(errP.FishMP._lastStatus || ''), errP.FishMP._lastStatus);
    check('error network: FishMP.peer null', errP.FishMP.peer === null, errP.FishMP.peer);

    /* 5. Retry tanpa reload setelah gagal. */
    const retry = makePlayer(makePeerClass({ openAfterMs: null }), true);
    retry.FishMP._setSignalTimeoutMs(100);
    retry.FishMP.createRoom();
    await sleep(300);
    check('retry: percobaan pertama gagal (peer null)', retry.FishMP.peer === null);
    retry.FishMP._PeerClass = makePeerClass({ openAfterMs: 0 });
    retry.FishMP._setSignalTimeoutMs(5000);
    retry.FishMP.createRoom();
    await sleep(200);
    check('retry: Buat Room lagi tanpa reload -> room jadi', /Room .* jadi!/.test(retry.FishMP._lastStatus || ''), retry.FishMP._lastStatus);

    /* 6. Opsi PeerJS eksplisit. */
    const OptPeer = makePeerClass({ openAfterMs: 0 });
    const opt = makePlayer(OptPeer, true);
    opt.FishMP._setSignalTimeoutMs(5000);
    opt.FishMP.createRoom();
    await sleep(100);
    const o = OptPeer.lastOptions || {};
    check('opsi PeerJS: host 0.peerjs.com', o.host === '0.peerjs.com', o.host);
    check('opsi PeerJS: port 443', o.port === 443, o.port);
    check('opsi PeerJS: path /', o.path === '/', o.path);
    check('opsi PeerJS: secure true', o.secure === true, o.secure);
    check('opsi PeerJS: key peerjs', o.key === 'peerjs', o.key);

    /* 7. Join Room saat offline -> pesan offline langsung. */
    const offJoin = makePlayer(makePeerClass({ openAfterMs: 0 }), false);
    offJoin.FishMP.joinRoom('ABCDEF');
    await sleep(50);
    check('join offline: tidak ada Peer dibuat', offJoin.FishMP.peer === null || offJoin.FishMP.peer === undefined);
    check('join offline: pesan menyebut offline', /offline/i.test(offJoin.FishMP._lastStatus || ''), offJoin.FishMP._lastStatus);

    console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
    process.exit(FAIL ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
