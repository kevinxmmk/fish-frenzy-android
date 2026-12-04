/* Kanibal Fish — Wadah/panel HUD dihapus, isinya tetap: test STATIS (node, tanpa browser).
 *
 * Memastikan perubahan ini murni visual dan sesuai klarifikasi final user:
 *  1. css/hud-nocard.css ada + dimuat di index.html SETELAH css/ui-modern.css
 *     (supaya aturannya menang atas kartu kaca ui-modern).
 *  2. Semua id DOM yang dipakai JS tetap ada (tidak ada yang dihapus/
 *     diganti nama) — bandingkan dengan basis combined7; tidak ada id baru.
 *  3. TIDAK ADA file JS yang berubah vs basis — perubahan ini murni CSS.
 *  4. Aturan kunci ada: #bars tanpa latar/border/padding/backdrop-filter
 *     (wadah kartunya hilang).
 *  5. TIDAK ADA yang disembunyikan: file CSS tidak mengandung satu pun
 *     `display: none`, tidak menyentuh #hud sama sekali (pojok kiri atas
 *     "1.6 g · 6 cm, Burayak, Mudah" biarin aja), dan tidak mengubah
 *     lebar bar (.barBg tetap 160px dari styles.css).
 *  6. CSS baru valid secara struktur (kurung seimbang).
 *
 * Jalankan: node tests/hud-nocard-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WS = path.join(__dirname, '..');
const BASIS = '/home/hatch/workspace/fish-frenzy-combined7';
const ASSETS = path.join(WS, 'app', 'src', 'main', 'assets');
const INDEX = path.join(ASSETS, 'index.html');
const NOCARD = path.join(ASSETS, 'css', 'hud-nocard.css');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

console.log('== Kanibal Fish — Wadah HUD dihapus, isinya tetap (statis) ==');

const html = fs.readFileSync(INDEX, 'utf8');
const basisHtml = fs.readFileSync(path.join(BASIS, 'app', 'src', 'main', 'assets', 'index.html'), 'utf8');
const css = fs.readFileSync(NOCARD, 'utf8');
/* Cek aturan hanya pada kode CSS (komentar diabaikan — komentar boleh
   menyebut #hud / #coinHud untuk penjelasan). */
const rulesOnly = css.replace(/\/\*[\s\S]*?\*\//g, '');

/* 1. File baru ada + dimuat terakhir. */
check('css/hud-nocard.css ada', fs.existsSync(NOCARD));
check('index.html memuat css/hud-nocard.css', html.includes('css/hud-nocard.css'));
check('hud-nocard.css dimuat setelah css/ui-modern.css',
    html.indexOf('css/hud-nocard.css') > html.indexOf('css/ui-modern.css'));
check('hud-nocard.css dimuat setelah styles.css',
    html.indexOf('css/hud-nocard.css') > html.indexOf('styles.css'));
check('file lama css/hud-hide.css sudah tidak ada', !fs.existsSync(path.join(ASSETS, 'css', 'hud-hide.css')));
check('index.html tidak lagi memuat hud-hide.css', !html.includes('hud-hide.css'));

/* 2. Tidak ada id DOM yang hilang/berubah vs basis; tidak ada id baru. */
function idsOf(src) {
    return new Set([...src.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
}
const newIds = idsOf(html), oldIds = idsOf(basisHtml);
const missingIds = [...oldIds].filter((id) => !newIds.has(id));
const addedIds = [...newIds].filter((id) => !oldIds.has(id));
check('semua id DOM basis tetap ada (' + oldIds.size + ' id)', missingIds.length === 0, missingIds);
/* Gabungan: id baru hanya #mpSignal dari perbaikan room "tidak ditemukan"
   (indikator sinyal lobby, 2026-12-04). */
const KNOWN_NEW_IDS = new Set(['mpSignal']);
const unexpectedIds = addedIds.filter((id) => !KNOWN_NEW_IDS.has(id));
check('id DOM baru hanya #mpSignal (indikator sinyal)', unexpectedIds.length === 0, unexpectedIds);
for (const id of ['hud', 'bars', 'pauseBtn', 'stageName', 'sizeText', 'difficultyName',
    'growLabel', 'growBar', 'boostBar', 'depthBar', 'fps']) {
    check('id #' + id + ' tetap ada', html.includes('id="' + id + '"'));
}

/* 3. Tidak ada file JS yang berubah vs basis (murni CSS). */
function jsFiles(root) {
    const out = [];
    (function walk(dir) {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
            const p = path.join(dir, e.name);
            if (e.isDirectory()) walk(p);
            else if (e.name.endsWith('.js')) out.push(p);
        }
    })(root);
    return out.sort();
}
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'); }
const basisJs = jsFiles(path.join(BASIS, 'app', 'src', 'main', 'assets'));
const changedJs = [];
for (const f of basisJs) {
    const rel = path.relative(path.join(BASIS, 'app', 'src', 'main', 'assets'), f);
    const mine = path.join(ASSETS, rel);
    if (!fs.existsSync(mine) || sha(mine) !== sha(f)) changedJs.push(rel);
}
/* Gabungan: yang boleh berubah hanya js/multiplayer.js (perbaikan room
   "tidak ditemukan": reconnect + retry gabung, 2026-12-04). */
const KNOWN_CHANGED_JS = new Set(['js/multiplayer.js']);
const unexpectedJs = changedJs.filter((rel) => !KNOWN_CHANGED_JS.has(rel));
check('file JS yang berubah vs basis hanya js/multiplayer.js (' + basisJs.length + ' file)', unexpectedJs.length === 0, unexpectedJs);

/* 4. Aturan kunci ada: wadah #bars hilang. */
function hasRule(re) { return re.test(css); }
check('#bars tanpa latar (background transparent)', hasRule(/#bars\s*\{[^}]*background:\s*transparent/s));
check('#bars tanpa border', hasRule(/#bars\s*\{[^}]*border:\s*none/s));
check('#bars tanpa padding', hasRule(/#bars\s*\{[^}]*padding:\s*0/s));
check('#bars tanpa backdrop-filter', hasRule(/#bars\s*\{[^}]*backdrop-filter:\s*none/s));

/* 5. TIDAK ADA yang disembunyikan / diubah isinya. */
check('tidak ada display:none di file ini', !/display\s*:\s*none/.test(rulesOnly));
check('#hud TIDAK disentuh sama sekali (pojok kiri biarin aja)', !/#hud/.test(rulesOnly));
check('tidak ada aturan .barBg (lebar bar tetap 160px dari styles.css)', !/\.barBg/.test(rulesOnly));
check('tidak ada aturan #pauseBtn (tombol jeda tetap 44px dari styles.css)', !/#pauseBtn/.test(rulesOnly));
check('tidak ada aturan #coinHud (chip koin tetap seperti semula)', !/#coinHud/.test(rulesOnly));
check('tidak ada aturan #fps / #growLabel (indikator tetap tampil)', !/#fps/.test(rulesOnly) && !/#growLabel/.test(rulesOnly));

/* 6. CSS valid secara struktur (kurung seimbang). */
const open = (css.match(/\{/g) || []).length, close = (css.match(/\}/g) || []).length;
check('kurung CSS seimbang (' + open + ' buka / ' + close + ' tutup)', open === close && open > 0);

/* 7. index.html hanya berubah 2 baris vs basis: link hud-nocard.css +
   div #mpSignal (indikator sinyal, perbaikan room "tidak ditemukan"). */
const stripped = html.replace('<link rel="stylesheet" href="css/hud-nocard.css?v=1">\n', '')
    .replace('  <div class="mp-signal" id="mpSignal">📶 Sinyal: —</div>\n', '');
check('index.html hanya tambah link hud-nocard.css + div #mpSignal', stripped === basisHtml);

console.log('== ' + PASS + ' lolos, ' + FAIL + ' gagal ==');
process.exit(FAIL ? 1 : 0);
