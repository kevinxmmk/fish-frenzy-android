/* =====================================================================
   Fish Frenzy — Toko Skin Absurd + Koin
   ---------------------------------------------------------------------
   Tema: barang-barang rumah paling random dan absurd yang lucu.
   Makin nggak masuk akal, makin bagus. Nama + deskripsi dibikin
   sekonyol mungkin (tetap sopan, tanpa vulgar).

   ATURAN PALING PENTING: skin CUMA ganti tampilan. Sistem yang sudah
   ada — makin banyak makan, makin gede (Fry → Raja Laut) — TIDAK
   diubah sama sekali. Ukuran, kecepatan, dan kekuatan makan tetap
   ikut sistem makan yang sudah ada; skin tidak menambah apa-apa.
   SATU pengecualian kecil: Truk Muat Sawit punya efek visual khusus
   yang HANYA muncul pas NGEDASH (knalpot ngebul + buah sawit
   beterbangan + garis kecepatan + klakson "TET-TET!") — efek visual
   saja, bukan keunggulan tempur: tidak mengubah ukuran, kecepatan,
   atau kekuatan makan siapa pun.

   Cara kerja (tanpa mengubah file game lain):
   - Koin: didapat dari event game yang sudah ada (GameEvents 'eat',
     'gull', 'stageUp', 'gameOver') + Ikan Emas dari mabar. Disimpan
     di localStorage. Demo TIDAK memberi koin (anti-farming).
   - Skin: daftar di SKINS. kind 'body' = bendanya digambar utuh
     menggantikan badan ikan (spons, sabun, gas LPG, ...); kind 'tint'
     = ikan tetap ikan, cuma warna + aksesori yang berubah.
   - render.js memanggil FishSkins.drawBodySkin / skinColor /
     drawAccessory saat menggambar pemain. multiplayer.js mengirim
     skinId di state 10 Hz + di hello/join, dan menggambar ikan remote
     dengan skin yang sama.
   - Semua guard typeof: kalau file ini dimuat tanpa game (node test),
     logika murni (dompet + toko) tetap jalan.
   ===================================================================== */

(function (root) {
'use strict';

var HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';
var COIN_KEY = 'fishFrenzy.coins';
var OWNED_KEY = 'fishFrenzy.skinsOwned';
var SKIN_KEY = 'fishFrenzy.skin';

/* ---------------- Daftar skin ----------------
   Harga dalam koin. 'classic' + 'sponge' gratis dari awal supaya
   pemain langsung bisa coba skin absurd tanpa nabung dulu. */
var SKINS = [
    { id: 'classic', name: 'Ikan Klasik', price: 0, kind: 'tint', color: null,
      desc: 'Ikan biasa. Tidak absurd. Agak membosankan, tapi jujur.' },
    { id: 'sponge', name: 'Spon Cuci Piring', price: 0, kind: 'body',
      desc: 'Ikan yang menyerah jadi ikan. Sekarang dia spons. Bisa berenang, bisa nyuci piring. Multitalenta.' },
    { id: 'soap', name: 'Sabun Batangan', price: 100, kind: 'body',
      desc: 'Licin banget sampai predator tidak bisa gigit. Bukan karena kuat, karena licin.' },
    { id: 'sandal', name: 'Sandal Jepit', price: 150, kind: 'body',
      desc: 'Sandal jepit yang hilang sebelahnya di pantai, sekarang berenang sendiri nyari pasangannya.' },
    { id: 'outlet', name: 'Stop Kontak', price: 250, kind: 'body',
      desc: 'Jangan colok apa-apa ke dia. Dia cuma mau berenang. Arusnya 220 volt rasa percaya diri.' },
    { id: 'noodle', name: 'Mie Instan', price: 350, kind: 'body',
      desc: 'Mie instan yang lupa dimasak. Sekarang dia yang makan. Rasa ayam bawang, level pedas: laut.' },
    { id: 'lpg', name: 'Gas LPG', price: 500, kind: 'body',
      desc: 'Tabung gas 3 kg yang kabur dari dapur. Isinya masih penuh. Jangan ditusuk.' },
    { id: 'gallon', name: 'Galon Air', price: 700, kind: 'body',
      desc: 'Galon yang bosan di dispenser. Sekarang berenang bebas, isinya masih 19 liter.' },
    { id: 'mattress', name: 'Kasur', price: 900, kind: 'body',
      desc: 'Kasur yang pengin liburan. Tidur sambil berenang, mimpi sambil makan plankton.' },
    { id: 'ricecooker', name: 'Rice Cooker', price: 1200, kind: 'body',
      desc: 'Rice cooker yang nasinya sudah matang sejak 2019. Sekarang dia masak... ikan lain.' },
    { id: 'crown', name: 'Mahkota Raja Laut', price: 1500, kind: 'tint', color: '#d4af37',
      desc: 'Bukan barang rumah, tapi raja tetap butuh mahkota. Bonus wibawa +0.' },
    { id: 'rainbow', name: 'Pelangi Ajaib', price: 2000, kind: 'tint', color: null,
      desc: 'Ikan yang warnanya ganti-ganti sendiri. Ilmuwan masih bingung, ikannya juga.' },
    { id: 'sawit', name: 'Truk Muat Sawit', price: 2500, kind: 'body', effect: 'sawit',
      effectDesc: '✨ Efek khusus: pas NGEDASH, knalpot ngebul + buah sawit beterbangan + garis kecepatan + klakson "TET-TET!".',
      desc: 'Truk yang nyasar ke laut sambil muat sawit. Tandan buahnya jatuh-jatuh, lumayan buat jajan. Klaksonnya bunyi "tet-tet" di bawah air.' }
];
var SKIN_BY_ID = {};
SKINS.forEach(function (s) { SKIN_BY_ID[s.id] = s; });

/* Koin per kejadian (dari sistem makan yang sudah ada). */
var COIN_EAT = { food: 1, fish: 5, starfish: 10, jelly: 5 };
var COIN_GULL_EATEN = 15;   /* makan burung camar */
var COIN_GOLD_PREY = 25;    /* Ikan Emas di mabar */
var COIN_STAGE_MUL = 50;    /* naik tahap: 50 x nomor tahap */
var COIN_GAMEOVER_MUL = 10; /* tamat: 10 x tahap saat itu */

/* ---------------- Penyimpanan (localStorage + fallback) ---------------- */
var memStore = {};
function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { memStore[k] = v; } }
function load(k) { try { var v = localStorage.getItem(k); return v === null ? (memStore[k] || null) : v; } catch (e) { return memStore[k] || null; } }

function loadCoins() {
    var n = parseInt(load(COIN_KEY), 10);
    return (isNaN(n) || n < 0) ? 0 : n;
}
function loadOwned() {
    var owned = ['classic', 'sponge']; /* dua skin gratis selalu dimiliki */
    try {
        var raw = load(OWNED_KEY);
        if (raw) {
            var arr = JSON.parse(raw);
            if (Array.isArray(arr)) arr.forEach(function (id) {
                if (SKIN_BY_ID[id] && owned.indexOf(id) === -1) owned.push(id);
            });
        }
    } catch (e) { /* abaikan, pakai default */ }
    return owned;
}
function loadSkinId() {
    var id = load(SKIN_KEY);
    return (id && SKIN_BY_ID[id]) ? id : 'classic';
}

var FishSkins = {
    SKINS: SKINS,
    coins: loadCoins(),
    owned: loadOwned(),
    current: loadSkinId()
};
/* Kalau skin tersimpan ternyata belum dimiliki (data lama), balik ke klasik. */
if (FishSkins.owned.indexOf(FishSkins.current) === -1) FishSkins.current = 'classic';

function saveAll() {
    store(COIN_KEY, String(FishSkins.coins));
    store(OWNED_KEY, JSON.stringify(FishSkins.owned));
    store(SKIN_KEY, FishSkins.current);
}

function skinById(id) { return SKIN_BY_ID[id] || null; }
function skinName(id) { var s = skinById(id); return s ? s.name : ''; }
function isOwned(id) { return FishSkins.owned.indexOf(id) !== -1; }
function currentSkinId() { return FishSkins.current; }
function currentSkin() { return skinById(FishSkins.current) || SKIN_BY_ID.classic; }

/* ---------------- Dompet + toko ---------------- */
function addCoins(n) {
    if (!n || n <= 0) return FishSkins.coins;
    FishSkins.coins += Math.floor(n);
    saveAll();
    refreshCoinDisplays();
    return FishSkins.coins;
}
/* ---------------- Mode tes: uang tak terbatas (SEMENTARA) ----------------
   Fitur tes saja, BUKAN bagian permanen game. Tombol "Uang Tak
   Terbatas (Tes)" di toko skin memanggil grantTestCoins(): saldo
   di-top-up sampai 99.999 koin supaya semua skin bisa dicoba tanpa
   nabung. JELAS terlihat sebagai mode tes (label + gaya tombol
   sendiri), dan gampang dihapus nanti — lihat UNLIMITED_KOIN.md.
   Koin tetap lokal per HP (localStorage), tidak disinkronkan di
   mabar; harga skin dan jalur beli normal tidak diubah. */
var TEST_COINS = 99999;
function grantTestCoins() {
    FishSkins.coins = Math.max(FishSkins.coins, TEST_COINS);
    saveAll();
    refreshCoinDisplays();
    return FishSkins.coins;
}
/* Gerbang anti-farming: demo tidak memberi koin. */
function isDemoRun() {
    try { return typeof demo !== 'undefined' && !!demo; } catch (e) { return false; }
}
function awardCoins(n) {
    if (isDemoRun()) return FishSkins.coins;
    return addCoins(n);
}
function buy(id) {
    var s = skinById(id);
    if (!s) return { ok: false, reason: 'no-skin' };
    if (isOwned(id)) { equip(id); return { ok: true, owned: true }; }
    if (FishSkins.coins < s.price) return { ok: false, reason: 'coins', need: s.price - FishSkins.coins };
    FishSkins.coins -= s.price;
    FishSkins.owned.push(id);
    equip(id);
    saveAll();
    refreshCoinDisplays();
    return { ok: true, bought: true };
}
function equip(id) {
    if (!skinById(id) || !isOwned(id)) return false;
    FishSkins.current = id;
    saveAll();
    refreshCoinDisplays();
    return true;
}

/* ---------------- Efek khusus: Ngedash Ala Truk Sawit ----------------
   (dihapus: bonus koin "Panen Sawit" tiap makan ikan — bukan efek
   dash, jadi diganti efek dash sesuai klarifikasi user.) */

/* ---------------- Gambar skin (canvas) ----------------
   Semua fungsi gambar menerima (ctx, sx, sy, r, heading, z, wag):
   r = radius dunia ikan, z = zoom layar — sama seperti drawFish di
   render.js, jadi skin ikut membesar persis mengikuti sistem tumbuh
   yang sudah ada. Bentuk benda digambar di frame lokal (sumbu x =
   arah berenang), diputar mengikuti heading + goyangan ekor. */
function rr(ctx, x, y, w, h, rad) {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
}
function bubble(ctx, x, y, r, a) {
    ctx.fillStyle = 'rgba(255,255,255,' + (a == null ? 0.9 : a) + ')';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, Math.PI * 2); ctx.fill();
}
function beginLocal(ctx, sx, sy, r, heading, z, wag) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(heading + Math.sin(wag || 0) * 0.05);
    ctx.scale(z, z);
}

var BODY_DRAW = {
    /* Spon Cuci Piring — persis referensi user: KOTAK, badan kuning,
       lapisan atas hijau tua (scrub pad), berpori, ada busa. Bukan
       bentuk ikan sama sekali. */
    sponge: function (ctx, r) {
        rr(ctx, -1.05 * r, -0.45 * r, 2.1 * r, 0.9 * r, 0.18 * r);
        ctx.fillStyle = '#ffd93b'; ctx.fill();
        /* serat spons: garis-garis vertikal tipis yang tidak rata */
        ctx.strokeStyle = 'rgba(180,130,0,0.28)';
        ctx.lineWidth = Math.max(1, 0.03 * r);
        ctx.lineCap = 'round';
        for (var i = 0; i < 9; i++) {
            var fx = (-0.95 + i * 0.24) * r;
            ctx.beginPath();
            ctx.moveTo(fx, -0.38 * r);
            ctx.lineTo(fx + (i % 2 ? 0.06 : -0.05) * r, 0.38 * r);
            ctx.stroke();
        }
        ctx.lineCap = 'butt';
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.fillRect(-1.05 * r, 0.2 * r, 2.1 * r, 0.25 * r);
        /* scrub pad hijau tua di atas, berserat kasar (anyaman silang) */
        rr(ctx, -1.08 * r, -0.64 * r, 2.16 * r, 0.34 * r, 0.12 * r);
        ctx.fillStyle = '#0a5c34'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = Math.max(1, 0.025 * r);
        for (var j = 0; j < 8; j++) {
            var sx = (-1.0 + j * 0.28) * r;
            ctx.beginPath(); ctx.moveTo(sx, -0.62 * r); ctx.lineTo(sx + 0.14 * r, -0.32 * r); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(sx + 0.14 * r, -0.62 * r); ctx.lineTo(sx, -0.32 * r); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (var i = 0; i < 14; i++) {
            var px = -1.0 * r + (i % 7) * 0.3 * r, py = -0.58 * r + Math.floor(i / 7) * 0.14 * r;
            ctx.beginPath(); ctx.arc(px, py, 0.035 * r, 0, Math.PI * 2); ctx.fill();
        }
        /* pori-pori spons: padat, ukuran bervariasi, ada yang dalam (gelap) ada yang dangkal */
        var pores = [[-0.7, 0.05, 0.06], [-0.3, -0.15, 0.045], [0.1, 0.15, 0.07], [0.5, -0.05, 0.05], [0.8, 0.1, 0.06], [-0.5, 0.25, 0.05], [0.3, 0.3, 0.045], [-0.05, -0.3, 0.055], [-0.85, -0.2, 0.05], [0.65, 0.28, 0.04], [-0.15, 0.28, 0.06], [0.9, -0.25, 0.045], [0.0, 0.0, 0.04], [-0.45, -0.32, 0.04], [0.45, -0.3, 0.05], [0.75, -0.35, 0.035]];
        pores.forEach(function (p) {
            ctx.fillStyle = 'rgba(150,100,0,0.35)';
            ctx.beginPath(); ctx.arc(p[0] * r, p[1] * r, p[2] * r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,240,150,0.5)';
            ctx.beginPath(); ctx.arc((p[0] - 0.02) * r, (p[1] - 0.02) * r, p[2] * r * 0.4, 0, Math.PI * 2); ctx.fill();
        });
        /* tepi spons: garis gelap tipis supaya kotaknya tegas */
        ctx.strokeStyle = 'rgba(150,100,0,0.3)';
        ctx.lineWidth = Math.max(1, 0.03 * r);
        rr(ctx, -1.05 * r, -0.45 * r, 2.1 * r, 0.9 * r, 0.18 * r);
        ctx.stroke();
        /* busa sabun */
        bubble(ctx, 0.85 * r, -0.7 * r, 0.16 * r, 0.9);
        bubble(ctx, 1.05 * r, -0.5 * r, 0.11 * r, 0.8);
        bubble(ctx, -0.95 * r, -0.68 * r, 0.12 * r, 0.85);
        /* kilau atas badan kuning */
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(-0.9 * r, -0.32 * r, 1.8 * r, 0.1 * r);
    },
    soap: function (ctx, r) {
        rr(ctx, -1.0 * r, -0.42 * r, 2.0 * r, 0.84 * r, 0.4 * r);
        ctx.fillStyle = '#f8bbd0'; ctx.fill();
        /* pusaran sabun: busur-busur tipis melengkung */
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = Math.max(1, 0.04 * r);
        ctx.lineCap = 'round';
        [[-0.5, -0.05, 0.3], [0.2, 0.1, 0.38], [-0.1, 0.22, 0.25]].forEach(function (s) {
            ctx.beginPath();
            ctx.arc(s[0] * r, s[1] * r, s[2] * r, Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
        });
        ctx.strokeStyle = 'rgba(194,24,91,0.18)';
        [[-0.4, 0.15, 0.28], [0.35, -0.15, 0.3]].forEach(function (s) {
            ctx.beginPath();
            ctx.arc(s[0] * r, s[1] * r, s[2] * r, Math.PI * 0.1, Math.PI * 0.8);
            ctx.stroke();
        });
        ctx.lineCap = 'butt';
        /* cap SABUN di tengah */
        ctx.fillStyle = 'rgba(194,24,91,0.55)';
        ctx.font = 'bold ' + (0.2 * r) + 'px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('SABUN', 0, 0.02 * r);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(-0.85 * r, -0.3 * r, 1.7 * r, 0.16 * r);
        ctx.fillStyle = 'rgba(194,24,91,0.25)';
        ctx.fillRect(-0.85 * r, 0.22 * r, 1.7 * r, 0.08 * r);
        bubble(ctx, 0.8 * r, -0.5 * r, 0.15 * r, 0.9);
        bubble(ctx, -0.85 * r, -0.45 * r, 0.11 * r, 0.8);
        bubble(ctx, 0.4 * r, -0.55 * r, 0.09 * r, 0.7);
    },
    sandal: function (ctx, r) {
        rr(ctx, -1.1 * r, -0.45 * r, 2.2 * r, 0.9 * r, 0.45 * r);
        ctx.fillStyle = '#00897b'; ctx.fill();
        rr(ctx, -0.95 * r, -0.32 * r, 1.9 * r, 0.64 * r, 0.32 * r);
        ctx.fillStyle = '#26a69a'; ctx.fill();
        /* alur sol: garis-garis melintang di telapak */
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = Math.max(1, 0.04 * r);
        for (var g = 0; g < 5; g++) {
            var gx = (-0.75 + g * 0.38) * r;
            ctx.beginPath();
            ctx.moveTo(gx, -0.3 * r);
            ctx.lineTo(gx, 0.3 * r);
            ctx.stroke();
        }
        /* jahitan tepi: titik-titik kecil mengikuti pinggir sol */
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        for (var s = 0; s < 10; s++) {
            ctx.beginPath();
            ctx.arc((-0.9 + s * 0.2) * r, -0.38 * r, 0.025 * r, 0, Math.PI * 2);
            ctx.fill();
        }
        /* tali jepit */
        ctx.strokeStyle = '#004d40';
        ctx.lineWidth = Math.max(1.5, 0.09 * r);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0.55 * r, -0.3 * r); ctx.lineTo(-0.1 * r, 0.05 * r);
        ctx.moveTo(0.55 * r, 0.3 * r); ctx.lineTo(-0.1 * r, 0.05 * r);
        ctx.stroke();
        ctx.fillStyle = '#004d40';
        ctx.beginPath(); ctx.arc(-0.1 * r, 0.05 * r, 0.09 * r, 0, Math.PI * 2); ctx.fill();
        ctx.lineCap = 'butt';
    },
    outlet: function (ctx, r) {
        rr(ctx, -0.8 * r, -0.8 * r, 1.6 * r, 1.6 * r, 0.16 * r);
        ctx.fillStyle = '#f5f5f5'; ctx.fill();
        ctx.strokeStyle = '#bdbdbd';
        ctx.lineWidth = Math.max(1, 0.05 * r);
        ctx.stroke();
        /* dua lubang colokan + bayangan dalam lubang */
        ctx.fillStyle = '#212121';
        ctx.beginPath(); ctx.arc(-0.35 * r, 0, 0.17 * r, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(0.35 * r, 0, 0.17 * r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = Math.max(1, 0.03 * r);
        ctx.beginPath(); ctx.arc(-0.35 * r, 0, 0.21 * r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0.35 * r, 0, 0.21 * r, 0, Math.PI * 2); ctx.stroke();
        /* kilau plastik di pojok kiri atas */
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.moveTo(-0.7 * r, -0.7 * r);
        ctx.lineTo(-0.35 * r, -0.7 * r);
        ctx.lineTo(-0.7 * r, -0.35 * r);
        ctx.closePath();
        ctx.fill();
        /* tulisan 220V di bawah */
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.font = 'bold ' + (0.18 * r) + 'px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('220V', 0, 0.55 * r);
        /* saklar merah + sekrup sudut */
        ctx.fillStyle = '#e53935';
        ctx.beginPath(); ctx.arc(0.55 * r, -0.55 * r, 0.09 * r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9e9e9e';
        [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]].forEach(function (p) {
            ctx.beginPath(); ctx.arc(p[0] * r, p[1] * r, 0.05 * r, 0, Math.PI * 2); ctx.fill();
        });
    },
    noodle: function (ctx, r) {
        /* mangkuk mie: trapesium merah + pita putih */
        ctx.beginPath();
        ctx.moveTo(-0.85 * r, -0.5 * r); ctx.lineTo(0.85 * r, -0.5 * r);
        ctx.lineTo(0.6 * r, 0.55 * r); ctx.lineTo(-0.6 * r, 0.55 * r);
        ctx.closePath();
        ctx.fillStyle = '#d32f2f'; ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-0.8 * r, -0.05 * r, 1.6 * r, 0.28 * r);
        ctx.fillStyle = '#d32f2f';
        ctx.font = 'bold ' + (0.22 * r) + 'px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('MIE', 0, 0.09 * r);
        /* mie bergelombang di atas + sumpit */
        ctx.strokeStyle = '#ffca28';
        ctx.lineWidth = Math.max(1.5, 0.08 * r);
        ctx.lineCap = 'round';
        for (var k = 0; k < 3; k++) {
            ctx.beginPath();
            var y0 = (-0.62 - k * 0.09) * r;
            ctx.moveTo(-0.7 * r, y0);
            ctx.quadraticCurveTo(-0.35 * r, y0 - 0.12 * r, 0, y0);
            ctx.quadraticCurveTo(0.35 * r, y0 + 0.12 * r, 0.7 * r, y0);
            ctx.stroke();
        }
        /* daun bawang: potongan hijau kecil di atas mie */
        ctx.fillStyle = '#66bb6a';
        [[-0.4, -0.72], [0.1, -0.78], [0.45, -0.68], [-0.15, -0.6]].forEach(function (p) {
            ctx.fillRect(p[0] * r, p[1] * r, 0.12 * r, 0.07 * r);
        });
        /* bayangan bawah mangkuk */
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(-0.6 * r, 0.42 * r, 1.2 * r, 0.13 * r);
        ctx.strokeStyle = '#8d6e63';
        ctx.lineWidth = Math.max(1.5, 0.07 * r);
        ctx.beginPath(); ctx.moveTo(0.3 * r, -0.6 * r); ctx.lineTo(0.75 * r, -1.25 * r); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0.45 * r, -0.6 * r); ctx.lineTo(0.95 * r, -1.2 * r); ctx.stroke();
        ctx.lineCap = 'butt';
    },
    lpg: function (ctx, r) {
        /* tabung gas hijau, berbaring: kapsul + cincin + katup + tulisan LPG */
        rr(ctx, -1.05 * r, -0.5 * r, 2.1 * r, 1.0 * r, 0.5 * r);
        ctx.fillStyle = '#2e9e4f'; ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(-0.2 * r, -0.5 * r, 0.22 * r, 1.0 * r);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(-0.95 * r, -0.42 * r, 1.9 * r, 0.14 * r);
        /* katup di atas tengah */
        ctx.fillStyle = '#9e9e9e';
        ctx.fillRect(-0.12 * r, -0.72 * r, 0.24 * r, 0.22 * r);
        ctx.fillStyle = '#616161';
        ctx.beginPath(); ctx.arc(0, -0.74 * r, 0.16 * r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold ' + (0.42 * r) + 'px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('LPG', -0.45 * r, 0.02 * r);
        /* metal disikat: garis vertikal tipis + tulisan kapasitas */
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = Math.max(1, 0.03 * r);
        for (var b = 0; b < 4; b++) {
            var bx = (-0.7 + b * 0.35) * r;
            ctx.beginPath(); ctx.moveTo(bx, -0.45 * r); ctx.lineTo(bx, 0.45 * r); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = 'bold ' + (0.2 * r) + 'px sans-serif';
        ctx.fillText('3 KG', 0.35 * r, 0.3 * r);
    },
    gallon: function (ctx, r) {
        rr(ctx, -1.0 * r, -0.55 * r, 2.0 * r, 1.1 * r, 0.35 * r);
        ctx.fillStyle = 'rgba(100,180,255,0.8)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = Math.max(1, 0.05 * r);
        [-0.5, 0, 0.5].forEach(function (x) {
            ctx.beginPath(); ctx.moveTo(x * r, -0.5 * r); ctx.lineTo(x * r, 0.5 * r); ctx.stroke();
        });
        /* leher + tutup di depan (dengan gerigi tutup) */
        ctx.fillStyle = 'rgba(100,180,255,0.8)';
        ctx.fillRect(0.95 * r, -0.3 * r, 0.25 * r, 0.6 * r);
        ctx.fillStyle = '#1565c0';
        ctx.fillRect(1.12 * r, -0.38 * r, 0.22 * r, 0.76 * r);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = Math.max(1, 0.03 * r);
        for (var c = 0; c < 4; c++) {
            var cy = (-0.28 + c * 0.19) * r;
            ctx.beginPath(); ctx.moveTo(1.12 * r, cy); ctx.lineTo(1.34 * r, cy); ctx.stroke();
        }
        /* garis air */
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = Math.max(1, 0.04 * r);
        ctx.beginPath(); ctx.moveTo(-0.9 * r, 0.1 * r); ctx.lineTo(0.9 * r, 0.1 * r); ctx.stroke();
        /* kolom kilau di kiri + gelembung di dalam air */
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(-0.85 * r, -0.45 * r, 0.18 * r, 0.9 * r);
        bubble(ctx, -0.5 * r, -0.2 * r, 0.1 * r, 0.8);
        bubble(ctx, 0.2 * r, 0.3 * r, 0.08 * r, 0.7);
        bubble(ctx, 0.55 * r, -0.3 * r, 0.07 * r, 0.7);
        bubble(ctx, -0.2 * r, 0.35 * r, 0.06 * r, 0.6);
    },
    mattress: function (ctx, r) {
        rr(ctx, -1.15 * r, -0.5 * r, 2.3 * r, 1.0 * r, 0.2 * r);
        ctx.fillStyle = '#e3f2fd'; ctx.fill();
        ctx.save();
        rr(ctx, -1.15 * r, -0.5 * r, 2.3 * r, 1.0 * r, 0.2 * r);
        ctx.clip();
        ctx.fillStyle = '#90caf9';
        ctx.fillRect(-1.15 * r, -0.5 * r, 2.3 * r, 0.2 * r);
        ctx.fillRect(-1.15 * r, -0.1 * r, 2.3 * r, 0.2 * r);
        ctx.fillRect(-1.15 * r, 0.3 * r, 2.3 * r, 0.2 * r);
        ctx.restore();
        ctx.strokeStyle = '#64b5f6';
        ctx.lineWidth = Math.max(1, 0.04 * r);
        rr(ctx, -1.15 * r, -0.5 * r, 2.3 * r, 1.0 * r, 0.2 * r);
        ctx.stroke();
        /* kancing kasur: 4 titik cekung di pertemuan garis */
        [[-0.55, -0.2], [0.05, 0.1], [-0.55, 0.4], [0.45, -0.2]].forEach(function (p) {
            ctx.fillStyle = 'rgba(100,150,200,0.55)';
            ctx.beginPath(); ctx.arc(p[0] * r, p[1] * r, 0.06 * r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.beginPath(); ctx.arc((p[0] - 0.02) * r, (p[1] - 0.02) * r, 0.02 * r, 0, Math.PI * 2); ctx.fill();
        });
        /* jahitan: titik-titik di sepanjang tepi kasur */
        ctx.fillStyle = 'rgba(100,150,200,0.6)';
        for (var t = 0; t < 12; t++) {
            ctx.beginPath();
            ctx.arc((-1.05 + t * 0.19) * r, 0.42 * r, 0.02 * r, 0, Math.PI * 2);
            ctx.fill();
        }
        /* bantal di depan */
        ctx.save();
        ctx.translate(0.62 * r, -0.18 * r);
        ctx.rotate(-0.15);
        rr(ctx, -0.28 * r, -0.32 * r, 0.56 * r, 0.64 * r, 0.14 * r);
        ctx.fillStyle = '#fff'; ctx.fill();
        ctx.strokeStyle = '#bbdefb';
        ctx.lineWidth = Math.max(1, 0.03 * r);
        ctx.stroke();
        ctx.restore();
    },
    ricecooker: function (ctx, r) {
        /* panci putih + tutup + uap + tombol merah */
        rr(ctx, -0.95 * r, -0.35 * r, 1.9 * r, 0.95 * r, 0.3 * r);
        ctx.fillStyle = '#eceff1'; ctx.fill();
        ctx.strokeStyle = '#b0bec5';
        ctx.lineWidth = Math.max(1, 0.04 * r);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, -0.35 * r, 0.85 * r, 0.32 * r, 0, Math.PI, 0);
        ctx.fillStyle = '#cfd8dc'; ctx.fill();
        ctx.fillStyle = '#78909c';
        ctx.beginPath(); ctx.arc(0, -0.66 * r, 0.12 * r, 0, Math.PI * 2); ctx.fill();
        /* uap */
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = Math.max(1, 0.05 * r);
        ctx.lineCap = 'round';
        [-0.3, 0.25].forEach(function (x, i) {
            ctx.beginPath();
            ctx.moveTo(x * r, -0.75 * r);
            ctx.quadraticCurveTo((x + 0.15) * r, -1.0 * r, x * r, -1.2 * r);
            ctx.stroke();
        });
        ctx.fillStyle = '#e53935';
        ctx.beginPath(); ctx.arc(0.55 * r, 0.15 * r, 0.11 * r, 0, Math.PI * 2); ctx.fill();
        /* lampu hijau WARM di samping tombol + garis sikat horizontal di badan */
        ctx.fillStyle = '#43a047';
        ctx.beginPath(); ctx.arc(0.55 * r, -0.12 * r, 0.06 * r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.07)';
        ctx.lineWidth = Math.max(1, 0.03 * r);
        for (var h = 0; h < 3; h++) {
            var hy = (-0.15 + h * 0.18) * r;
            ctx.beginPath(); ctx.moveTo(-0.9 * r, hy); ctx.lineTo(0.9 * r, hy); ctx.stroke();
        }
        /* kilau tutup */
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.ellipse(-0.35 * r, -0.45 * r, 0.3 * r, 0.08 * r, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(-0.95 * r, 0.45 * r, 1.9 * r, 0.15 * r);
        ctx.lineCap = 'butt';
    },
    /* Truk Muat Sawit — truk bak terbuka yang nyasar ke laut, baknya
       penuh tandan buah sawit oranye-merah. Bukan bentuk ikan sama
       sekali. Depan truk (kab + lampu) menghadap +x = arah berenang. */
    sawit: function (ctx, r) {
        /* bak truk: kotak baja biru-abu, dari belakang sampai kabin */
        rr(ctx, -1.15 * r, -0.55 * r, 1.65 * r, 0.85 * r, 0.1 * r);
        ctx.fillStyle = '#546e7a'; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = Math.max(1, 0.04 * r);
        ctx.stroke();
        /* panel samping bak: garis vertikal + tulisan SAWIT */
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = Math.max(1, 0.03 * r);
        [-0.75, -0.3, 0.15].forEach(function (x) {
            ctx.beginPath();
            ctx.moveTo(x * r, -0.5 * r);
            ctx.lineTo(x * r, 0.25 * r);
            ctx.stroke();
        });
        ctx.fillStyle = '#ffca28';
        ctx.font = 'bold ' + (0.2 * r) + 'px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('SAWIT', -0.32 * r, 0.02 * r);
        /* tandan buah sawit: 3 tandan menumpuk di atas bak — gumpalan
           buah oranye-merah berduri (lingkaran + duri segitiga) */
        var bunches = [[-0.85, -0.72, 0.34], [-0.3, -0.82, 0.38], [0.2, -0.7, 0.3]];
        bunches.forEach(function (b, bi) {
            var bx = b[0] * r, by = b[1] * r, br = b[2] * r;
            /* duri: segitiga-segitiga kecil di sekeliling tandan */
            ctx.fillStyle = bi % 2 ? '#bf360c' : '#e65100';
            for (var s = 0; s < 8; s++) {
                var a = s * (Math.PI * 2 / 8) + bi;
                var tx = bx + Math.cos(a) * br, ty = by + Math.sin(a) * br;
                var ox = bx + Math.cos(a) * br * 1.35, oy = by + Math.sin(a) * br * 1.35;
                ctx.beginPath();
                ctx.moveTo(tx - Math.sin(a) * br * 0.25, ty + Math.cos(a) * br * 0.25);
                ctx.lineTo(ox, oy);
                ctx.lineTo(tx + Math.sin(a) * br * 0.25, ty - Math.cos(a) * br * 0.25);
                ctx.closePath(); ctx.fill();
            }
            /* buah: gumpalan lingkaran oranye */
            ctx.fillStyle = '#f57f17';
            ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#e65100';
            [[-0.4, -0.3], [0.35, -0.35], [0, 0.35], [-0.35, 0.3], [0.4, 0.25]].forEach(function (p) {
                ctx.beginPath(); ctx.arc(bx + p[0] * br, by + p[1] * br, br * 0.32, 0, Math.PI * 2); ctx.fill();
            });
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.beginPath(); ctx.arc(bx - br * 0.3, by - br * 0.35, br * 0.25, 0, Math.PI * 2); ctx.fill();
        });
        /* kabin truk kuning di depan */
        rr(ctx, 0.5 * r, -0.5 * r, 0.62 * r, 0.85 * r, 0.12 * r);
        ctx.fillStyle = '#fdd835'; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = Math.max(1, 0.04 * r);
        ctx.stroke();
        /* kaca depan biru muda + lampu + gril */
        ctx.fillStyle = '#b3e5fc';
        ctx.fillRect(0.86 * r, -0.42 * r, 0.2 * r, 0.34 * r);
        ctx.fillStyle = '#fffde7';
        ctx.beginPath(); ctx.arc(1.1 * r, -0.05 * r, 0.09 * r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = Math.max(1, 0.03 * r);
        ctx.beginPath(); ctx.moveTo(1.08 * r, 0.12 * r); ctx.lineTo(1.08 * r, 0.28 * r); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0.98 * r, 0.12 * r); ctx.lineTo(0.98 * r, 0.28 * r); ctx.stroke();
        /* bemper depan */
        ctx.fillStyle = '#455a64';
        ctx.fillRect(1.05 * r, 0.18 * r, 0.12 * r, 0.22 * r);
        /* roda: 3 roda hitam + pelek abu (di bawah bak + kabin) */
        [-0.85, -0.15, 0.8].forEach(function (x) {
            ctx.fillStyle = '#212121';
            ctx.beginPath(); ctx.arc(x * r, 0.42 * r, 0.17 * r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#9e9e9e';
            ctx.beginPath(); ctx.arc(x * r, 0.42 * r, 0.08 * r, 0, Math.PI * 2); ctx.fill();
        });
        /* kilau di atas bak */
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(-1.05 * r, -0.48 * r, 1.45 * r, 0.1 * r);
    }
};

function drawBodySkin(ctx, id, sx, sy, r, heading, z, wag) {
    var fn = BODY_DRAW[id];
    if (!fn) return false;
    beginLocal(ctx, sx, sy, r, heading, z, wag);
    try { fn(ctx, r); } catch (e) { /* abaikan */ }
    ctx.restore();
    return true;
}

/* Efek khusus dash Truk Muat Sawit — HANYA saat ngedash (boosting).
   Digambar di frame lokal yang sama dengan badan (sumbu x = arah
   berenang), di belakang truk: asap knalpot abu-abu yang mengembang
   + buah sawit oranye yang beterbangan + garis kecepatan putih di
   samping + klakson "TET-TET!" di atas kabin yang berkedip. Semua
   posisi dihitung dari waktu (Date.now()), tanpa state dan tanpa
   alokasi — ringan, dan mati sendiri begitu dash berhenti.
   Dipanggil render.js (pemain sendiri, pakai player.boosting) dan
   multiplayer.js (ikan remote, pakai st.boosting dari state 10 Hz)
   supaya efeknya kelihatan juga di mabar. Skin lain tidak punya
   efek dash (return false tanpa menggambar). */
function drawSkinDash(ctx, id, sx, sy, r, heading, z, wag, boosting) {
    if (id !== 'sawit' || !boosting) return false;
    beginLocal(ctx, sx, sy, r, heading, z, wag);
    try {
        var t = Date.now() / 240; /* fase animasi */
        /* garis kecepatan: 3 garis putih di samping truk, panjangnya
           berdenyut mengikuti fase */
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = Math.max(1, 0.045 * r);
        ctx.lineCap = 'round';
        [-0.75, 0, 0.75].forEach(function (y, i) {
            var ph = (t * 0.9 + i * 0.37) % 1;
            var x0 = (-1.15 - ph * 0.9) * r, x1 = x0 - (0.55 + 0.25 * Math.sin(t + i)) * r;
            ctx.globalAlpha = 0.75 * (1 - ph);
            ctx.beginPath();
            ctx.moveTo(x0, y * r);
            ctx.lineTo(x1, y * r);
            ctx.stroke();
        });
        ctx.globalAlpha = 1;
        /* asap knalpot: 3 gumpalan abu-abu dari ujung knalpot
           (belakang bawah truk), membesar + memudar ke belakang */
        for (var s = 0; s < 3; s++) {
            var sp = (t * 0.45 + s / 3) % 1;
            var px = (-1.2 - sp * 1.1) * r;
            var py = (0.55 + Math.sin(t * 2 + s * 2.1) * 0.12) * r;
            var pr = (0.1 + sp * 0.22) * r;
            ctx.fillStyle = 'rgba(120,120,120,' + (0.55 * (1 - sp)) + ')';
            ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
        }
        /* buah sawit beterbangan: 4 buah oranye jatuh dari bak ke
           belakang, berputar kecil mengikuti fase */
        for (var f = 0; f < 4; f++) {
            var fp = (t * 0.6 + f / 4) % 1;
            var fx = (-1.15 - fp * 1.3) * r;
            var fy = (-0.6 + fp * 0.9 + Math.sin(t * 3 + f * 1.9) * 0.12) * r;
            ctx.fillStyle = 'rgba(245,127,23,' + (0.95 - fp * 0.5) + ')';
            ctx.beginPath(); ctx.arc(fx, fy, 0.1 * r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(191,54,12,0.9)';
            ctx.beginPath(); ctx.arc(fx + 0.04 * r, fy + 0.03 * r, 0.045 * r, 0, Math.PI * 2); ctx.fill();
        }
        /* klakson visual "TET-TET!" di atas kabin, berkedip */
        if ((t % 1) < 0.65) {
            ctx.fillStyle = '#ffca28';
            ctx.strokeStyle = 'rgba(0,0,0,0.5)';
            ctx.lineWidth = Math.max(1, 0.03 * r);
            ctx.font = 'bold ' + (0.26 * r) + 'px sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            var ty = (-1.05 + Math.sin(t * 4) * 0.06) * r;
            ctx.strokeText('TET-TET!', 0.75 * r, ty);
            ctx.fillText('TET-TET!', 0.75 * r, ty);
        }
        ctx.lineCap = 'butt';
    } catch (e) { /* abaikan */ }
    ctx.restore();
    return true;
}

function skinColor(id, baseColor) {
    if (id === 'crown') return '#d4af37';
    if (id === 'rainbow') {
        var hue = Math.floor((Date.now() / 25) % 360);
        return 'hsl(' + hue + ',90%,55%)';
    }
    return baseColor;
}

function drawAccessory(ctx, id, sx, sy, r, heading, z, wag) {
    if (id !== 'crown' && id !== 'rainbow') return;
    beginLocal(ctx, sx, sy, r, heading, z, wag);
    if (id === 'crown') {
        /* mahkota emas di atas kepala (depan-atas ikan) */
        ctx.translate(0.45 * r, -0.55 * r);
        ctx.fillStyle = '#ffd700';
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = Math.max(1, 0.04 * r);
        ctx.beginPath();
        ctx.moveTo(-0.4 * r, 0.1 * r);
        ctx.lineTo(-0.4 * r, -0.35 * r);
        ctx.lineTo(-0.2 * r, -0.1 * r);
        ctx.lineTo(0, -0.45 * r);
        ctx.lineTo(0.2 * r, -0.1 * r);
        ctx.lineTo(0.4 * r, -0.35 * r);
        ctx.lineTo(0.4 * r, 0.1 * r);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e53935';
        ctx.beginPath(); ctx.arc(0, -0.05 * r, 0.07 * r, 0, Math.PI * 2); ctx.fill();
        /* kilau permata: bintang kecil putih di atas permata */
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        var sp = 0.09 * r;
        ctx.beginPath();
        ctx.moveTo(0, -0.05 * r - sp);
        ctx.quadraticCurveTo(0, -0.05 * r, 0 + sp, -0.05 * r);
        ctx.quadraticCurveTo(0, -0.05 * r, 0, -0.05 * r + sp);
        ctx.quadraticCurveTo(0, -0.05 * r, 0 - sp, -0.05 * r);
        ctx.quadraticCurveTo(0, -0.05 * r, 0, -0.05 * r - sp);
        ctx.fill();
    } else {
        /* pelangi: bintang-bintang kecil berkelip di sekeliling ikan */
        var t = Date.now() / 300;
        for (var k = 0; k < 5; k++) {
            var a = t + k * (Math.PI * 2 / 5);
            var px = Math.cos(a) * 1.3 * r, py = Math.sin(a) * 0.9 * r;
            var hue = Math.floor((Date.now() / 25 + k * 72) % 360);
            ctx.fillStyle = 'hsla(' + hue + ',90%,65%,0.9)';
            var s = 0.12 * r * (0.7 + 0.3 * Math.sin(t * 2 + k));
            ctx.beginPath();
            ctx.moveTo(px, py - s); ctx.lineTo(px + s * 0.3, py - s * 0.3);
            ctx.lineTo(px + s, py); ctx.lineTo(px + s * 0.3, py + s * 0.3);
            ctx.lineTo(px, py + s); ctx.lineTo(px - s * 0.3, py + s * 0.3);
            ctx.lineTo(px - s, py); ctx.lineTo(px - s * 0.3, py - s * 0.3);
            ctx.closePath(); ctx.fill();
        }
    }
    ctx.restore();
}

/* Preview kecil untuk kartu toko: gambar bendanya di canvas 120x72. */
function drawPreview(canvas, id) {
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var cx = canvas.width / 2, cy = canvas.height / 2 + 4;
    if (BODY_DRAW[id]) {
        drawBodySkin(ctx, id, cx, cy, 24, 0, 1, 0.6);
    } else {
        /* ikan sederhana dengan warna skin + aksesori */
        ctx.save();
        ctx.translate(cx, cy);
        var col = skinColor(id, '#4fc3f7');
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.ellipse(0, 0, 30, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-26, 0); ctx.lineTo(-44, -12); ctx.lineTo(-44, 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(14, -5, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#10202b';
        ctx.beginPath(); ctx.arc(15, -5, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        drawAccessory(ctx, id, cx, cy, 24, 0, 1, 0.6);
    }
}

/* ---------------- Tampilan koin ---------------- */
function refreshCoinDisplays() {
    if (!HAS_DOM) return;
    var ids = ['coinCount', 'skinCoins'];
    ids.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.textContent = String(FishSkins.coins);
    });
    var hud = document.getElementById('coinHud');
    if (hud) hud.textContent = '🪙 ' + FishSkins.coins;
}
function ensureCoinHud() {
    if (!HAS_DOM) return;
    var bars = document.getElementById('bars');
    if (!bars || document.getElementById('coinHud')) return;
    var d = document.createElement('div');
    d.id = 'coinHud';
    d.textContent = '🪙 ' + FishSkins.coins;
    bars.appendChild(d);
}

/* ---------------- Toko (UI) ---------------- */
function shopShow(show) {
    if (!HAS_DOM) return;
    var el = document.getElementById('skinShop');
    if (!el) return;
    el.hidden = !show;
    el.style.display = show ? '' : 'none';
    if (show) renderShop();
}
function shopStatus(text) {
    if (!HAS_DOM) return;
    var el = document.getElementById('skinStatus');
    if (el) el.textContent = text;
}
function bindTap(el, fn) {
    if (!el) return;
    var lastFire = 0;
    function fire(e) {
        var now = Date.now();
        if (now - lastFire < 500) return;
        lastFire = now;
        fn(e);
    }
    el.addEventListener('touchend', function (e) {
        try { e.preventDefault(); } catch (err) { /* abaikan */ }
        fire(e);
    }, { passive: false });
    el.addEventListener('click', fire);
}
function renderShop() {
    if (!HAS_DOM) return;
    var grid = document.getElementById('skinGrid');
    if (!grid) return;
    grid.innerHTML = '';
    refreshCoinDisplays();
    SKINS.forEach(function (s) {
        var card = document.createElement('div');
        card.className = 'skin-card' + (isOwned(s.id) ? ' owned' : '') +
            (FishSkins.current === s.id ? ' equipped' : '');
        var cv = document.createElement('canvas');
        cv.width = 120; cv.height = 72;
        cv.className = 'skin-preview';
        card.appendChild(cv);
        var nm = document.createElement('div');
        nm.className = 'skin-name';
        nm.textContent = (FishSkins.current === s.id ? '✓ ' : '') + s.name;
        card.appendChild(nm);
        var ds = document.createElement('div');
        ds.className = 'skin-desc';
        ds.textContent = s.desc;
        card.appendChild(ds);
        if (s.effectDesc) {
            var ef = document.createElement('div');
            ef.className = 'skin-effect';
            ef.textContent = s.effectDesc;
            card.appendChild(ef);
        }
        var pr = document.createElement('div');
        pr.className = 'skin-price';
        pr.textContent = s.price === 0 ? 'Gratis' : '🪙 ' + s.price;
        card.appendChild(pr);
        var btn = document.createElement('button');
        btn.className = 'skin-buy-btn';
        btn.type = 'button';
        if (FishSkins.current === s.id) { btn.textContent = 'Dipakai ✓'; btn.disabled = true; }
        else if (isOwned(s.id)) btn.textContent = 'Pakai';
        else btn.textContent = s.price === 0 ? 'Ambil Gratis' : 'Beli 🪙 ' + s.price;
        bindTap(btn, function () {
            var res = buy(s.id);
            if (res.ok) {
                shopStatus(res.bought ? 'Berhasil beli ' + s.name + '! 🎉' : s.name + ' dipakai.');
                renderShop();
            } else if (res.reason === 'coins') {
                shopStatus('Koin tidak cukup — kurang 🪙 ' + res.need + '. Main dulu, makan yang banyak!');
            } else {
                shopStatus('Skin tidak ditemukan.');
            }
        });
        card.appendChild(btn);
        grid.appendChild(card);
        drawPreview(cv, s.id);
    });
}

/* ---------------- Koin dari main (event game) ---------------- */
function hookGameEvents() {
    if (typeof GameEvents === 'undefined' || !GameEvents.on) return;
    try {
        GameEvents.on('eat', function (d) {
            if (isDemoRun()) return;
            if (d && d.fish) {
                try { if (typeof player !== 'undefined' && d.fish !== player) return; } catch (e) { /* abaikan */ }
            }
            var n = COIN_EAT[d && d.what];
            if (n) awardCoins(n);
        });
        GameEvents.on('gull', function (d) {
            if (isDemoRun()) return;
            if (d && d.hit === 'eaten') awardCoins(COIN_GULL_EATEN);
        });
        GameEvents.on('stageUp', function (d) {
            if (isDemoRun()) return;
            var st = (d && typeof d.stage === 'number') ? d.stage : 1;
            awardCoins(COIN_STAGE_MUL * Math.max(1, st));
        });
        GameEvents.on('gameOver', function () {
            if (isDemoRun()) return;
            var st = 1;
            try {
                if (typeof player !== 'undefined' && typeof stageIndexForR === 'function') st = stageIndexForR(player.r);
            } catch (e) { /* abaikan */ }
            awardCoins(COIN_GAMEOVER_MUL * Math.max(1, st));
        });
    } catch (e) { /* abaikan */ }
}

/* ---------------- API publik ---------------- */
FishSkins.SKINS = SKINS;
FishSkins.skinById = skinById;
FishSkins.skinName = skinName;
FishSkins.isOwned = isOwned;
FishSkins.currentSkinId = currentSkinId;
FishSkins.currentSkin = currentSkin;
FishSkins.coinsNow = function () { return FishSkins.coins; };
FishSkins.addCoins = addCoins;
FishSkins.grantTestCoins = grantTestCoins; /* mode tes sementara — lihat UNLIMITED_KOIN.md */
FishSkins.TEST_COINS = TEST_COINS;
FishSkins.awardCoins = awardCoins;
FishSkins.buy = buy;
FishSkins.equip = equip;
FishSkins.skinColor = skinColor;
FishSkins.drawBodySkin = drawBodySkin;
FishSkins.drawSkinDash = drawSkinDash;
FishSkins.drawAccessory = drawAccessory;
FishSkins.drawPreview = drawPreview;
FishSkins.openShop = function () { shopShow(true); };
FishSkins.closeShop = function () { shopShow(false); };
FishSkins.renderShop = renderShop;
FishSkins.refreshCoinDisplays = refreshCoinDisplays;
FishSkins.COIN_EAT = COIN_EAT;
FishSkins.COIN_GOLD_PREY = COIN_GOLD_PREY;
root.FishSkins = FishSkins;

/* ---------------- Init (browser saja) ---------------- */
if (HAS_DOM) {
    try { bindTap(document.getElementById('skinBtn'), function () { shopShow(true); }); } catch (e) { /* abaikan */ }
    try { bindTap(document.getElementById('skinCloseBtn'), function () { shopShow(false); }); } catch (e) { /* abaikan */ }
    /* Tombol mode tes: uang tak terbatas (sementara) — lihat UNLIMITED_KOIN.md. */
    try { bindTap(document.getElementById('testCoinsBtn'), function () {
        grantTestCoins();
        shopStatus('🧪 MODE TES: koin jadi 99.999! Silakan coba semua skin.');
        renderShop();
    }); } catch (e) { /* abaikan */ }
    try { ensureCoinHud(); } catch (e) { /* abaikan */ }
    try { refreshCoinDisplays(); } catch (e) { /* abaikan */ }
    try { hookGameEvents(); } catch (e) { /* abaikan */ }
}

if (typeof module !== 'undefined' && module.exports) module.exports = FishSkins;

})(typeof window !== 'undefined' ? window : globalThis);
