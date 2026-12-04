/* Fish Frenzy — test ledekan kematian (jsdom, node).
 *
 * Yang diuji, dengan index.html + ui/dialogs.js ASLI:
 *  1. Mati kegigit ("Kamu dimakan!") -> #gameOverRoast tampil dengan teks
 *     "WOILAH MATI CIK, DASAR SKILL ISUE", judul tetap "💀 Kamu dimakan!",
 *     tombol Main Lagi / Ganti Kesulitan tetap ada di panel.
 *  2. Mati sebab lain ("Seekor burung camar menangkapmu!") -> roast
 *     tersembunyi (hidden) dan kosong, judul tetap penyebab aslinya.
 *  3. Pindah dari kematian kegigit ke kematian lain -> roast ikut
 *     tersembunyi (tidak nyangkut dari game over sebelumnya).
 *  4. Statis: elemen #gameOverRoast + css/mati.css ter-link di index.html,
 *     dan dialogs.js tidak mengubah teks penyebab lain.
 *
 * Butuh jsdom (tidak di-vendor di repo): jalankan salah satu:
 *   npm install jsdom --no-save
 *   NODE_PATH=/path/ke/node_modules/jsdom/.. node tests/mati-test.js
 * Kalau jsdom tidak ada, test ini SKIP (exit 0) dengan petunjuk install.
 *
 * Jalankan: node tests/mati-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

let JSDOM;
try {
    JSDOM = require('jsdom').JSDOM;
} catch (e) {
    console.log('SKIP mati-test: jsdom tidak terinstal.');
    console.log('  Pasang dulu: npm install jsdom --no-save');
    console.log('  lalu jalankan lagi: node tests/mati-test.js');
    process.exit(0);
}

const WS = path.join(__dirname, '..');
const ASSETS = path.join(WS, 'app', 'src', 'main', 'assets');
const INDEX = path.join(ASSETS, 'index.html');
const DIALOGS = path.join(ASSETS, 'ui', 'dialogs.js');
const MATI_CSS = path.join(ASSETS, 'css', 'mati.css');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

console.log('== Fish Frenzy — mati-test (jsdom, file asli) ==');

const html = fs.readFileSync(INDEX, 'utf8');
const dialogsSrc = fs.readFileSync(DIALOGS, 'utf8');

/* --- 4. Cek statis --- */
check('elemen #gameOverRoast ada di index.html', html.includes('id="gameOverRoast"'));
check('css/mati.css ter-link di index.html', html.includes('css/mati.css'));
check('dialogs.js berisi teks ledekan', dialogsSrc.includes('WOILAH MATI CIK, DASAR SKILL ISUE'));
check('dialogs.js hanya meledek "Kamu dimakan!" (bukan semua kematian)',
    dialogsSrc.includes("reason === EATEN_REASON") || dialogsSrc.includes("reason === 'Kamu dimakan!'"));
check('file css/mati.css ada', fs.existsSync(MATI_CSS));
check('css/mati.css mengatur #gameOverRoast (font besar + tebal)',
    fs.existsSync(MATI_CSS) && fs.readFileSync(MATI_CSS, 'utf8').includes('#gameOverRoast'));

/* --- 1-3. Cek fungsional dengan DOM asli --- */
const dom = new JSDOM(html, { runScripts: 'dangerously' });
const { window } = dom;
const { document } = window;

// Stub global yang dipakai showGameOver (sisanya baru dipakai saat fungsi lain dipanggil).
window.player = { r: 30 };
window.sizeText = (r) => r + ' cm';
window.STAGES = [{ name: 'Burayak' }, { name: 'Ikan Kecil' }];
window.stageIndexForR = () => 0;
window.difficulty = { label: 'Mudah' };
let shownPanel = null;
window.showPanel = (name) => { shownPanel = name; };
// Muat dialogs.js sebagai script klasik supaya deklarasi fungsinya
// menempel di window (window.eval tidak melakukan itu).
const script = document.createElement('script');
script.textContent = dialogsSrc;
document.head.appendChild(script);

const title = document.getElementById('gameOverTitle');
const roast = document.getElementById('gameOverRoast');
const text = document.getElementById('gameOverText');
const againBtn = document.getElementById('againBtn');
const menuBtn = document.getElementById('menuBtn');

// 1. Mati kegigit.
window.showGameOver('Kamu dimakan!');
check('mati kegigit: judul "💀 Kamu dimakan!"', title.textContent === '💀 Kamu dimakan!');
check('mati kegigit: roast tampil (tidak hidden)', roast.hidden === false);
check('mati kegigit: teks roast persis', roast.textContent === 'WOILAH MATI CIK, DASAR SKILL ISUE');
check('mati kegigit: teks hasil tetap tampil', text.textContent.includes('Hasilmu:'));
check('mati kegigit: tombol Main Lagi tetap ada', !!againBtn && againBtn.textContent.includes('Main Lagi'));
check('mati kegigit: tombol Ganti Kesulitan tetap ada', !!menuBtn && menuBtn.textContent.includes('Ganti Kesulitan'));
check('mati kegigit: panel gameOver ditampilkan', shownPanel === 'gameOver');

// 2. Mati sebab lain (camar).
window.showGameOver('Seekor burung camar menangkapmu!');
check('mati camar: judul penyebab asli', title.textContent === '💀 Seekor burung camar menangkapmu!');
check('mati camar: roast tersembunyi', roast.hidden === true);
check('mati camar: roast kosong', roast.textContent === '');

// 3. Mati kegigit lagi setelah camar (tidak nyangkut).
window.showGameOver('Kamu dimakan!');
check('mati kegigit ulang: roast tampil lagi', roast.hidden === false && roast.textContent === 'WOILAH MATI CIK, DASAR SKILL ISUE');

console.log(`\nmati-test: ${PASS} lolos, ${FAIL} gagal`);
process.exit(FAIL ? 1 : 0);
