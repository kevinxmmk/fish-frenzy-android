/* Kanibal Fish — UI Modern: test STATIS (node, tanpa browser).
 *
 * Memastikan modernisasi UI murni visual:
 *  1. css/ui-modern.css ada + dimuat di index.html (setelah semua CSS lama).
 *  2. Semua id/class DOM yang dipakai JS tetap ada (tidak ada yang
 *     dihapus/diganti nama) — bandingkan dengan basis combined6.
 *  3. File JS yang berubah vs basis hanya js/layout.js + js/multiplayer.js
 *     (voice chat + panel layout/chat dari gabungan ini) — ui-modern
 *     sendiri tidak mengubah JS.
 *  4. CSS baru valid secara struktur (kurung seimbang, tanpa aturan yang
 *     menyentuh posisi kontrol custom layout).
 *  5. Aturan modern kunci ada (tombol pil, gradasi, kaca, tekan, fokus,
 *     reduced-motion).
 *
 * Jalankan: node tests/ui-modern-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WS = path.join(__dirname, '..');
const BASIS = '/home/hatch/workspace/fish-frenzy-combined6';
const ASSETS = path.join(WS, 'app', 'src', 'main', 'assets');
const INDEX = path.join(ASSETS, 'index.html');
const MODERN = path.join(ASSETS, 'css', 'ui-modern.css');
const XBOX = path.join(ASSETS, 'xbox-controller.css');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

console.log('== Kanibal Fish — UI Modern (statis) ==');

const html = fs.readFileSync(INDEX, 'utf8');
const basisHtml = fs.readFileSync(path.join(BASIS, 'app', 'src', 'main', 'assets', 'index.html'), 'utf8');
const modern = fs.readFileSync(MODERN, 'utf8');
const xbox = fs.readFileSync(XBOX, 'utf8');

/* 1. File baru ada + dimuat terakhir. */
check('css/ui-modern.css ada', fs.existsSync(MODERN));
check('index.html memuat css/ui-modern.css', html.includes('css/ui-modern.css'));
check('ui-modern.css dimuat setelah css/mati.css',
    html.indexOf('css/ui-modern.css') > html.indexOf('css/mati.css'));
check('ui-modern.css dimuat setelah styles.css',
    html.indexOf('css/ui-modern.css') > html.indexOf('styles.css'));

/* 2. Tidak ada id DOM yang hilang/berubah vs basis. */
function idsOf(src) {
    return new Set([...src.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
}
const newIds = idsOf(html), oldIds = idsOf(basisHtml);
const missingIds = [...oldIds].filter((id) => !newIds.has(id));
const addedIds = [...newIds].filter((id) => !oldIds.has(id));
check('semua id DOM basis tetap ada (' + oldIds.size + ' id)', missingIds.length === 0, missingIds);
/* Gabungan: id baru hanya dari voice chat + panel layout/chat (bukan dari ui-modern),
   ditambah #mpSignal dari perbaikan room "tidak ditemukan" (indikator sinyal lobby). */
const KNOWN_NEW_IDS = new Set(['mpMicBtn', 'mpMicLobbyBtn', 'mpMuteAllBtn', 'mpMuteAllBoardBtn',
    'layoutBackdrop', 'layoutCloseXBtn', 'layoutMicSize', 'layoutMicSizeVal',
    'layoutChatSize', 'layoutChatSizeVal', 'mpSignal']);
const unexpectedIds = addedIds.filter((id) => !KNOWN_NEW_IDS.has(id));
check('id DOM baru hanya dari voice chat + panel layout/chat', unexpectedIds.length === 0, unexpectedIds);

/* 3. Tidak ada file JS yang berubah vs basis (murni visual). */
function walk(dir, out) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, out);
        else if (e.name.endsWith('.js')) out.push(p);
    }
    return out;
}
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const changedJs = [];
for (const f of walk(ASSETS, [])) {
    const rel = path.relative(ASSETS, f);
    const basisFile = path.join(BASIS, 'app', 'src', 'main', 'assets', rel);
    if (!fs.existsSync(basisFile)) changedJs.push(rel + ' (baru)');
    else if (sha(f) !== sha(basisFile)) changedJs.push(rel);
}
/* Gabungan: file JS yang berubah hanya js/layout.js + js/multiplayer.js
   (voice chat + panel layout/chat); ui-modern sendiri tidak mengubah JS. */
const KNOWN_CHANGED_JS = new Set(['js/layout.js', 'js/multiplayer.js']);
const unexpectedJs = changedJs.filter((rel) => !KNOWN_CHANGED_JS.has(rel));
check('file JS yang berubah vs basis hanya js/layout.js + js/multiplayer.js (' + walk(ASSETS, []).length + ' file dicek)', unexpectedJs.length === 0, unexpectedJs);

/* 4. CSS baru valid secara struktur. */
const stripped = modern.replace(/\/\*[\s\S]*?\*\//g, '');
const open = (stripped.match(/{/g) || []).length;
const close = (stripped.match(/}/g) || []).length;
check('kurung kurawal ui-modern.css seimbang', open === close && open > 0, { open, close });
check('tidak ada "position:" untuk #xboxStick/#xboxButtons (layout pemain aman)',
    !/#xbox(Stick|Buttons)\s*{[^}]*position\s*:/s.test(modern));
check('tidak ada aturan display:none baru untuk tombol',
    !/\.btn[^{]*{[^}]*display\s*:\s*none/s.test(modern));
check('tidak ada !important yang mematikan display elemen',
    !/display\s*:\s*none\s*!important/.test(modern));

/* 5. Aturan modern kunci ada. */
for (const [name, re] of [
    ['tombol pil (border-radius 999px)', /--ui-radius-pill:\s*999px/],
    ['gradasi primer biru laut', /--ui-primary:\s*linear-gradient/],
    ['tombol .btn gradasi + tekan', /#overlay \.btn:active\s*{[^}]*transform:\s*var\(--ui-press\)/s],
    ['tombol sekunder kaca (backdrop-filter)', /#overlay \.btn\.secondary\s*{[^}]*backdrop-filter:\s*blur\(10px\)/s],
    ['toggle aktif gradasi', /\.btn\.toggle\.active\s*{[^}]*background:\s*var\(--ui-primary\)/s],
    ['judul gradasi laut', /#overlay h1:not\(\.kingTitle\)\s*{[^}]*background-clip:\s*text/s],
    ['HUD kartu kaca', /#bars\s*{[^}]*backdrop-filter:\s*blur\(10px\)/s],
    ['mp-btn pil + tekan', /\.mp-btn:active\s*{[^}]*transform:\s*var\(--ui-press\)/s],
    ['input/select cincin fokus', /\.mp-select:focus,\s*\.mp-input:focus\s*{[^}]*box-shadow:\s*0 0 0 3px rgba\(79, 195, 247, 0\.35\)/s],
    ['chat gelembung pesan', /\.mp-chat-msg\s*{[^}]*border-radius:\s*12px/s],
    ['chat pesan sendiri beda warna', /\.mp-chat-self\.mp-chat-msg\s*{[^}]*background:\s*rgba\(41, 182, 246, 0\.20\)/s],
    ['chip koin emas gradasi', /\.coin-chip\s*{[^}]*background:\s*linear-gradient\(180deg, #ffe082/s],
    ['tombol senjata pil + kilau', /\.item-btn\s*{[^}]*border-radius:\s*var\(--ui-radius-pill\)/s],
    ['slider modern (thumb putih)', /input\[type="range"\]::-webkit-slider-thumb\s*{[^}]*border-radius:\s*50%/s],
    ['fokus keyboard terlihat', /:focus-visible\s*{[^}]*outline:\s*2px solid #b3e5fc/s],
    ['reduced-motion mematikan animasi', /@media \(prefers-reduced-motion: reduce\)\s*{[^}]*animation:\s*none/s],
]) check('aturan modern: ' + name, re.test(modern));

/* 6. xbox-controller.css masih lengkap (hanya dipoles, bukan dirombak). */
for (const sel of ['#xboxPad', '#xboxStick', '#xboxKnob', '#xboxButtons', '.xbox-btn',
    '#xboxBtnY', '#xboxBtnX', '#xboxBtnB', '#xboxBtnA', '#xboxToggle']) {
    check('xbox-controller.css masih punya ' + sel, xbox.includes(sel));
}
check('tombol Xbox punya transisi tekan', /\.xbox-btn\s*{[^}]*transition:\s*transform 0\.1s ease/s.test(xbox));
check('analog Xbox kaca (backdrop blur)', /#xboxStick\s*{[^}]*backdrop-filter:\s*blur\(6px\)/s.test(xbox));
check('xbox-controller.css tidak mengubah ukuran/posisi tombol',
    !/#xboxBtn[YXBA]\s*{[^}]*width/s.test(xbox) && xbox.includes('width: 54px'));

console.log('\n' + PASS + ' lolos, ' + FAIL + ' gagal.');
process.exit(FAIL === 0 ? 0 : 1);
