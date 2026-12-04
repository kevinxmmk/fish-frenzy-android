/* Fish Frenzy Mabar — smoke test STATIS (node, tanpa browser).
 *
 * TIDAK menjalankan kode game: hanya membaca file sebagai teks dan
 * memeriksa konsistensi struktur (id DOM, urutan script, tidak ada
 * referensi ke global game Feeding Frenzy) + `node --check` (parse
 * saja, tanpa eksekusi) untuk file JS yang diubah.
 *
 * Jalankan: node tests/smoke.js
 *   (butuh folder assets repo asli di FF_ORIG, atau lewati cek itu
 *    dengan hanya memeriksa folder workspace ini)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const WS = path.join(__dirname, '..');
const ASSETS = path.join(WS, 'app', 'src', 'main', 'assets');
const MP_JS = path.join(ASSETS, 'js', 'multiplayer.js');
const INDEX = path.join(ASSETS, 'index.html');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

console.log('== Fish Frenzy Mabar — smoke (statis) ==');

const mpSrc = fs.readFileSync(MP_JS, 'utf8');
const html = fs.readFileSync(INDEX, 'utf8');

/* 1. Semua id DOM yang dipakai multiplayer.js ada di index.html. */
const usedIds = new Set();
for (const m of mpSrc.matchAll(/\$\('([A-Za-z0-9_]+)'\)/g)) usedIds.add(m[1]);
for (const m of mpSrc.matchAll(/getElementById\('([A-Za-z0-9_]+)'\)/g)) usedIds.add(m[1]);
const missing = [...usedIds].filter((id) => !html.includes('id="' + id + '"'));
check('semua id DOM yang dipakai multiplayer.js ada di index.html (' + usedIds.size + ' id)', missing.length === 0, missing);

/* 2. Urutan script: PeerJS sebelum multiplayer, multiplayer setelah xbox-controller. */
const iPeer = html.indexOf('js/peerjs.min.js');
const iMp = html.indexOf('js/multiplayer.js');
const iXbox = html.indexOf('xbox-controller.js');
check('script PeerJS dimuat sebelum multiplayer.js', iPeer !== -1 && iMp !== -1 && iPeer < iMp);
check('script multiplayer.js dimuat setelah xbox-controller.js', iXbox !== -1 && iMp !== -1 && iXbox < iMp);
check('css/mp.css dimuat di index.html', html.includes('css/mp.css'));

/* 3. Markup lobby lengkap. */
['mpLobby', 'mpName', 'mpTitle', 'mpCreateBtn', 'mpJoinBtn', 'mpRoomCode',
 'mpRoomInfo', 'mpRoomCodeText', 'mpCopyBtn', 'mpSlots', 'mpStartBtn',
 'mpLeaveBtn', 'mpStatus', 'mpBoard', 'mpBoardList', 'mpEnd', 'mpEndBoard',
 'mpEndBtn', 'mpBtn', 'mpFx'].forEach((id) => {
    check('markup #' + id + ' ada', html.includes('id="' + id + '"'));
});

/* 4. Tidak ada referensi ke global game Feeding Frenzy (repo yang salah). */
const forbidden = ['fishEnemiesList', 'playerNa', 'nameEnt', 'fishPlayer', 'container.getBoundingClientRect',
    'removeFishRandomMotion', 'playEatingSound', 'resetTheGameAfterThePlayerFishDies', 'selectUp', 'setPlayerNumber'];
const found = forbidden.filter((s) => mpSrc.includes(s));
check('multiplayer.js tidak mereferensikan global Feeding Frenzy', found.length === 0, found);

/* 5. Tidak ada pemanggilan langsung ke startGame (ada di IIFE game.js) — harus lewat klik tombol. */
const mpNoComments = mpSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
check('multiplayer.js memulai game lewat klik tombol difficulty',
    mpNoComments.includes("btn[data-difficulty=") && !/\bstartGame\s*\(/.test(mpNoComments));

/* 6. Semua hook dijaga FishMP.active / state playing. */
check('sendState dijaga active+playing', /if \(!FishMP\.active \|\| FishMP\.state !== 'playing'\) return;/.test(mpSrc));

/* 7. node --check (parse saja) untuk JS yang diubah. */
for (const f of [MP_JS, path.join(__dirname, 'mp-harness.js'), path.join(__dirname, 'dom-lobby.js')]) {
    try {
        execFileSync('node', ['--check', f], { stdio: 'pipe' });
        check('node --check ' + path.basename(f), true);
    } catch (e) {
        check('node --check ' + path.basename(f), false, String(e.stderr || e.message).slice(0, 200));
    }
}

/* 8. File-file yang dijanjikan ada. */
['js/peerjs.min.js', 'css/mp.css', 'js/multiplayer.js', 'index.html'].forEach((f) => {
    check('file ada: app/src/main/assets/' + f, fs.existsSync(path.join(ASSETS, f)));
});
check('file ada: MULTIPLAYER.md', fs.existsSync(path.join(WS, 'MULTIPLAYER.md')));
check('file ada: PR_BODY.md', fs.existsSync(path.join(WS, 'PR_BODY.md')));
check('file ada: tests/dom-lobby.js', fs.existsSync(path.join(__dirname, 'dom-lobby.js')));

/* 9. Perbaikan bug lobby tidak kebuka (2026-12-04, APK build #3).
 * Akar masalah: #mpLobby/#mpBoard/#mpEnd memakai atribut `hidden` dan
 * mp.css menegaskan `#mpLobby[hidden]{display:none}` — mpShow lama hanya
 * mengeset style.display, jadi lobby tidak pernah kelihatan meski
 * openLobby() jalan sempurna. Test harness (tanpa DOM) + smoke statis
 * tidak bisa menangkap ini; tests/dom-lobby.js (jsdom) yang menangkapnya. */
check('mpShow men-toggle atribut hidden', /el\.hidden\s*=\s*!show/.test(mpSrc), 'mpShow harus set el.hidden = !show');
check('helper bindTap ada (touchend + click + guard dedup)',
    /function bindTap/.test(mpSrc) && mpSrc.includes("addEventListener('touchend'") && /lastFire/.test(mpSrc));
check('tombol Mabar di-bind via bindTap', /bindTap\(\$\('mpBtn'\)/.test(mpSrc));
check('tombol lobby (Buat/Gabung/Mulai) di-bind via bindTap',
    /bindTap\(\$\('mpCreateBtn'\)/.test(mpSrc) && /bindTap\(\$\('mpJoinBtn'\)/.test(mpSrc) && /bindTap\(\$\('mpStartBtn'\)/.test(mpSrc));
check('openLobby: nama kosong tampilkan banner (tidak diam)',
    mpSrc.includes("FishMP.game.banner('Isi dulu namamu"));
check('openLobby: dibungkus try/catch dengan pesan gagal', mpSrc.includes('Mabar gagal dibuka'));
check('init: bindMpButtons jalan sebelum fillTitleSelect',
    mpSrc.indexOf('bindMpButtons();') !== -1 && mpSrc.indexOf('bindMpButtons();') < mpSrc.indexOf('fillTitleSelect();'));
check('init: tiap langkah dijaga try/catch', /try \{ bindMpButtons\(\); \} catch/.test(mpSrc));

/* 10. Mystery Box (2026-12-04): kotak (?) + senjata + stun 5 detik.
 * Hook game.js / render.js harus ada, kalau tidak box tidak pernah
 * muncul / tidak tergambar meski sim/mystery.js termuat. */
const MYSTERY_JS = path.join(ASSETS, 'sim', 'mystery.js');
const mysterySrc = fs.readFileSync(MYSTERY_JS, 'utf8');
const gameSrc = fs.readFileSync(path.join(ASSETS, 'game.js'), 'utf8');
const renderSrc = fs.readFileSync(path.join(ASSETS, 'render', 'render.js'), 'utf8');
const soundsSrc = fs.readFileSync(path.join(ASSETS, 'ui', 'sounds.js'), 'utf8');
for (const f of [MYSTERY_JS, path.join(ASSETS, 'game.js'), path.join(ASSETS, 'render', 'render.js'),
    path.join(ASSETS, 'ui', 'sounds.js'), path.join(__dirname, 'mystery-test.js'), path.join(__dirname, 'mystery-mp-test.js')]) {
    try {
        execFileSync('node', ['--check', f], { stdio: 'pipe' });
        check('node --check ' + path.basename(f), true);
    } catch (e) {
        check('node --check ' + path.basename(f), false, String(e.stderr || e.message).slice(0, 200));
    }
}
check('markup #itemBtn (tombol senjata) ada', html.includes('id="itemBtn"'));
check('css/mystery.css dimuat di index.html', html.includes('css/mystery.css'));
check('script sim/mystery.js dimuat setelah sim/player.js, sebelum game.js',
    html.indexOf('sim/player.js') !== -1 && html.indexOf('sim/mystery.js') !== -1 &&
    html.indexOf('sim/player.js') < html.indexOf('sim/mystery.js') &&
    html.indexOf('sim/mystery.js') < html.indexOf('game.js'));
check('game.js: resetMystery() di startGame', gameSrc.includes('resetMystery()'));
check('game.js: updateMystery(dt) tiap frame setelah npcsEat',
    gameSrc.indexOf('npcsEat(dt);') !== -1 && gameSrc.indexOf('updateMystery(dt);') > gameSrc.indexOf('npcsEat(dt);'));
check('render.js: gambar box + garis bidik + bintang stun',
    renderSrc.includes('drawMysteryWorld(') && renderSrc.includes('drawMysteryAim(') && renderSrc.includes('drawStunStars('));
check('multiplayer.js: pesan mbox/blast ditangani',
    mpSrc.includes("case 'mbox':") && mpSrc.includes("case 'blast':") && mpSrc.includes('mbox-take'));
check('multiplayer.js: state 10 Hz membawa flag stun', mpSrc.includes('stun: !!st.stun'));
check('sounds.js: bunyi buka box + ledakan + stun',
    soundsSrc.includes("GameEvents.on('mbox'") && soundsSrc.includes("GameEvents.on('blast'") && soundsSrc.includes("GameEvents.on('stun'"));
check('mystery.js: STUN_TIME = 5 detik', /STUN_TIME = 5/.test(mysterySrc));
check('mystery.js: ada RPG + granat + bom + jaring',
    ['rpg', 'grenade', 'bomb', 'net'].every((id) => mysterySrc.includes("id: '" + id + "'")));
check('mystery.js: pemain tidak kena ledakan sendiri (cek owner)',
    mysterySrc.includes('ownBlast'));

/* 11. Voice chat / mic (2026-12-04): suara P2P lewat PeerJS yang sama.
 * Mic default mati, tombol mic mengambang bisa dikustomisasi lewat
 * "Atur Layout" (klaster 'mic'), izin RECORD_AUDIO di manifest +
 * onPermissionRequest di MainActivity. */
const VOICE_CSS = path.join(ASSETS, 'css', 'voice.css');
const LAYOUT_JS = path.join(ASSETS, 'js', 'layout.js');
const MANIFEST = path.join(WS, 'app', 'src', 'main', 'AndroidManifest.xml');
const MAIN_ACTIVITY = path.join(WS, 'app', 'src', 'main', 'java', 'com', 'fishfrenzy', 'game', 'MainActivity.java');
const voiceCss = fs.readFileSync(VOICE_CSS, 'utf8');
const layoutSrc = fs.readFileSync(LAYOUT_JS, 'utf8');
const manifestSrc = fs.readFileSync(MANIFEST, 'utf8');
const mainActivitySrc = fs.readFileSync(MAIN_ACTIVITY, 'utf8');
for (const f of [LAYOUT_JS, path.join(__dirname, 'voice-chat-test.js'), path.join(__dirname, 'dom-voice.js')]) {
    try {
        execFileSync('node', ['--check', f], { stdio: 'pipe' });
        check('node --check ' + path.basename(f), true);
    } catch (e) {
        check('node --check ' + path.basename(f), false, String(e.stderr || e.message).slice(0, 200));
    }
}
['mpMicBtn', 'mpMicLobbyBtn', 'mpMuteAllBtn', 'mpMuteAllBoardBtn', 'layoutMicSize'].forEach((id) => {
    check('markup #' + id + ' ada', html.includes('id="' + id + '"'));
});
check('css/voice.css dimuat di index.html', html.includes('css/voice.css'));
check('multiplayer.js: mic default mati (micOn: false)', mpSrc.includes('micOn: false'));
check('multiplayer.js: panggilan suara masuk dijawab (peer.on call)',
    mpSrc.includes("peer.on('call'") && mpSrc.includes('onIncomingCall'));
check('multiplayer.js: mic nyala menelepon semua peer (peer.call)',
    mpSrc.includes('peer.call(') && mpSrc.includes('callPeerVoice'));
check('multiplayer.js: mic diminta lewat getUserMedia (audio saja)',
    mpSrc.includes('getUserMedia') && mpSrc.includes('video: false'));
check('multiplayer.js: keluar room mematikan mic (stopMic di leaveRoom)',
    /function leaveRoom\(\)[\s\S]*?stopMic\(\);/.test(mpSrc));
check('layout.js: klaster mic bisa dipindah + diubah ukuran',
    layoutSrc.includes('mic: 56') && layoutSrc.includes("getElementById('mpMicBtn')") &&
    layoutSrc.includes("'stick', 'buttons', 'mic'"));
check('voice.css: tombol mic mengambang bulat + status nyala/mati',
    voiceCss.includes('#mpMicBtn') && voiceCss.includes('.mp-mic-on') && voiceCss.includes('.mp-mic-off'));
check('manifest: izin RECORD_AUDIO + MODIFY_AUDIO_SETTINGS',
    manifestSrc.includes('android.permission.RECORD_AUDIO') && manifestSrc.includes('android.permission.MODIFY_AUDIO_SETTINGS'));
check('MainActivity: onPermissionRequest grant audio capture + minta izin runtime',
    mainActivitySrc.includes('onPermissionRequest') && mainActivitySrc.includes('RESOURCE_AUDIO_CAPTURE') &&
    mainActivitySrc.includes('requestPermissions'));

console.log('\n== Hasil: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
process.exit(FAIL ? 1 : 0);
