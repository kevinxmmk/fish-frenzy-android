/* Fish Frenzy Mabar — test DOM lobby (jsdom, node).
 *
 * INI test yang seharusnya ada sebelum bug lobby ketemu: harness
 * (mp-harness.js) tidak punya DOM sama sekali dan smoke test hanya
 * statis, jadi bug mpShow vs atribut `hidden` lolos 25/25 + 35/35
 * padahal di APK asli lobby tidak pernah kebuka.
 *
 * Yang diuji, dengan index.html + mp.css + multiplayer.js ASLI:
 *  1. klik #mpBtn (nama terisi) -> #mpLobby BENAR-BENAR kelihatan
 *     (hidden === false DAN computed display !== 'none').
 *  2. tap touchend + klik sintetis berurutan -> openLobby jalan tepat
 *     1x (guard dedup bindTap).
 *  3. klik #mpBtn saat nama kosong -> lobby tetap tertutup TAPI ada
 *     feedback kelihatan (banner game, bukan diam).
 *  4. klik Buat Room tanpa PeerJS -> error tampil di dalam lobby yang
 *     kelihatan (bukan silent fail).
 *  5. hostStartGame -> lobby tertutup, #mpBoard kelihatan.
 *
 * Butuh jsdom (tidak di-vendor di repo): jalankan salah satu:
 *   npm install jsdom --no-save
 *   NODE_PATH=/path/ke/node_modules/jsdom/.. node tests/dom-lobby.js
 * Kalau jsdom tidak ada, test ini SKIP (exit 0) dengan petunjuk install.
 *
 * Catatan: test ini async karena bindTap punya guard dedup 500 ms per
 * tombol — antar tap pada tombol yang sama harus dijeda >500 ms,
 * seperti tap beneran oleh pemain (bukan dua event dalam 1 ms).
 *
 * Jalankan: node tests/dom-lobby.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

let JSDOM;
try {
    JSDOM = require('jsdom').JSDOM;
} catch (e) {
    console.log('SKIP dom-lobby: jsdom tidak terinstal.');
    console.log('  Pasang dulu: npm install jsdom --no-save');
    console.log('  lalu jalankan lagi: node tests/dom-lobby.js');
    process.exit(0);
}

const WS = path.join(__dirname, '..');
const ASSETS = path.join(WS, 'app', 'src', 'main', 'assets');
const INDEX = path.join(ASSETS, 'index.html');
const MP_CSS = path.join(ASSETS, 'css', 'mp.css');
const MP_JS = path.join(ASSETS, 'js', 'multiplayer.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
    let PASS = 0, FAIL = 0;
    function check(name, cond, extra) {
        if (cond) { PASS++; console.log('  PASS ' + name); }
        else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
    }

    console.log('== Fish Frenzy Mabar — dom-lobby (jsdom, file asli) ==');

    const html = fs.readFileSync(INDEX, 'utf8');
    const mpCss = fs.readFileSync(MP_CSS, 'utf8');
    const mpJs = fs.readFileSync(MP_JS, 'utf8');

    /* Halaman asli penuh, tapi script game TIDAK dijalankan (runScripts
       outside-only): hanya mp.css + multiplayer.js yang dievaluasi,
       persis seperti unit yang diuji. PeerJS sengaja tidak ada
       (kasus offline). */
    const dom = new JSDOM(html, {
        url: 'https://appassets.androidplatform.net/index.html',
        runScripts: 'outside-only',
        pretendToBeVisual: true,
    });
    const window = dom.window;
    const doc = window.document;
    const style = doc.createElement('style');
    style.textContent = mpCss;
    doc.head.appendChild(style);
    /* Stub showBanner game asli (ui/overlay.js) supaya feedback kelihatan
       bisa dicek: di APK asli fungsi ini memang ada (game.js dimuat duluan). */
    window.showBanner = function (text) {
        const el = doc.getElementById('banner');
        if (el) { el.textContent = text; el.style.opacity = '1'; }
    };
    window.eval(mpJs);

    const lobby = doc.getElementById('mpLobby');
    const board = doc.getElementById('mpBoard');
    const nameInput = doc.getElementById('mpName');
    const btn = doc.getElementById('mpBtn');
    const displayOf = (el) => window.getComputedStyle(el).display;
    const isVisible = (el) => el.hidden === false && displayOf(el) !== 'none';

    function hideLobby() { lobby.hidden = true; lobby.style.display = 'none'; }
    function click(el) { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })); }
    function tap(el) { el.dispatchEvent(new window.Event('touchend', { bubbles: true, cancelable: true })); }

    /* 1. Klik Mabar Online (nama terisi) -> lobby BENAR-BENAR kelihatan. */
    nameInput.value = 'TestPlayer';
    const callsBefore1 = window.FishMP._openLobbyCalls || 0;
    click(btn);
    check('klik #mpBtn membuka #mpLobby (hidden=false)', lobby.hidden === false, lobby.hidden);
    check('klik #mpBtn membuka #mpLobby (computed display bukan none)', displayOf(lobby) !== 'none', displayOf(lobby));
    check('state jadi lobby', window.FishMP.state === 'lobby', window.FishMP.state);
    check('openLobby jalan 1x dari 1 klik', (window.FishMP._openLobbyCalls || 0) - callsBefore1 === 1);

    /* 2. Tap touchend + klik sintetis berurutan -> openLobby tepat 1x. */
    hideLobby();
    await sleep(600); /* lewati guard dedup 500 ms dari tap sebelumnya */
    const callsBefore2 = window.FishMP._openLobbyCalls || 0;
    tap(btn);
    click(btn); /* klik sintetis yang kadang tetap datang sesudah touchend */
    check('tap touchend + klik membuka lobby', isVisible(lobby), { hidden: lobby.hidden, display: displayOf(lobby) });
    check('tap + klik tidak double-fire openLobby', (window.FishMP._openLobbyCalls || 0) - callsBefore2 === 1,
        (window.FishMP._openLobbyCalls || 0) - callsBefore2);

    /* 3. Nama kosong -> lobby tetap tertutup TAPI ada feedback kelihatan. */
    hideLobby();
    await sleep(600);
    nameInput.value = '';
    window.FishMP.me.name = '';
    doc.getElementById('banner').textContent = '';
    click(btn);
    check('nama kosong: lobby tetap tertutup', lobby.hidden === true, lobby.hidden);
    check('nama kosong: banner game memberi tahu (kelihatan)',
        doc.getElementById('banner').textContent.indexOf('nama') !== -1,
        doc.getElementById('banner').textContent);

    /* 4. Buat Room tanpa PeerJS -> error kelihatan di dalam lobby. */
    await sleep(600);
    nameInput.value = 'TestPlayer';
    click(btn);
    check('lobby kebuka lagi sebelum Buat Room', isVisible(lobby));
    click(doc.getElementById('mpCreateBtn'));
    const status = doc.getElementById('mpStatus').textContent;
    check('Buat Room tanpa PeerJS: status error PeerJS tampil', status.indexOf('PeerJS') !== -1, status);
    check('Buat Room tanpa PeerJS: lobby tetap kelihatan', isVisible(lobby));

    /* 5. hostStartGame -> lobby tertutup, papan skor kelihatan. */
    window.FishMP.isHost = true;
    window.FishMP.diff = 'medium';
    window.FishMP.hostStartGame();
    check('hostStartGame: lobby tertutup', lobby.hidden === true, lobby.hidden);
    check('hostStartGame: #mpBoard kelihatan (hidden=false)', board.hidden === false, board.hidden);
    check('hostStartGame: #mpBoard kelihatan (computed display bukan none)',
        displayOf(board) !== 'none', displayOf(board));
    check('hostStartGame: state playing', window.FishMP.state === 'playing', window.FishMP.state);
    window.FishMP.leaveRoom();

    dom.window.close();
    console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
    process.exit(FAIL ? 1 : 0);
}

main().catch((e) => { console.error('ERROR dom-lobby:', e); process.exit(1); });
