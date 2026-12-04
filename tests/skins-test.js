/* Fish Frenzy — Toko Skin Absurd: test logika dompet + toko (node).
 *
 * Memuat js/skins.js ASLI (tanpa DOM, tanpa game): localStorage
 * di-stub, GameEvents tidak ada. Yang dites: daftar skin, beli/
 * pakai, saldo tidak pernah minus, skin terkunci sebelum dibeli,
 * skin terpilih tersimpan, gambar skin tidak throw.
 *
 * Jalankan: node tests/skins-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

let PASS = 0, FAIL = 0;
function check(name, cond, extra) {
    if (cond) { PASS++; console.log('  PASS ' + name); }
    else { FAIL++; console.log('  FAIL ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }
}

/* localStorage stub (dipakai bersama antar require ulang). */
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
/* ctx palsu: mencatat pemanggilan, tidak menggambar apa-apa. */
function fakeCtx() {
    const calls = [];
    const ctx = new Proxy({}, {
        get(t, prop) {
            if (prop === '_calls') return calls;
            if (typeof prop === 'string') {
                return function () { calls.push(prop); };
            }
            return undefined;
        },
        set(t, prop, v) { t[prop] = v; return true; }
    });
    return ctx;
}
function fakeCanvas() {
    return {
        width: 120, height: 72,
        getContext: function () { return fakeCtx(); }
    };
}

console.log('== Fish Frenzy — Toko Skin Absurd (dompet + toko) ==');

var storage = makeStorage();
var S = loadSkins(storage);

/* 1. Daftar skin */
check('13 skin, id unik', S.SKINS.length === 13 && new Set(S.SKINS.map((s) => s.id)).size === 13, S.SKINS.map((s) => s.id));
check('semua skin punya nama + deskripsi + harga >= 0',
    S.SKINS.every((s) => s.name && s.desc && typeof s.price === 'number' && s.price >= 0));
check('skin benda (body) ada 10 + 2 tint + klasik',
    S.SKINS.filter((s) => s.kind === 'body').length === 10 && S.SKINS.filter((s) => s.kind === 'tint').length === 3);
check('Spon Cuci Piring gratis (0 koin) dan kind body',
    S.skinById('sponge').price === 0 && S.skinById('sponge').kind === 'body');
check('harga bertingkat: sabun 100 < lpg 500 < kasur 900 < pelangi 2000 < sawit 2500',
    S.skinById('soap').price === 100 && S.skinById('lpg').price === 500 &&
    S.skinById('mattress').price === 900 && S.skinById('rainbow').price === 2000 &&
    S.skinById('sawit').price === 2500);
check('Truk Muat Sawit: skin termahal + efek sawit + deskripsi efek',
    S.skinById('sawit').price === Math.max.apply(null, S.SKINS.map((s) => s.price)) &&
    S.skinById('sawit').kind === 'body' && S.skinById('sawit').effect === 'sawit' &&
    typeof S.skinById('sawit').effectDesc === 'string' && S.skinById('sawit').effectDesc.length > 0);
check('konstanta efek sawit sudah dihapus (efek dash tidak pakai peluang/koin)',
    S.SAWIT_CHANCE === undefined && S.SAWIT_BONUS === undefined && typeof S.maybeSawitBonus !== 'function');

/* 2. Keadaan awal */
check('koin awal 0', S.coinsNow() === 0);
check('klasik + spons sudah dimiliki dari awal', S.isOwned('classic') && S.isOwned('sponge'));
check('skin awal = klasik', S.currentSkinId() === 'classic');
check('skin tidak dikenal -> null', S.skinById('tidak-ada') === null);

/* 3. Beli dengan koin tidak cukup */
var r = S.buy('soap');
check('beli sabun tanpa koin gagal (alasan coins)', r.ok === false && r.reason === 'coins' && r.need === 100, r);
check('gagal beli tidak mengubah koin / owned', S.coinsNow() === 0 && !S.isOwned('soap'));
check('beli skin tidak dikenal gagal', S.buy('tidak-ada').ok === false);

/* 4. Dapat koin lalu beli */
check('awardCoins(100) -> 100', S.awardCoins(100) === 100);
r = S.buy('soap');
check('beli sabun 100 berhasil, koin jadi 0, langsung dipakai', r.ok === true && r.bought === true && S.coinsNow() === 0 && S.isOwned('soap') && S.currentSkinId() === 'soap', r);
r = S.buy('soap');
check('beli lagi skin yang sudah dimiliki tidak menagih koin', r.ok === true && S.coinsNow() === 0, r);

/* 5. Pakai / ganti skin */
check('pakai klasik (dimiliki) berhasil', S.equip('classic') === true && S.currentSkinId() === 'classic');
check('pakai lpg (belum dimiliki) gagal, skin tetap klasik', S.equip('lpg') === false && S.currentSkinId() === 'classic');
check('pakai skin tidak dikenal gagal', S.equip('tidak-ada') === false);

/* 6. Saldo tidak pernah minus */
S.awardCoins(500);
r = S.buy('lpg');
check('beli gas LPG 500 berhasil, koin 0', r.ok === true && S.coinsNow() === 0 && S.isOwned('lpg'), r);
check('awardCoins negatif / nol tidak mengubah saldo', S.awardCoins(-50) === 0 && S.awardCoins(0) === 0);

/* 7. Warna + gambar skin */
check('skinColor mahkota = emas', S.skinColor('crown', '#4fc3f7') === '#d4af37');
check('skinColor pelangi = hsl(...)', /^hsl\(\d+,90%,55%\)$/.test(S.skinColor('rainbow', '#4fc3f7')));
check('skinColor klasik = warna dasar', S.skinColor('classic', '#4fc3f7') === '#4fc3f7');
var ctx = fakeCtx();
check('drawBodySkin spons menggambar (true)', S.drawBodySkin(ctx, 'sponge', 100, 100, 15, 0, 1, 0.5) === true && ctx._calls.length > 5, ctx._calls.length);
check('drawBodySkin klasik tidak menggambar (false)', S.drawBodySkin(fakeCtx(), 'classic', 100, 100, 15, 0, 1, 0) === false);
var allBodyOk = true;
S.SKINS.filter((s) => s.kind === 'body').forEach(function (s) {
    try { if (S.drawBodySkin(fakeCtx(), s.id, 100, 100, 20, 0.7, 1, 0.6) !== true) allBodyOk = false; }
    catch (e) { allBodyOk = false; }
});
check('semua 10 skin benda tergambar tanpa throw', allBodyOk);
check('drawAccessory mahkota/pelangi tidak throw', (function () {
    try { S.drawAccessory(fakeCtx(), 'crown', 100, 100, 15, 0, 1, 0); S.drawAccessory(fakeCtx(), 'rainbow', 100, 100, 15, 0, 1, 0); S.drawAccessory(fakeCtx(), 'classic', 100, 100, 15, 0, 1, 0); return true; }
    catch (e) { return false; }
})());
check('drawPreview tidak throw untuk semua skin', (function () {
    try { S.SKINS.forEach((s) => S.drawPreview(fakeCanvas(), s.id)); return true; }
    catch (e) { return false; }
})());

/* 7b. Efek khusus Truk Muat Sawit — HANYA pas ngedash (boosting) */
var S4 = loadSkins(makeStorage());
check('beli sawit tanpa koin gagal, koin tetap 0', S4.buy('sawit').ok === false && S4.coinsNow() === 0);
S4.awardCoins(2500);
var rs = S4.buy('sawit');
check('beli sawit 2500 berhasil, koin 0, langsung dipakai', rs.ok === true && rs.bought === true && S4.coinsNow() === 0 && S4.isOwned('sawit') && S4.currentSkinId() === 'sawit', rs);
check('drawSkinDash sawit + boosting -> menggambar (true)', (function () {
    try { return S4.drawSkinDash(fakeCtx(), 'sawit', 100, 100, 20, 0, 1, 0.5, true) === true; }
    catch (e) { return false; }
})());
check('efek HANYA saat dash: sawit tanpa boosting -> tidak menggambar (false)', (function () {
    try { return S4.drawSkinDash(fakeCtx(), 'sawit', 100, 100, 20, 0, 1, 0.5, false) === false; }
    catch (e) { return false; }
})());
check('skin lain tidak punya efek dash: klasik + boosting -> false', (function () {
    try { return S4.drawSkinDash(fakeCtx(), 'classic', 100, 100, 20, 0, 1, 0.5, true) === false; }
    catch (e) { return false; }
})());
check('drawSkinDash sawit + boosting tidak throw di semua ukuran', (function () {
    try { [5, 15, 40].forEach(function (r) { S4.drawSkinDash(fakeCtx(), 'sawit', 100, 100, r, 1.2, 0.8, 0.3, true); }); return true; }
    catch (e) { return false; }
})());
check('tidak ada bonus koin dari efek dash (bukan keunggulan tempur)', S4.coinsNow() === 0);
check('render.js memanggil drawSkinDash dengan player.boosting', (function () {
    var src = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'render', 'render.js'), 'utf8');
    return src.includes('FishSkins.drawSkinDash') && src.includes('player.boosting');
})());
check('multiplayer.js memanggil drawSkinDash dengan st.boosting (efek teman di mabar)', (function () {
    var src = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'js', 'multiplayer.js'), 'utf8');
    return src.includes('FishSkins.drawSkinDash') && src.includes('st.boosting');
})());
check('skins.css punya gaya .skin-effect untuk kartu toko', (function () {
    var css = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'css', 'skins.css'), 'utf8');
    return css.includes('.skin-effect');
})());

/* 8. Tersimpan (reload dengan storage yang sama) */
var S2 = loadSkins(storage);
check('reload: koin + owned + skin terpilih tetap (lpg, terakhir dibeli)', S2.coinsNow() === 0 && S2.isOwned('soap') && S2.isOwned('lpg') && S2.currentSkinId() === 'lpg',
    { coins: S2.coinsNow(), current: S2.currentSkinId() });

/* 9. Data rusak -> default aman */
var bad = makeStorage({ 'fishFrenzy.coins': 'abc', 'fishFrenzy.skinsOwned': 'bukan-json', 'fishFrenzy.skin': 'tidak-ada' });
var S3 = loadSkins(bad);
check('localStorage rusak -> koin 0, owned klasik+spons, skin klasik',
    S3.coinsNow() === 0 && S3.isOwned('classic') && S3.isOwned('sponge') && S3.currentSkinId() === 'classic',
    { coins: S3.coinsNow(), current: S3.currentSkinId() });

/* 10. Cek statis: id DOM toko ada di index.html + urutan script */
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'index.html'), 'utf8');
['coinChip', 'coinCount', 'skinBtn', 'skinShop', 'skinCoins', 'skinGrid', 'skinStatus', 'skinCloseBtn'].forEach(function (id) {
    check('id #' + id + ' ada di index.html', html.includes('id="' + id + '"'));
});
check('skins.js dimuat sebelum multiplayer.js',
    html.indexOf('js/skins.js') !== -1 && html.indexOf('js/skins.js') < html.indexOf('js/multiplayer.js'));
check('skins.css ter-link di index.html', html.includes('css/skins.css'));

console.log('\n' + PASS + ' lolos, ' + FAIL + ' gagal.');
process.exit(FAIL ? 1 : 0);
