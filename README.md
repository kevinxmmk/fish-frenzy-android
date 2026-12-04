# Kanibal Fish (Makan atau Dimakan) — Android Client (WebView + Controller Xbox Virtual)

> 🐟 **Dibuat dari hasil kegabutan Kevin Ganteng! 😎**
>
> Iseng-iseng berhadiah: dari ikan kecil yang cuma bisa makan plankton, sampai jadi Raja Laut yang ditakuti seisi samudra. Di laut ini cuma ada satu hukum: **makan atau dimakan**. Makan yang lebih kecil, hindari yang lebih besar, rebut Ikan Emas, dan buktikan kamu yang paling ganteng — eh, paling kuat — di laut.
>
> 🎮 Mabar online 1 room 8 orang, tiap player punya nama + title. Gabut? Main. Lapar? Makan ikan. 👑

Client Android untuk game **Kanibal Fish (Makan atau Dimakan)**, dibuat dari
game **Fish Frenzy** (https://github.com/gray0072/ivan,
folder `fish-frenzy/`, lisensi MIT © 2026 Sergey Ilyin — lihat `LICENSE`).
Game dibungkus WebView; seluruh file game ada di `app/src/main/assets/` dan
dimuat lewat WebViewAssetLoader. Dibangun dengan pola yang sama seperti port
Feeding Frenzy kami sebelumnya.

## Yang ditambahkan dari game aslinya
- **Controller Xbox virtual** di layar (`assets/xbox-controller.js` +
  `xbox-controller.css`): analog kiri + tombol A/B/X/Y ala stik Xbox.
  - Analog: gerakkan ikan (menulis state `joystick` milik game).
  - **A** (tahan): dash / boost. **B**: pause / lanjut. **X**: suara on/off.
    **Y**: sembunyikan controller.
  - Tombol **🎮** di sebelah tombol pause game menampilkan/menyembunyikan
    controller (pilihan diingat di localStorage). Controller otomatis
    bersembunyi saat menu / pause / game over tampil.
  - Sentuhan di controller tidak tembus ke canvas, jadi input sentuh bawaan
    game (joystick kiri + tahan kanan untuk dash) tetap jalan di area lain.
- **Tombol/menu responsif sentuhan** (pola `bindTap` dari port sebelumnya):
  tombol controller dan tombol menu game bereaksi di `touchend`, bukan
  menunggu `click`.
- **Variasi spesies ikan** (`assets/data/species.js`): ikan tidak lagi satu
  bentuk dengan warna per tier ukuran saja. Ada 10 spesies yang digambar
  via kode canvas (tanpa file gambar): **Sardine** (perak-biru, cepat),
  **Clownfish** (oranye bergaris putih), **Pufferfish** (buntal kuning
  berduri, lambat), **Angelfish** (ungu-oranye), **Parrotfish** (hijau
  tosca), **Tuna** (tongkol biru-baja, tercepat), **Stingray** (pari,
  sayap lebar + ekor cambuk), **Shark** (hiu abu-abu, insang + perut
  putih), **Orca** (paus pembunuh hitam-putih), plus ikan generik klasik.
  Tiap spesies punya kelas ukuran, kecepatan, dan bobot spawn sendiri;
  4 ikan showcase (hiu, orca, pari, tongkol) selalu ada sejak awal run.
  **Bintang laut** jadi bonus yang bisa dimakan (+pertumbuhan besar).
  Aturan rantai makanan tidak berubah: hanya yang lebih kecil yang bisa
  dimakan, yang lebih besar tetap berbahaya; ubur-ubur tetap hazard.
- **Offline penuh**: game ini memang tanpa dependensi eksternal (tanpa CDN,
  tanpa file gambar/suara — grafik digambar canvas, suara disintesis Web
  Audio). Yang dibuang dari folder game asli: `docs/` (4,5 MB),
  `screenshot.png`, `sw.js` (service worker tidak dipakai — semua file sudah
  lokal di assets), `tools/`, README/SPEC. Ukuran assets: ~444 KB.
- **Landscape**: activity dipaksa `sensorLandscape`, fullscreen imersif.
- Gameplay, level, suara, dan aturan tidak diubah.

## Mabar Online (Multiplayer P2P) — 1 room 8 orang, nama + title

Mabar tanpa server sendiri: signaling gratis PeerJS cloud, koneksi langsung
antar HP (WebRTC DataChannel, mesh penuh). 1 room maks **8 orang**, tiap
player punya **nama + title** (8 pilihan: Pemula, Pemburu Ikan, Si Cepat,
Kapten Laut, Raja Laut, Hiu Ganas, Pemburu Harta, Legenda Samudra).

Cara main: isi nama di menu → **👥 Mabar Online** → pilih title +
difficulty → **Buat Room** (host) atau ketik kode room → **Gabung**.
Host pencet **▶ Mulai Game**, semua main bareng: ikan teman kelihatan
dengan nama + title di atasnya (panah di tepi layar kalau dia di luar
pandangan), papan skor live diurutkan dari ukuran ikan, dan ada
**Ikan Emas ★** yang dijaga host — siapa yang duluan memakannya yang
dapat bonus tumbuh besar. Yang pertama mencapai **Sea King** menang.

Detail desain, cara test mabar 2 HP, dan batasan: lihat
[`MULTIPLAYER.md`](MULTIPLAYER.md).

## Toko Skin Absurd + Koin 🎨🪙

Skin cuma ganti tampilan — ukuran, kecepatan, dan kekuatan makan
tetap ikut sistem makan yang sudah ada (makin banyak makan, makin
gede, dari Burayak sampai Raja Laut). Temanya barang-barang rumah
paling random dan absurd: **Spon Cuci Piring** (kotak, kuning,
scrub hijau tua — gratis dari awal), Sabun Batangan, Sandal Jepit,
Stop Kontak, Mie Instan, Gas LPG, Galon Air, Kasur, Rice Cooker,
Mahkota Raja Laut, Pelangi Ajaib, sampai **Truk Muat Sawit**
(🪙 2500, skin termahal — pas ngedash, knalpotnya ngebul, buah
sawit beterbangan, ada garis kecepatan + klakson "TET-TET!").
Makin nggak masuk akal, makin bagus.

Koin didapat dari main: makan plankton +1, makan ikan +5, bintang
laut +10, ubur-ubur +5, camar +15, Ikan Emas (mabar) +25, naik tahap
+50 × tahap, tamat +10 × tahap. Koin tersimpan di HP (localStorage).
Buka toko lewat tombol **🎨 Skin Absurd** di menu, beli pakai koin,
lalu skin dipakai di game dan kelihatan juga oleh teman mabar.

Detail daftar skin, harga, dan cara test: lihat [`SKINS.md`](SKINS.md).

## Mystery Box 🎁💣

Kotak misteri (?) muncul acak saat main — sentuh dengan mulut untuk dapat 1
item acak: **Granat** 💣, **RPG** 🚀, **Bom Waktu** 🧨, **Jaring** 🕸️, **Cabai
Rawit** 🌶️, **Gelembung Sabun** 🫧. Tiap senjata punya **tombolnya sendiri**
di layar (ikon + nama + warna beda tiap senjata) + **garis bidik** sebelum
ditembak — arahkan ikannya lewat garis, baru pencet tombol / F. Ledakan bom /
granat / RPG bikin ikan yang kena **ke-stun 5 detik** (berhenti total +
bintang berputar di atas kepala); pemain tidak pernah kena ledakannya
sendiri. Di mabar, host yang jadi wasit box — siapa cepat dia dapat.

Detail isi box, stun, sinkronisasi mabar, dan cara test: lihat
[`MYSTERY_BOX.md`](MYSTERY_BOX.md).

## Cara build APK (tanpa PC, lewat GitHub)
1. Push seluruh isi folder ini ke repo `kevinxmmk/fish-frenzy-android`,
   branch `main`.
2. Tambahkan file workflow `.github/workflows/build.yml` lewat **web UI
   GitHub** (file sudah disiapkan di `fish-frenzy-build.yml` — token yang
   dipakai untuk push tidak punya scope `workflow`, jadi file ini tidak
   bisa di-push lewat API).
3. Buka tab **Actions** di repo → workflow **"Build Fish Frenzy Client
   APK"** jalan otomatis → tunggu sampai selesai (hijau).
4. Download APK dari **Artifacts → Fish-Frenzy-Client-APK**, install di HP.
5. Main landscape: pilih difficulty, gerakkan ikan dengan analog kiri
   (atau seret jari di setengah kiri layar seperti bawaan game), tahan **A**
   untuk dash, **B** untuk pause.

Build lokal (butuh JDK 17 + Android SDK):
`./gradlew assembleDebug` → APK di `app/build/outputs/apk/debug/`.

## Catatan
- Bunyi dan tampilan di HP nyata belum teruji; build APK belum
  terverifikasi sampai Actions hijau.
- Game asli: Fish Frenzy © 2026 Sergey Ilyin, MIT — https://github.com/gray0072/ivan

## Live chat mabar 💬

Di mode mabar ada live chat antar pemain (tombol 💬 di lobby / di
bawah papan skor). Pesan dikirim lewat koneksi P2P yang sama, maks
100 karakter, jeda 1 detik anti-spam. Detail: lihat [`CHAT.md`](CHAT.md).

## Voice chat (mic) mabar 🎙️

Ngobrol langsung pakai mic saat mabar — suara lewat WebRTC (PeerJS
mesh) yang sama, codec Opus, audio saja, tanpa server baru. Mic
default MATI, nyalakan lewat tombol 🎙️ di lobby atau tombol mic
bulat mengambang saat main; tombol itu bisa dipindah + diubah
ukurannya lewat "🎛 Atur Layout". Ada tombol 🔇 Bisukan Semua dan
indikator 🎙️ siapa yang sedang bicara. Keluar room = mic mati.
Butuh izin `RECORD_AUDIO` (+ `MODIFY_AUDIO_SETTINGS`) dan
`onPermissionRequest` di `MainActivity`. Detail: lihat
[`VOICE_CHAT.md`](VOICE_CHAT.md).

## Perbaikan signaling (2026-12-04)

"Buat Room" gagal di APK lama karena `AndroidManifest.xml` tidak punya
izin INTERNET — sudah ditambah, jadi Mabar Online kini bisa terhubung
ke server signaling PeerJS. Detail: lihat
[`SIGNALING_FIX.md`](SIGNALING_FIX.md).

## Minimap Mabar + Custom Layout + Backsound 🗺️🎛️🎵

- **Minimap mabar**: peta kecil 150×110 di pojok kanan atas saat
  main mabar — titik putih kamu di tengah, titik warna + nama
  teman, ★ Ikan Emas. Posisi relatif (dunia tak berbatas di x),
  bisa di on/off (tombol 🗺️ di papan skor / ✕ di minimap).
- **Custom Layout**: geser posisi + ubah ukuran (70–150%) analog
  kiri dan tombol A/B/X/Y lewat editor "🎛 Atur Layout" di menu /
  jeda; tersimpan di HP, strip atas layar dilindungi.
- **Backsound**: musik latar orisinal hasil generate Web Audio
  (pad + melodi pentatonik, loop 16 detik) — jalan saat main,
  berhenti di menu / layar akhir, jeda saat pause. Nyala/mati +
  volume di menu / jeda.
- Map level (Laut Dangkal / Terumbu Karang / Laut Dalam)
  **dibatalkan** — diganti minimap mabar di atas.
- Detail: lihat [`MAP_LAYOUT_SOUND.md`](MAP_LAYOUT_SOUND.md).
