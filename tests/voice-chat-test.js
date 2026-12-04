/* Fish Frenzy Mabar — test voice chat / mic P2P (node, tanpa browser).
 *
 * Memuat js/multiplayer.js ASLI di dalam vm context terpisah per player,
 * dengan FakePeer (pengganti PeerJS) + adapter game palsu — pola yang
 * sama seperti tests/mp-harness.js, ditambah FakeCall (pengganti
 * PeerJS MediaConnection) + getUserMedia palsu.
 *
 * Yang dites: mic default mati, nyalakan mic = stream dibuat + semua
 * peer di-call, peer baru gabung saat mic nyala ikut di-call, peer
 * yang menerima call bisa mendengar (receive-only kalau mic-nya mati),
 * dedup satu panggilan per pasangan, matikan mic = track di-stop +
 * panggilan ditutup, mute-all, izin ditolak = mic tetap mati + game
 * jalan normal, keluar room = mic mati + audio dibersihkan, peer
 * keluar = panggilan + audionya dibersihkan, klaster mic di layout.
 *
 * Mic asli TIDAK bisa dites dari Node (butuh 2 HP + izin RECORD_AUDIO
 * + WebView): test ini menguji logika di atas getUserMedia/PeerJS.
 *
 * Jalankan: node tests/voice-chat-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MP_FILE = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'js', 'multiplayer.js');
const MP_SRC = fs.readFileSync(MP_FILE, 'utf8');
const LAYOUT_FILE = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'js', 'layout.js');
const INDEX_FILE = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'index.html');
const MANIFEST_FILE = path.join(__dirname, '..', 'app', 'src', 'main', 'AndroidManifest.xml');
const MAIN_ACTIVITY_FILE = path.join(__dirname, '..', 'app', 'src', 'main', 'java', 'com', 'fishfrenzy', 'game', 'MainActivity.java');
const LAYOUT_SRC = fs.readFileSync(LAYOUT_FILE, 'utf8');
const HTML_SRC = fs.readFileSync(INDEX_FILE, 'utf8');
const MANIFEST_SRC = fs.readFileSync(MANIFEST_FILE, 'utf8');
const MAIN_ACTIVITY_SRC = fs.readFileSync(MAIN_ACTIVITY_FILE, 'utf8');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function flush(n) { for (let i = 0; i < (n || 5); i++) await sleep(10); }

/* ---------------- FakeConn / FakePeer (disalin dari mp-harness, + call) ---------------- */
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

/* Pengganti PeerJS MediaConnection: pasangan call keluar/masuk. */
class FakeCall {
    constructor(localPeer, remotePeer, peerId, stream) {
        this.localPeer = localPeer;
        this.remotePeer = remotePeer;
        this.peer = peerId;
        this._stream = stream || null;
        this.handlers = {};
        this.pair = null;
        this.closed = false;
        this.answered = false;
    }
    on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
    emit(ev, arg) { (this.handlers[ev] || []).forEach((fn) => { try { fn(arg); } catch (e) { console.error('call handler error', e); } }); }
    answer(stream) {
        this.answered = true;
        this._answerStream = stream || null;
        setTimeout(() => {
            if (this.pair && this.pair._stream) this.emit('stream', this.pair._stream);
            if (stream && this.pair) this.pair.emit('stream', stream);
        }, 0);
    }
    close() {
        if (this.closed) return;
        this.closed = true;
        const pair = this.pair;
        setTimeout(() => { this.emit('close'); if (pair && !pair.closed) { pair.closed = true; pair.emit('close'); } }, 0);
    }
}

class FakePeer {
    static registry = {};
    static allCalls = [];
    constructor(id) {
        this.id = id;
        this.handlers = {};
        this.destroyed = false;
        this.callsMade = [];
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
    call(peerId, stream) {
        const target = FakePeer.registry[peerId];
        const out = new FakeCall(this, target, peerId, stream);
        const inc = new FakeCall(target, this, this.id, null);
        out.pair = inc; inc.pair = out;
        this.callsMade.push(out);
        FakePeer.allCalls.push(out, inc);
        setTimeout(() => { if (target) target.emit('call', inc); }, 0);
        return out;
    }
    destroy() {
        this.destroyed = true;
        delete FakePeer.registry[this.id];
    }
}

/* ---------------- Stream mic palsu ---------------- */
function fakeStream() {
    const tracks = [{ stopped: false, stop() { this.stopped = true; } }];
    return { _tracks: tracks, getTracks() { return tracks; }, getAudioTracks() { return tracks; } };
}

/* ---------------- Adapter game palsu (disalin dari mp-harness) ---------------- */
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
        Date, Math, JSON,
        navigator: { onLine: true, mediaDevices: null },
        localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); } }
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

/* Pasang getUserMedia palsu (sukses) di satu player. */
function withMic(player) {
    player.ctx.navigator.mediaDevices = {
        getUserMedia() { return Promise.resolve(fakeStream()); }
    };
}
/* Pasang getUserMedia palsu (ditolak — NotAllowedError). */
function withMicDenied(player) {
    player.ctx.navigator.mediaDevices = {
        getUserMedia() {
            const err = new Error('Permission denied');
            err.name = 'NotAllowedError';
            return Promise.reject(err);
        }
    };
}

(async function main() {
    console.log('== Fish Frenzy Mabar — voice-chat-test ==');

    /* --- 0. Statis: markup + izin + MainActivity --- */
    check('markup #mpMicBtn (tombol mic mengambang) ada', HTML_SRC.includes('id="mpMicBtn"'));
    check('markup #mpMicLobbyBtn ada', HTML_SRC.includes('id="mpMicLobbyBtn"'));
    check('markup #mpMuteAllBtn + #mpMuteAllBoardBtn ada',
        HTML_SRC.includes('id="mpMuteAllBtn"') && HTML_SRC.includes('id="mpMuteAllBoardBtn"'));
    check('css/voice.css dimuat di index.html', HTML_SRC.includes('css/voice.css'));
    check('editor layout punya slider mic (layoutMicSize)', HTML_SRC.includes('id="layoutMicSize"'));
    check('manifest: izin RECORD_AUDIO', MANIFEST_SRC.includes('android.permission.RECORD_AUDIO'));
    check('manifest: izin MODIFY_AUDIO_SETTINGS', MANIFEST_SRC.includes('android.permission.MODIFY_AUDIO_SETTINGS'));
    check('MainActivity: onPermissionRequest WebChromeClient',
        MAIN_ACTIVITY_SRC.includes('onPermissionRequest') && MAIN_ACTIVITY_SRC.includes('RESOURCE_AUDIO_CAPTURE'));
    check('MainActivity: minta izin RECORD_AUDIO saat runtime',
        MAIN_ACTIVITY_SRC.includes('requestPermissions') && MAIN_ACTIVITY_SRC.includes('RECORD_AUDIO'));
    check('multiplayer.js: peer.on(call) + peer.call + getUserMedia',
        MP_SRC.includes("peer.on('call'") && MP_SRC.includes('peer.call(') && MP_SRC.includes('getUserMedia'));
    check('layout.js: klaster mic (BASE_SIZE 56 + clusterEl mpMicBtn)',
        LAYOUT_SRC.includes('mic: 56') && LAYOUT_SRC.includes("getElementById('mpMicBtn')"));

    /* --- 1. Mic default mati + toggle di luar mabar ditolak --- */
    const solo = makePlayer('Solo', 'Pemula');
    check('mic default mati (micOn false, tidak ada stream)',
        solo.FishMP.micOn === false && solo.FishMP._micStream === null);
    check('voiceSupported() false tanpa mediaDevices', solo.FishMP.voiceSupported() === false);
    const offRes = solo.FishMP.toggleMic();
    check('toggleMic di luar mabar ditolak (reason off), mic tetap mati',
        offRes && offRes.ok === false && offRes.reason === 'off' && solo.FishMP.micOn === false);

    /* --- 2. Room 2 pemain, mic nyala di host --- */
    const host = makePlayer('Kevin', 'Raja Laut');
    withMic(host);
    host.FishMP.createRoom();
    await flush(6);
    const code = host.FishMP.roomCode;
    const p2 = makePlayer('Budi', 'Pemburu Ikan');
    withMic(p2);
    p2.FishMP.joinRoom(code);
    await flush(8);
    check('room 2 pemain terbentuk', Object.keys(host.FishMP.peers).length === 1 && p2.FishMP.me.slot === 1);

    const resOn = host.FishMP.toggleMic();
    check('toggleMic di room mengembalikan pending (izin diminta async)',
        resOn && resOn.ok === true && resOn.pending === true);
    await flush(8);
    check('host mic nyala + stream tersimpan', host.FishMP.micOn === true && !!host.FishMP._micStream);
    check('host menelepon p2 (1 panggilan suara keluar)',
        !!host.FishMP._micCalls[p2.FishMP.myId] && host.FishMP._micCalls[p2.FishMP.myId]._fishOutgoing === true);
    check('p2 menerima call + mendengar host (receive-only, mic p2 mati)',
        !!p2.FishMP._remoteAudio[host.FishMP.myId] && p2.FishMP.micOn === false);
    check('host belum mendengar p2 (p2 belum kirim suara)',
        !host.FishMP._remoteAudio[p2.FishMP.myId]);

    /* --- 3. p2 nyalakan mic juga -> dua arah bersuara, tetap 1 panggilan per pasangan --- */
    p2.FishMP.toggleMic();
    await flush(10);
    check('p2 mic nyala', p2.FishMP.micOn === true && !!p2.FishMP._micStream);
    check('host sekarang mendengar p2', !!host.FishMP._remoteAudio[p2.FishMP.myId]);
    check('p2 tetap mendengar host', !!p2.FishMP._remoteAudio[host.FishMP.myId]);
    /* Satu panggilan logis = 2 objek FakeCall (keluar + masuk). Hitung
       sisi keluar yang masih hidup: harus tepat 1 per pasangan. */
    const liveOut = FakePeer.allCalls.filter((c) => !c.closed && c._fishOutgoing === true);
    const liveAll = FakePeer.allCalls.filter((c) => !c.closed);
    check('dedup: tepat 1 panggilan suara aktif per pasangan (tidak dobel)',
        liveOut.length === 1 && liveAll.length === 2 && Object.keys(host.FishMP._micCalls).length === 1 &&
        Object.keys(p2.FishMP._micCalls).length === 1,
        { liveOut: liveOut.length, liveAll: liveAll.length, hostCalls: Object.keys(host.FishMP._micCalls).length, p2Calls: Object.keys(p2.FishMP._micCalls).length });

    /* --- 4. Peer baru gabung saat mic nyala ikut di-call --- */
    const p3 = makePlayer('Sari', 'Si Cepat');
    withMic(p3);
    p3.FishMP.joinRoom(code);
    await flush(10);
    check('p3 masuk room', p3.FishMP.me.slot === 2);
    check('host menelepon p3 (peer baru, mic host nyala)',
        !!host.FishMP._micCalls[p3.FishMP.myId]);
    check('p3 mendengar host', !!p3.FishMP._remoteAudio[host.FishMP.myId]);

    /* --- 5. Mute-all: suara teman dibisukan, mic sendiri tetap jalan --- */
    const muted = host.FishMP.toggleMuteAll();
    check('toggleMuteAll -> true, audio masuk yang ada ditandai muted',
        muted === true && host.FishMP._remoteAudio[p2.FishMP.myId].muted === true);
    check('mute-all tidak mematikan mic sendiri', host.FishMP.micOn === true);
    /* p3 belum kirim suara (mic mati) -> tidak ada audio p3 di host.
       Nyalakan mic p3: stream barunya harus langsung muted. */
    p3.FishMP.toggleMic();
    await flush(10);
    check('stream baru yang masuk saat mute-all langsung muted',
        !!host.FishMP._remoteAudio[p3.FishMP.myId] && host.FishMP._remoteAudio[p3.FishMP.myId].muted === true);
    const unmuted = host.FishMP.toggleMuteAll();
    check('toggleMuteAll lagi -> false, audio masuk tidak muted',
        unmuted === false && host.FishMP._remoteAudio[p2.FishMP.myId].muted === false &&
        host.FishMP._remoteAudio[p3.FishMP.myId].muted === false);

    /* --- 6. Matikan mic: track di-stop + panggilan ditutup --- */
    const hostStream = host.FishMP._micStream;
    const resOff = host.FishMP.toggleMic();
    await flush(6);
    check('toggleMic kedua mematikan mic',
        resOff && resOff.ok === true && resOff.off === true && host.FishMP.micOn === false);
    check('track mic di-stop', hostStream._tracks.every((t) => t.stopped === true));
    check('semua panggilan suara host ditutup', Object.keys(host.FishMP._micCalls).length === 0);
    check('stream mic di-null-kan', host.FishMP._micStream === null);

    /* --- 7. Izin mic ditolak: mic tetap mati + status jelas, game jalan --- */
    const denied = makePlayer('Tolak', 'Pemula');
    withMicDenied(denied);
    denied.FishMP.createRoom();
    await flush(6);
    denied.FishMP.toggleMic();
    await flush(6);
    check('izin ditolak: mic tetap mati, tidak crash',
        denied.FishMP.micOn === false && denied.FishMP._micStream === null);
    check('izin ditolak: status memberi tahu cara menyalakan izin',
        /Izin mic ditolak/.test(denied.FishMP._lastStatus || ''), denied.FishMP._lastStatus);
    check('izin ditolak: room + state tetap jalan (game tidak rusak)',
        denied.FishMP.active === true && denied.FishMP.state === 'lobby');

    /* --- 8. Tanpa mediaDevices di room: toggleMic unsupported --- */
    const noMic = makePlayer('Jadul', 'Pemula');
    noMic.FishMP.createRoom();
    await flush(6);
    const noMicRes = noMic.FishMP.toggleMic();
    check('tanpa mediaDevices: toggleMic unsupported, mic tetap mati',
        noMicRes && noMicRes.ok === false && noMicRes.reason === 'unsupported' && noMic.FishMP.micOn === false);

    /* --- 9. Peer keluar: panggilan + audionya dibersihkan --- */
    host.FishMP.toggleMic(); /* nyalakan lagi */
    await flush(8);
    check('host mic nyala lagi + menelepon p2/p3', host.FishMP.micOn === true &&
        !!host.FishMP._micCalls[p2.FishMP.myId] && !!host.FishMP._micCalls[p3.FishMP.myId]);
    p2.FishMP.leaveRoom();
    await flush(8);
    check('p2 keluar: host menutup panggilan + audio p2',
        !host.FishMP._micCalls[p2.FishMP.myId] && !host.FishMP._remoteAudio[p2.FishMP.myId]);
    check('p2 keluar: audio p3 di host tetap ada',
        !!host.FishMP._remoteAudio[p3.FishMP.myId] || !!host.FishMP._micCalls[p3.FishMP.myId]);
    check('p2 keluar: mic p2 sendiri mati + stream di-stop',
        p2.FishMP.micOn === false && p2.FishMP._micStream === null &&
        Object.keys(p2.FishMP._micCalls).length === 0 && Object.keys(p2.FishMP._remoteAudio).length === 0);

    /* --- 10. leaveRoom host: mic mati + semua audio dibersihkan --- */
    const hostStream2 = host.FishMP._micStream;
    host.FishMP.leaveRoom();
    await flush(6);
    check('leaveRoom: mic mati, stream di-stop, panggilan + audio kosong',
        host.FishMP.micOn === false && host.FishMP._micStream === null &&
        hostStream2._tracks.every((t) => t.stopped === true) &&
        Object.keys(host.FishMP._micCalls).length === 0 &&
        Object.keys(host.FishMP._remoteAudio).length === 0);

    /* --- 11. Klaster mic di layout.js (node, tanpa DOM) --- */
    const FishLayout = require(LAYOUT_FILE);
    check('layout: normalize menyimpan klaster mic {x,y,scale}',
        (() => {
            const n = FishLayout._normalize({ mic: { x: 0.9, y: 0.4, scale: 1.2 } });
            return n.mic && n.mic.x === 0.9 && n.mic.y === 0.4 && n.mic.scale === 1.2;
        })());
    check('layout: mic di luar batas dijepit (x 0..1, scale 0.7..1.5)',
        (() => {
            const n = FishLayout._normalize({ mic: { x: 2, y: -1, scale: 9 } });
            return n.mic && n.mic.x === 1 && n.mic.y === 0 && n.mic.scale === 1.5;
        })());
    check('layout: klaster lain (stick/buttons) tetap dinormalisasi',
        (() => {
            const n = FishLayout._normalize({ stick: { x: 0.1, y: 0.8, scale: 1 }, buttons: { x: 0.8, y: 0.8, scale: 1 } });
            return !!n.stick && !!n.buttons;
        })());

    console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
    process.exit(FAIL ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
