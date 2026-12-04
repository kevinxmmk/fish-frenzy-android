# Toko Skin Absurd + Koin — Fish Frenzy

Tema toko ini: **barang-barang rumah paling random dan absurd yang
lucu**. Makin nggak masuk akal, makin bagus. Nama + deskripsi
dibikin sekonyol mungkin (tetap sopan, tanpa vulgar).

## Aturan paling penting

**Skin CUMA ganti tampilan.** Sistem yang sudah ada — makin banyak
makan, makin gede (Burayak → Ikan Kecil → Ikan Besar → Hiu →
Raja Laut) — **tidak diubah sama sekali**. Ukuran, kecepatan, dan
kekuatan makan tetap ikut sistem makan yang sudah ada. Skin tidak
menambah kecepatan, damage, atau ukuran. Spons cuci piring sebesar
Raja Laut tetap sebesar Raja Laut — cuma bentuknya spons.

SATU pengecualian kecil, khusus Truk Muat Sawit: efek visual
**khusus pas ngedash** (knalpot ngebul + buah sawit beterbangan +
garis kecepatan + klakson "TET-TET!"). Efek visual saja, hanya saat
dash, dan tidak mengubah ukuran/kecepatan/kekuatan makan siapa pun.

## Daftar skin (13)

| Skin | Harga | Jenis | Deskripsi |
| --- | --- | --- | --- |
| Ikan Klasik | Gratis | Ikan biasa | Ikan biasa. Tidak absurd. Agak membosankan, tapi jujur. |
| Spon Cuci Piring | **Gratis** | Benda (kotak) | Ikan yang menyerah jadi ikan. Sekarang dia spons. Bisa berenang, bisa nyuci piring. Multitalenta. |
| Sabun Batangan | 🪙 100 | Benda | Licin banget sampai predator tidak bisa gigit. Bukan karena kuat, karena licin. |
| Sandal Jepit | 🪙 150 | Benda | Sandal jepit yang hilang sebelahnya di pantai, sekarang berenang sendiri nyari pasangannya. |
| Stop Kontak | 🪙 250 | Benda | Jangan colok apa-apa ke dia. Dia cuma mau berenang. Arusnya 220 volt rasa percaya diri. |
| Mie Instan | 🪙 350 | Benda | Mie instan yang lupa dimasak. Sekarang dia yang makan. Rasa ayam bawang, level pedas: laut. |
| Gas LPG | 🪙 500 | Benda | Tabung gas 3 kg yang kabur dari dapur. Isinya masih penuh. Jangan ditusuk. |
| Galon Air | 🪙 700 | Benda | Galon yang bosan di dispenser. Sekarang berenang bebas, isinya masih 19 liter. |
| Kasur | 🪙 900 | Benda | Kasur yang pengin liburan. Tidur sambil berenang, mimpi sambil makan plankton. |
| Rice Cooker | 🪙 1200 | Benda | Rice cooker yang nasinya sudah matang sejak 2019. Sekarang dia masak... ikan lain. |
| Mahkota Raja Laut | 🪙 1500 | Ikan + mahkota | Bukan barang rumah, tapi raja tetap butuh mahkota. Bonus wibawa +0. |
| Pelangi Ajaib | 🪙 2000 | Ikan warna-warni | Ikan yang warnanya ganti-ganti sendiri. Ilmuwan masih bingung, ikannya juga. |
| Truk Muat Sawit | 🪙 2500 | Benda (truk) | Truk yang nyasar ke laut sambil muat sawit. Tandan buahnya jatuh-jatuh, lumayan buat jajan. Klaksonnya bunyi "tet-tet" di bawah air. **Skin termahal — punya efek khusus pas ngedash (lihat bawah).** |

### Spon Cuci Piring — desain persis referensi user

KOTAK, jangan dimodif jadi bentuk ikan. Badan **kuning**,
lapisan atas **hijau tua** (scrub pad), berpori, ada busa sabun.
Kotaknya yang jadi ciri khas — tetap bisa berenang/bergerak kayak
ikan player biasa (miring mengikuti arah berenang + goyang halus),
dan ikut membesar mengikuti sistem tumbuh yang sudah ada.

### Truk Muat Sawit — skin ke-13 + efek khusus pas ngedash

Truk bak terbuka yang nyasar ke laut: bak baja biru-abu bertuliskan
**SAWIT**, penuh 3 tandan buah sawit oranye-merah berduri, kabin
kuning di depan (kaca biru, lampu, gril), 3 roda hitam. Bukan bentuk
ikan sama sekali — sama seperti skin absurd lainnya.

**Efek khusus (hanya saat NGEDASH, bukan permanen):** selama pemain
menahan dash (tombol boost / stamina masih ada), di belakang truk
muncul: asap knalpot abu-abu yang mengembang, buah sawit oranye yang
beterbangan ke belakang, garis kecepatan putih di samping truk, dan
klakson visual **"TET-TET!"** berkedip di atas kabin. Begitu dash
berhenti, efeknya langsung hilang. Di mabar, efek dash teman juga
kelihatan — karena status dash (`boosting`) ikut terkirim di state
10 Hz. Efek ini murni visual: tidak menambah kecepatan, tidak
menambah koin, tidak mengubah kekuatan makan.

Harga **🪙 2500** — skin termahal, di atas Pelangi Ajaib (2000).
Butuh kira-kira 5–8 run sampai Hiu untuk menabungnya.

## Cara dapat koin

Koin didapat dari main (bukan dari beli pakai uang asli). Demo
tidak memberi koin.

| Kejadian | Koin |
| --- | --- |
| Makan plankton | +1 |
| Makan ikan | +5 |
| Makan bintang laut | +10 |
| Makan ubur-ubur (jadi Hiu ke atas) | +5 |
| Makan burung camar | +15 |
| Makan Ikan Emas ★ (mabar) | +25 |
| Naik tahap | +50 × nomor tahap (tahap 1 → +50, tahap 4 Raja Laut → +200) |
| Tamat (game over) | +10 × tahap saat itu |

Contoh: satu run sampai Hiu (tahap 4) dapat kira-kira 300–500
koin — cukup untuk Sabun / Sandal / Stop Kontak. Gas LPG sekitar
2–3 run, Pelangi Ajaib memang buat yang rajin nabung.

Koin + skin yang dimiliki + skin yang dipakai tersimpan di HP
(`localStorage`: `fishFrenzy.coins`, `fishFrenzy.skinsOwned`,
`fishFrenzy.skin`). Hapus data aplikasi = koin hilang.

## Cara pakai

1. Di menu utama, lihat jumlah koin di chip 🪙, pencet
   **🎨 Skin Absurd**.
2. Pilih skin di toko: kartu menampilkan gambar bendanya, nama,
   deskripsi, dan harga.
3. Pencet **Beli** (koin berkurang, skin langsung dipakai) atau
   **Pakai** (kalau sudah dimiliki). Skin yang dipakai ada tanda ✓.
4. Main seperti biasa — ikanmu tampil sebagai benda itu. Di mabar,
   temanmu juga melihat skinmu (nama + title tetap tampil di
   atasnya), dan kamu melihat skin mereka di slot lobby + papan skor.

## File yang diubah / ditambah

Basis: `~/workspace/fish-frenzy-combined/` (P2P + fix lobby +
Bahasa Indonesia + deskripsi). Semua di
`app/src/main/assets/`:

- **Baru `js/skins.js`** — semua logika skin + koin: daftar skin,
  dompet, toko, gambar skin di canvas, hook koin dari event game
  (`GameEvents` 'eat'/'gull'/'stageUp'/'gameOver' + Ikan Emas).
  Termasuk gambar Truk Muat Sawit + `drawSkinDash` (efek dash).
  Tidak mengubah file game lain.
- **Baru `css/skins.css`** — gaya toko skin + chip koin + nama skin
  di slot lobby + gaya `.skin-effect` (kotak kuning untuk deskripsi
  efek khusus di kartu toko).
- **`index.html`** — chip koin + tombol 🎨 Skin Absurd di menu,
  overlay `#skinShop`, link `css/skins.css`, script `js/skins.js`
  (dimuat sebelum `multiplayer.js`).
- **`render/render.js`** — gambar pemain: skin 'body' digambar utuh
  menggantikan badan ikan; skin 'tint' mengubah warna + aksesori.
  Ditambah 1 baris: `FishSkins.drawSkinDash(...)` dengan
  `player.boosting` (efek dash Truk Muat Sawit, pemain sendiri).
  NPC/ikan lain tidak disentuh.
- **`js/multiplayer.js`** — skin ikut terkirim di state 10 Hz +
  hello/join/roster, tampil di slot lobby + papan skor, ikan remote
  digambar dengan skinnya, makan Ikan Emas +25 koin. Ditambah 1
  baris: `FishSkins.drawSkinDash(...)` dengan `st.boosting` (efek
  dash teman di mabar).
- **`README.md`** — bagian Toko Skin Absurd + Koin.
- **`tests/skins-test.js`** — test logika dompet/toko (node).
- **`SKINS.md`** — file ini.

Tidak diubah: `game.js`, `sim/`, `core/`, `ui/` (kecuali tidak ada),
`xbox-controller.js`, `MainActivity.java`, Gradle, workflow Actions.
Sistem makan/tumbuh (Fry/Burayak → Sea King/Raja Laut) tidak
disentuh sama sekali.

## Cara test

### Test otomatis

```sh
node tests/skins-test.js   # logika dompet + toko + efek dash (harus 52/52 PASS)
node --check app/src/main/assets/js/skins.js
node --check app/src/main/assets/js/multiplayer.js
node --check app/src/main/assets/render/render.js
node tests/mp-harness.js  # regresi mabar (25/25 PASS)
node tests/smoke.js       # cek statis (63/63 PASS)
```

### Test di APK (setelah push + build)

1. Install APK, buka game: chip 🪙 0 di menu, tombol 🎨 Skin Absurd ada.
2. Buka toko: 13 kartu skin tampil, Spon Cuci Piring + Ikan Klasik
   sudah dimiliki (Gratis), sisanya terkunci dengan harga. Kartu
   **Truk Muat Sawit** paling bawah: 🪙 2500 + kotak kuning
   "✨ Efek khusus: pas NGEDASH...".
3. Pakai **Spon Cuci Piring** (gratis), mulai game: ikanmu jadi
   spons kotak kuning + scrub hijau tua, tetap membesar saat makan.
4. Main satu run: makan plankton/ikan, naik tahap — chip koin di
   HUD bertambah (+1 makan plankton, +5 makan ikan, +50 × tahap).
5. Beli **Sabun Batangan** (🪙 100): kalau koin kurang, muncul
   pesan "Koin tidak cukup"; kalau cukup, koin berkurang dan skin
   langsung dipakai. Tutup game, buka lagi: koin + skin tetap ada.
6. Mabar 2 HP: masing-masing pakai skin beda — cek ikan teman
   tampil dengan skinnya + nama/title, dan nama skin muncul di
   papan skor.
7. **Efek dash Truk Muat Sawit** (butuh 2500 koin): beli + pakai
   skinnya, mulai game, tahan tombol dash — di belakang truk muncul
   asap knalpot + buah sawit beterbangan + garis kecepatan +
   "TET-TET!" di atas kabin. Lepas tombol dash → semua efek hilang.
   Berenang biasa (tanpa dash) → tidak ada efek sama sekali.
   Mabar 2 HP: teman yang pakai truk + ngedash juga kelihatan
   efeknya di layarmu.

## Batasan yang diketahui

- Koin hanya tersimpan lokal di HP (localStorage) — tidak sinkron
  antar HP dan tidak ada anti-cheat (game lokal).
- Skin teman di mabar dikirim lewat state 10 Hz, jadi skin teman
  baru kelihatan benar setelah state pertama sampai (~0,1 detik).
- Preview toko digambar ulang tiap kali toko dibuka (canvas kecil,
  bukan gambar).
- Skin tidak mengubah hitbox: bentuk benda digambar mengikuti
  radius ikan yang sudah ada (kotak spons selebar ~2,1 × radius).
- Efek dash Truk Muat Sawit murni visual dan hanya saat dash:
  tidak menambah kecepatan, koin, atau kekuatan makan.
