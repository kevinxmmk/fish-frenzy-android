# Grafik Lebih Bagus — Fish Frenzy

Perbaikan visual saja. **Tidak ada yang berubah dari gameplay**: sistem
makan/tumbuh (makin banyak makan makin gede), ukuran, kecepatan, aturan
makan, mabar, skin, dan chat semuanya tetap seperti sebelumnya. Skin
(termasuk Spon Cuci Piring kotak) tetap tampil benar dengan efek baru.

Basis: `~/workspace/fish-frenzy-combined2/` (commit `2bad099`).
Workspace: `~/workspace/fish-frenzy-grafik/`.

## Yang diubah

### 1. Air lebih hidup — `render/scenery.js`
- Gradasi air lebih dalam: permukaan tetap cerah, dasar sekarang hampir
  midnight blue (`waterRGB`: dalam `(2,14,38)`, dulu `(3,10,24)`).
- Sinar matahari lebih kuat: alpha sinar `0.24 → 0.3` di preset Tinggi.
- Gelembung ambient: lapisan baru yang naik pelan dan looping, dihitung
  dari hash cell seperti motes — **tanpa state, tanpa spawn cost**.
  Hanya kalau tidak flat (preset Tinggi/Sedang).
- Plankton/motes sedikit lebih padat (cell 90 → 85, threshold 0.55 → 0.62).

### 2. Ikan lebih halus + bertekstur — `render/render.js`
- **Sisik**: baris busur berlapis (3 baris × 7 kolom) + garis lateral tipis
  di sisi badan, di-clip ke bentuk ikan. Hanya kalau ikan cukup besar di
  layar (`r * z >= 18`) dan tidak di preset flat — ikan kecil tetap polos
  supaya tidak jadi noise, HP kentang tidak terbebani.
- **Bayangan halus**: elips gelap lembut di bawah ikan (pemain + NPC +
  pari), di screen-space jadi tidak ikut berputar. Skip kalau flat atau
  ikan kecil di layar.
- **Kilau bergerak**: gloss di punggung sekarang bergeser dan berdenyut
  mengikuti fase renang (`glint`), jadi ikan berkilau saat berenang.
- **Ekor lebih lentur**: wag ekor ditambah harmonik ke-2
  (`sin(wagPhase*2 - 1.1) * 0.05`) — ekor menekuk seperti huruf S,
  bukan berayun seperti papan kaku.
- **Pari berbintik**: 6 bintik pucat tetap di sayap pari.

### 3. Efek makan — `sim/effects.js`, `sim/state.js`, `sim/player.js`, `game.js`, `render/render.js`
- **Cincin kilau**: tiap kali pemain makan (plankton, bintang laut, ikan,
  ubur-ubur, camar) muncul cincin terang yang mengembang dan hilang dalam
  0,45 detik (`eatRing()`, array baru `rings` di `state.js`, masuk ke
  `view` di `game.js`, digambar di `render.js`).
- **Sparkle**: `burst()` sekarang menambahkan 2–4 partikel putih lambat
  yang digambar sebagai bintang 4 titik di renderer (bukan bulatan biasa).

### 4. Latar lebih rame — `render/scenery.js` (+ flag di `render/render.js`)
- **Karang**: koloni karang bercabang (3–5 cabang + ranting + titik polip
  terang) di dasar laut, warna pink/oranye/ungu acak tapi deterministik
  per cell (hash). Hanya di preset Tinggi/Sedang (flag baru `coral` di
  `GRAPHICS`; Rendah/Minimal tidak ada karang).
- Rumput laut bergoyang, batu, bintang laut, dan kerang yang sudah ada
  tidak diubah.

### 5. Tekstur skin benda — `js/skins.js` (tambahan dari user)
Skin tetap benda yang sama, cuma tidak polos lagi. Semua tekstur pakai
fill/stroke/arc/text biasa (tanpa gradient) supaya tetap murah dan aman
di test node:
- **Spon Cuci Piring**: pori-pori padat (16, ukuran bervariasi, ada
  highlight kecil di tiap pori), serat vertikal di badan kuning, scrub
  hijau tua beranyaman silang, tepi kotak digaris tegas.
- **Sabun Batangan**: pusaran busur + cap `SABUN` di tengah.
- **Sandal Jepit**: alur sol melintang + jahitan titik di tepi.
- **Stop Kontak**: bayangan dalam lubang + kilau plastik + tulisan `220V`.
- **Mie Instan**: daun bawang hijau + bayangan bawah mangkuk.
- **Gas LPG**: garis metal disikat + tulisan `3 KG`.
- **Galon Air**: kolom kilau kiri + gerigi tutup + 2 gelembung tambahan.
- **Kasur**: 4 kancing cekung + jahitan titik di tepi.
- **Rice Cooker**: garis sikat horizontal + lampu hijau WARM + kilau tutup.
- **Mahkota Raja Laut**: kilau bintang kecil di atas permata merah.

## Tetap ringan
- Semua efek canvas 2D, tanpa library baru, tanpa gambar eksternal.
- Yang mahal (sisik, bayangan, karang, gelembung, sinar) dimatikan di
  preset Rendah/Minimal (`flat: true` / `coral: false`) — preset Grafik
  Otomatis/Tinggi/Sedang/Rendah/Minimal yang sudah ada tetap jalan, dan
  Auto Graphics tetap bisa turun level kalau FPS jatuh.
- Sisik + bayangan di-skip untuk ikan kecil di layar; karang + gelembung
  dihitung dari hash cell (tanpa alokasi per frame).

## File yang diubah
- `app/src/main/assets/render/render.js` — sisik, bayangan, kilau, ekor, pari, cincin, sparkle, flag `coral`
- `app/src/main/assets/render/scenery.js` — (baru di delta ini) air, sinar, gelembung ambient, motes, karang
- `app/src/main/assets/sim/effects.js` — (baru di delta ini) sparkle di `burst()`, `eatRing()`, update `rings`
- `app/src/main/assets/sim/state.js` — (baru di delta ini) array `rings`
- `app/src/main/assets/sim/player.js` — `eatRing()` di 5 tempat makan pemain
- `app/src/main/assets/game.js` — `rings` masuk ke `view`
- `app/src/main/assets/js/skins.js` — tekstur 9 skin benda + kilau mahkota
- `tests/graphics-test.js` — baru, 53 cek
- `GRAFIK.md` — dokumen ini

Tidak diubah: `multiplayer.js`, `index.html`, `mp.css`, `skins.css`,
`constants.js`, `data/species.js`, `sim/npc.js`, `sim/spawn.js`,
`core/*`, `ui/*`, `MainActivity.java`, Gradle, workflow Actions.

## Test — semua hijau (total 238)
- `node tests/graphics-test.js` — **53/53** (statis + fungsional effects.js + tekstur skins.js + node --check)
- `node tests/mp-harness.js` — **25/25**
- `node tests/smoke.js` — **45/45**
- `node tests/skins-test.js` — **40/40**
- `node tests/signaling.js` — **21/21**
- `node tests/chat-harness.js` — **18/18**
- `node tests/dom-lobby.js` — **15/15** (jsdom)
- `node tests/dom-chat.js` — **21/21** (jsdom)

## Cara test di APK (setelah push + build)
1. Buka game, main satu run: air terlihat lebih biru gelap di bawah,
   gelembung kecil naik, sinar matahari dari atas (preset Tinggi).
2. Perhatikan ikan: sisik + garis samping kelihatan saat ikan cukup besar
   di layar, bayangan halus di bawah ikan, kilau bergerak saat berenang,
   ekor menekuk lentur.
3. Makan plankton/ikan: ada cincin putih mengembang + sparkle bintang.
4. Berenang ke dasar: karang pink/oranye/ungu di antara rumput laut dan batu.
5. Pakai skin Spon Cuci Piring: spons kotak kuning berpori padat + scrub
   hijau beranyaman; cek juga Sabun (cap SABUN), Kasur (kancing), Stop
   Kontak (220V).
6. Ubah Grafik ke Rendah/Minimal di menu: sisik, bayangan, karang, dan
   gelembung hilang (tetap lancar), gameplay tidak berubah.
7. Mabar 2 HP: ikan teman tetap tampil dengan skin + teksturnya.

## Catatan merge
- `game.js` juga disentuh subagent lain (minimap/layout/backsound) —
  perubahan di sini hanya 1 baris: `rings` ditambahkan ke objek `view`.
- `render.js`/`skins.js` tidak disentuh subagent lain.
- Belum di-push ke GitHub (branch `fish-frenzy-p2p`), menunggu parent.
