/* Fish Frenzy — Mode tes uang tak terbatas (SEMENTARA).
 *
 * Memuat js/skins.js ASLI (tanpa DOM, tanpa game): localStorage
 * di-stub. Yang dites: tombol tes men-top-up koin ke 99.999, tidak
 * menumpuk kalau ditekan berulang, pembelian skin termahal tetap
 * lewat jalur normal (saldo berkurang seperti biasa), saldo tidak
 * pernah minus, dan koin hasil tes tersimpan (reload).
 *
 * Jalankan: node tests/unlimited-koin-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

function makeStorage(initial) {
    const data = Object.assign({}, initial || {});
    return {
        getItem: (k) => (k in data ? data[k] : null),
        setItem: (k, v) => { data[k] = String(v); },
        removeItem: (k) => { delete data[k]; },
        _data: data
    };
}
const SKINS_FILE = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'js', 'skins.js');
function loadSkins(storage) {
    global.localStorage = storage;
    delete require.cache[require.resolve(SKINS_FILE)];
    return require(SKINS_FILE);
}

console.log('== Fish Frenzy — Mode tes uang tak terbatas ==');

var storage = makeStorage();
var S = loadSkins(storage);

/* 1. API mode tes ada */
check('grantTestCoins ada dan TEST_COINS = 99999',
    typeof S.grantTestCoins === 'function' && S.TEST_COINS === 99999, S.TEST_COINS);
check('koin awal 0', S.coinsNow() === 0);

/* 2. Top-up ke 99.999, tidak menumpuk */
check('grantTestCoins() dari 0 -> 99999', S.grantTestCoins() === 99999);
check('tekan lagi tidak menumpuk (tetap 99999)', S.grantTestCoins() === 99999);

/* 3. Beli skin termahal lewat jalur normal */
var r = S.buy('rainbow');
check('beli Pelangi Ajaib (2000) berhasil, koin 97999, langsung dipakai',
    r.ok === true && r.bought === true && S.coinsNow() === 97999 &&
    S.isOwned('rainbow') && S.currentSkinId() === 'rainbow', r);

/* 4. Beli semua skin lain: semua berhasil, saldo tidak minus */
var allOk = true;
S.SKINS.forEach(function (s) {
    var res = S.buy(s.id);
    if (!res.ok || !S.isOwned(s.id)) allOk = false;
});
var totalHarga = S.SKINS.reduce(function (a, s) { return a + s.price; }, 0);
check('beli semua skin berhasil, saldo = 99999 - total harga (' + totalHarga + ')',
    allOk && S.coinsNow() === 99999 - totalHarga,
    { coins: S.coinsNow(), totalHarga: totalHarga });
check('saldo tidak pernah minus', S.coinsNow() >= 0);

/* 5. Top-up lagi setelah belanja: kembali ke 99.999 */
check('grantTestCoins() setelah belanja -> 99999 lagi', S.grantTestCoins() === 99999);

/* 6. Jalur dapat koin normal tidak berubah */
check('awardCoins(5) tetap menambah 5 (bukan menimpa)', S.awardCoins(5) === 100004);
check('awardCoins negatif / nol tidak mengubah saldo', S.awardCoins(-50) === 100004 && S.awardCoins(0) === 100004);

/* 7. Tersimpan (reload dengan storage yang sama) */
var S2 = loadSkins(storage);
check('reload: koin + semua skin tetap tersimpan',
    S2.coinsNow() === 100004 && S2.isOwned('rainbow') && S2.isOwned('lpg'),
    { coins: S2.coinsNow() });

/* 8. Cek statis: tombol tes ada di index.html + CSS-nya ada */
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'index.html'), 'utf8');
check('id #testCoinsBtn ada di index.html', html.includes('id="testCoinsBtn"'));
check('tombol berlabel jelas "Uang Tak Terbatas (Tes)"', html.includes('Uang Tak Terbatas (Tes)'));
check('catatan mode tes sementara ada di index.html', html.includes('Mode tes sementara'));
check('tombol ada di dalam overlay #skinShop',
    html.indexOf('id="testCoinsBtn"') > html.indexOf('id="skinShop"') &&
    html.indexOf('id="testCoinsBtn"') < html.indexOf('id="skinGrid"') + 2000);
const css = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'css', 'skins.css'), 'utf8');
check('gaya .test-coins-btn ada di skins.css', css.includes('.test-coins-btn'));
const js = fs.readFileSync(SKINS_FILE, 'utf8');
check('grantTestCoins didefinisikan di skins.js', js.includes('function grantTestCoins()'));
check('harga skin tidak diubah (pelangi tetap 2000)', S.skinById('rainbow').price === 2000);

console.log('\n' + PASS + ' lolos, ' + FAIL + ' gagal.');
process.exit(FAIL ? 1 : 0);
