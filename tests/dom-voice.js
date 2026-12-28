/* Fish Frenzy Mabar — test DOM voice chat / mic (jsdom, node).
 *
 * Menguji tombol mic + editor layout dengan index.html + voice.css +
 * layout.css + layout.js + multiplayer.js ASLI (pola yang sama seperti
 * tests/dom-chat.js): tombol mic ada dan default mati, tombol mic di
 * lobby menyalakan mic (dengan getUserMedia palsu), tombol mic
 * mengambang tampil saat main, tombol mic bisa dipindah + diubah
 * ukuran lewat "Atur Layout" (klaster 'mic'), mute-all, dan keluar
 * room mematikan mic.
 *
 * Butuh jsdom (tidak di-vendor di repo): jalankan salah satu:
 *   npm install jsdom --no-save
 *   NODE_PATH=/path/ke/node_modules/jsdom/.. node tests/dom-voice.js
 * Kalau jsdom tidak ada, test ini SKIP (exit 0) dengan petunjuk install.
 *
 * Catatan: bindTap punya guard dedup 500 ms per tombol — antar tap pada
 * tombol yang sama harus dijeda >500 ms.
 *
 * Jalankan: node tests/dom-voice.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

let JSDOM;
try {
    JSDOM = require('jsdom').JSDOM;
} catch (e) {
    console.log('SKIP dom-voice: jsdom tidak terinstal.');
    console.log('  Pasang dulu: npm install jsdom --no-save');
    console.log('  lalu jalankan lagi: node tests/dom-voice.js');
    process.exit(0);
}

const WS = path.join(__dirname, '..');
const ASSETS = path.join(WS, 'app', 'src', 'main', 'assets');
const INDEX = path.join(ASSETS, 'index.html');
const MP_CSS = path.join(ASSETS, 'css', 'mp.css');
const VOICE_CSS = path.join(ASSETS, 'css', 'voice.css');
const LAYOUT_CSS = path.join(ASSETS, 'css', 'layout.css');
const MP_JS = path.join(ASSETS, 'js', 'multiplayer.js');
const LAYOUT_JS = path.join(ASSETS, 'js', 'layout.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fakeStream() {
    const tracks = [{ stopped: false, stop() { this.stopped = true; } }];
    return { _tracks: tracks, getTracks() { return tracks; }, getAudioTracks() { return tracks; } };
}

async function main() {
    let PASS = 0, FAIL = 0;
    function check(name, cond, extra) {
        if (cond) { PASS++; console.log('  PASS ' + name); }
        else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
    }

    console.log('== Fish Frenzy Mabar — dom-voice (jsdom, file asli) ==');

    const html = fs.readFileSync(INDEX, 'utf8');
    const mpCss = fs.readFileSync(MP_CSS, 'utf8');
    const voiceCss = fs.readFileSync(VOICE_CSS, 'utf8');
    const layoutCss = fs.readFileSync(LAYOUT_CSS, 'utf8');
    const mpJs = fs.readFileSync(MP_JS, 'utf8');
    const layoutJs = fs.readFileSync(LAYOUT_JS, 'utf8');

    const dom = new JSDOM(html, {
        url: 'https://appassets.androidplatform.net/index.html',
        runScripts: 'outside-only',
        pretendToBeVisual: true,
    });
    const window = dom.window;
    const doc = window.document;
    [mpCss, voiceCss, layoutCss].forEach((css) => {
        const style = doc.createElement('style');
        style.textContent = css;
        doc.head.appendChild(style);
    });
    window.showBanner = function (text) {
        const el = doc.getElementById('banner');
        if (el) { el.textContent = text; el.style.opacity = '1'; }
    };
    window.eval(layoutJs);
    window.eval(mpJs);

    const displayOf = (el) => window.getComputedStyle(el).display;
    const isVisible = (el) => el.hidden === false && displayOf(el) !== 'none';
    function click(el) { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })); }

    const micBtn = doc.getElementById('mpMicBtn');
    const micLobbyBtn = doc.getElementById('mpMicLobbyBtn');
    const muteBtn = doc.getElementById('mpMuteAllBtn');
    const muteBoardBtn = doc.getElementById('mpMuteAllBoardBtn');
    const lobby = doc.getElementById('mpLobby');

    /* 0. Tombol mic ada, default mati + tersembunyi (bukan mabar). */
    check('tombol mic mengambang ada', !!micBtn);
    check('tombol mic lobby + mute-all ada', !!micLobbyBtn && !!muteBtn && !!muteBoardBtn);
    check('mic default mati (FishMP.micOn false)', window.FishMP.micOn === false);
    check('tombol mic mengambang awalnya hidden', micBtn.hidden === true);
    check('tombol mic lobby bertuliskan Mic: Mati', micLobbyBtn.textContent.indexOf('Mati') !== -1);

    /* 1. toggleMic di luar mabar ditolak. */
    const offRes = window.FishMP.toggleMic();
    check('toggleMic di luar mabar ditolak (reason off)',
        offRes && offRes.ok === false && offRes.reason === 'off' && window.FishMP.micOn === false);

    /* 2. Buka lobby, nyalakan mic tanpa mediaDevices -> unsupported. */
    doc.getElementById('mpName').value = 'Kevin';
    click(doc.getElementById('mpBtn'));
    check('lobby kebuka', isVisible(lobby));
    await sleep(600);
    click(micLobbyBtn);
    await sleep(100);
    check('tanpa mediaDevices: mic tetap mati',
        window.FishMP.micOn === false && window.FishMP._micStream === null);
    check('tanpa mediaDevices: status memberi tahu mic tidak didukung',
        (window.FishMP._lastStatus || '').indexOf('tidak didukung') !== -1, window.FishMP._lastStatus);

    /* 3. Pasang getUserMedia palsu, nyalakan mic dari lobby. */
    try {
        window.navigator.mediaDevices = { getUserMedia: () => Promise.resolve(fakeStream()) };
    } catch (e) {
        Object.defineProperty(window.navigator, 'mediaDevices', {
            value: { getUserMedia: () => Promise.resolve(fakeStream()) }, configurable: true
        });
    }
    check('voiceSupported() true dengan mediaDevices palsu', window.FishMP.voiceSupported() === true);
    await sleep(600); /* lewati guard dedup 500 ms bindTap */
    click(micLobbyBtn);
    await sleep(200);
    check('mic nyala setelah getUserMedia sukses',
        window.FishMP.micOn === true && !!window.FishMP._micStream);
    check('tombol mic lobby berubah jadi Mic: Nyala', micLobbyBtn.textContent.indexOf('Nyala') !== -1);
    check('tombol mic mengambang ikut nyala (class mp-mic-on)',
        micBtn.classList.contains('mp-mic-on') && micBtn.textContent === '🎙️');

    /* 4. Saat main, tombol mic mengambang tampil. */
    window.FishMP.isHost = true;
    window.FishMP.hostStartGame();
    check('saat main: tombol mic mengambang kelihatan', isVisible(micBtn));

    /* 5. Mute-all lewat tombol di papan skor. */
    await sleep(600);
    click(muteBoardBtn);
    check('mute-all nyala setelah klik tombol di papan skor', window.FishMP.micMutedAll === true);
    check('tombol mute-all berubah jadi Suara: Nyala', muteBoardBtn.textContent.indexOf('Suara: Nyala') !== -1);
    await sleep(600);
    click(muteBoardBtn);
    check('mute-all mati setelah klik lagi', window.FishMP.micMutedAll === false);

    /* 6. Editor layout: tombol mic bisa dipindah + diubah ukuran. */
    const editorOpened = window.FishLayout.openEditor();
    check('editor layout kebuka', editorOpened === true);
    check('saat edit: tombol mic dipaksa tampil (meski sedang main)',
        displayOf(micBtn) !== 'none');
    check('saat edit: tombol mic dapat outline + gagang seret',
        micBtn.classList.contains('layout-draggable') && !!micBtn.querySelector('.layout-grip'));
    const micSlider = doc.getElementById('layoutMicSize');
    check('editor layout punya slider mic', !!micSlider);
    micSlider.value = '120';
    micSlider.dispatchEvent(new window.Event('input', { bubbles: true }));
    check('slider mic 120% -> skala mic 1.2 tersimpan',
        window.FishLayout.current.mic && window.FishLayout.current.mic.scale === 1.2,
        window.FishLayout.current.mic);
    check('slider mic mengubah transform tombol mic',
        (micBtn.style.transform || '').indexOf('scale(1.2)') !== -1, micBtn.style.transform);
    check('slider mic tersimpan di localStorage (fishFrenzy.layout.v1)',
        (window.localStorage.getItem('fishFrenzy.layout.v1') || '').indexOf('"mic"') !== -1);
    window.FishLayout.closeEditor();
    check('tutup editor: gagang seret mic hilang',
        !micBtn.querySelector('.layout-grip') || micBtn.querySelector('.layout-grip').style.display === 'none');
    check('reset layout: mic kembali ke posisi bawaan (null)',
        (() => { window.FishLayout.reset(); return window.FishLayout.current.mic === null; })());

    /* 7. Keluar room mematikan mic. */
    window.FishMP.leaveRoom();
    check('leaveRoom: mic mati + stream di-stop',
        window.FishMP.micOn === false && window.FishMP._micStream === null);
    check('leaveRoom: tombol mic mengambang sembunyi lagi', micBtn.hidden === true);

    dom.window.close();
    console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
    process.exit(FAIL ? 1 : 0);
}

main().catch((e) => { console.error('ERROR dom-voice:', e); process.exit(1); });
