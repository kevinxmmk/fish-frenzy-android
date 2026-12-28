/* Fish Frenzy Mabar — test DOM live chat (jsdom, node).
 *
 * Menguji panel chat dengan index.html + mp.css + multiplayer.js ASLI
 * (pola yang sama seperti tests/dom-lobby.js): panel bisa dibuka/tutup,
 * kirim pesan tampil dengan nama pengirim, Enter mengirim, spam
 * ditolak dengan hint, HTML di pesan di-escape (tidak dieksekusi),
 * dan badge unread muncul saat panel tertutup.
 *
 * Butuh jsdom (tidak di-vendor di repo): jalankan salah satu:
 *   npm install jsdom --no-save
 *   NODE_PATH=/path/ke/node_modules/jsdom/.. node tests/dom-chat.js
 * Kalau jsdom tidak ada, test ini SKIP (exit 0) dengan petunjuk install.
 *
 * Catatan: bindTap punya guard dedup 500 ms per tombol — antar tap pada
 * tombol yang sama harus dijeda >500 ms. sendChat punya anti-spam 1
 * detik — antar kirim harus dijeda atau reset _lastChatSent.
 *
 * Jalankan: node tests/dom-chat.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

let JSDOM;
try {
    JSDOM = require('jsdom').JSDOM;
} catch (e) {
    console.log('SKIP dom-chat: jsdom tidak terinstal.');
    console.log('  Pasang dulu: npm install jsdom --no-save');
    console.log('  lalu jalankan lagi: node tests/dom-chat.js');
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

    console.log('== Fish Frenzy Mabar — dom-chat (jsdom, file asli) ==');

    const html = fs.readFileSync(INDEX, 'utf8');
    const mpCss = fs.readFileSync(MP_CSS, 'utf8');
    const mpJs = fs.readFileSync(MP_JS, 'utf8');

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
    window.showBanner = function (text) {
        const el = doc.getElementById('banner');
        if (el) { el.textContent = text; el.style.opacity = '1'; }
    };
    window.eval(mpJs);

    const lobby = doc.getElementById('mpLobby');
    const panel = doc.getElementById('mpChat');
    const log = doc.getElementById('mpChatLog');
    const input = doc.getElementById('mpChatInput');
    const nameInput = doc.getElementById('mpName');
    const displayOf = (el) => window.getComputedStyle(el).display;
    const isVisible = (el) => el.hidden === false && displayOf(el) !== 'none';
    function click(el) { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })); }
    function key(el, keyName) {
        el.dispatchEvent(new window.KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true }));
    }

    /* 0. Panel chat awalnya tertutup. */
    check('panel chat awalnya hidden', panel.hidden === true);

    /* 1. Buka lobby dulu, lalu buka chat dari lobby. */
    nameInput.value = 'Kevin';
    click(doc.getElementById('mpBtn'));
    check('lobby kebuka', isVisible(lobby));
    await sleep(600);
    click(doc.getElementById('mpChatLobbyBtn'));
    check('tombol chat di lobby membuka panel (hidden=false)', panel.hidden === false, panel.hidden);
    check('panel chat kelihatan (computed display bukan none)', displayOf(panel) !== 'none', displayOf(panel));
    check('panel chat menampilkan kode room (— saat belum ada room)', doc.getElementById('mpChatRoom').textContent === '—');

    /* 2. Kirim pesan lewat tombol Kirim: tampil + input kosong. */
    input.value = 'halo semua, gas!';
    click(doc.getElementById('mpChatSendBtn'));
    check('pesan terkirim tampil di log', log.textContent.indexOf('halo semua, gas!') !== -1, log.textContent);
    check('nama pengirim tampil di log', log.textContent.indexOf('Kevin') !== -1);
    check('input dikosongkan setelah kirim', input.value === '');
    check('pesan sendiri ditandai (class mp-chat-self)', log.innerHTML.indexOf('mp-chat-self') !== -1);

    /* 3. Kirim lewat Enter. */
    window.FishMP._lastChatSent = 0;
    input.value = 'lewat enter';
    key(input, 'Enter');
    check('Enter mengirim pesan', log.textContent.indexOf('lewat enter') !== -1);

    /* 4. Spam: kirim kedua <1 detik ditolak + hint muncul. */
    await sleep(600); /* lewati guard dedup 500 ms bindTap dari klik Kirim sebelumnya */
    input.value = 'spam spam';
    click(doc.getElementById('mpChatSendBtn'));
    check('spam ditolak (pesan tidak masuk log)', log.textContent.indexOf('spam spam') === -1);
    check('hint spam tampil', doc.getElementById('mpChatHint').textContent.indexOf('Pelan-pelan') !== -1,
        doc.getElementById('mpChatHint').textContent);

    /* 5. HTML di pesan di-escape, tidak jadi elemen. */
    await sleep(600); /* lewati guard dedup 500 ms bindTap dari klik Kirim sebelumnya */
    window.FishMP._lastChatSent = 0;
    input.value = '<script>alert(1)</script> hai';
    click(doc.getElementById('mpChatSendBtn'));
    check('tag script di-escape di innerHTML', log.innerHTML.indexOf('&lt;script&gt;') !== -1, log.innerHTML.slice(-300));
    check('tidak ada elemen script di log', log.querySelectorAll('script').length === 0);
    check('teks pesan tetap terbaca', log.textContent.indexOf('<script>alert(1)</script> hai') !== -1);

    /* 6. Badge unread: panel ditutup, pesan masuk -> badge muncul; buka panel -> badge hilang. */
    click(doc.getElementById('mpChatCloseBtn'));
    check('tombol Tutup menutup panel', panel.hidden === true);
    window.FishMP._onChat('peer-budi', { t: 'chat', name: 'Budi', title: 'Pemburu Ikan', slot: 1, text: 'aku di sini', ts: Date.now() });
    const badges = doc.querySelectorAll('.mp-chat-badge');
    check('pesan masuk saat panel tertutup: badge tampil (2 tombol)', badges.length === 2 && !badges[0].hidden && badges[0].textContent === '1',
        { n: badges.length, hidden: badges[0] && badges[0].hidden, text: badges[0] && badges[0].textContent });
    check('pesan masuk tetap tampil di log', log.textContent.indexOf('aku di sini') !== -1);
    await sleep(600);
    click(doc.getElementById('mpChatLobbyBtn'));
    check('buka panel: badge hilang (sudah dibaca)', badges[0].hidden === true && badges[1].hidden === true);

    /* 7. Tombol chat di papan skor (saat main) juga membuka panel. */
    click(doc.getElementById('mpChatCloseBtn'));
    window.FishMP.isHost = true;
    window.FishMP.hostStartGame();
    check('saat main: papan skor kelihatan', isVisible(doc.getElementById('mpBoard')));
    await sleep(600);
    click(doc.getElementById('mpChatBoardBtn'));
    check('tombol chat di papan skor membuka panel', isVisible(panel));

    window.FishMP.leaveRoom();
    dom.window.close();
    console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
    process.exit(FAIL ? 1 : 0);
}

main().catch((e) => { console.error('ERROR dom-chat:', e); process.exit(1); });
