# Fish Frenzy — Mabar Online (Multiplayer P2P)

Mabar 1 room maks **8 orang**, tiap player punya **nama + title**.
Tidak butuh server sendiri: signaling pakai PeerJS cloud gratis,
gamenya tetap jalan di WebView yang sama, dan mode single-player
tidak berubah sama sekali.

## Cara main mabar (2 HP / 2 browser)

1. Build + install APK seperti biasa (lihat README utama), atau buka
   `app/src/main/assets/index.html` di 2 browser di laptop/HP.
2. HP 1 (host): isi nama di menu → pencet **👥 Mabar Online** → pilih
   title + difficulty → **＋ Buat Room**. Kode room 6 huruf muncul —
   pencet **Salin Kode**.
3. HP 2..8: isi nama → **👥 Mabar Online** → pilih title + difficulty
   → ketik kode room → **➜ Gabung**. Nama + title semua orang muncul
   di 8 slot.
4. Host pencet **▶ Mulai Game**. Game mulai bareng (difficulty yang
   dipilih masing-masing di lobby).
5. Main seperti biasa: makan plankton + ikan yang lebih kecil, hindari
   yang lebih besar. Ikan temanmu kelihatan di layar dengan **nama +
   title di atasnya** (panah warna di tepi layar kalau dia di luar
   pandangan), dan papan skor live ada di tengah atas, diurutkan dari
   ukuran ikan. Rebutan **Ikan Emas ★** (warna emas, berpendar):
   siapa duluan memakannya yang dapat bonus tumbuh besar — host yang
   memutuskan. Yang pertama mencapai **Sea King** menang — papan
   peringkat akhir muncul di semua HP.

> Mabar butuh internet (hanya untuk signaling PeerJS + koneksi antar
> HP). Kalau offline, lobby menampilkan pesan jelas dan kamu tetap
> bisa main sendiri. Pause (⏸ / Esc / tombol B) hanya menjeda game
> kamu sendiri; teman tetap main. Keluar / reload = keluar room.

## Desain P2P

```
HP host ──► 0.peerjs.com (signaling gratis, hanya untuk kenalan)
   │  ▲
   │  │  WebRTC DataChannel (terenkripsi, langsung HP-ke-HP)
   ▼  │
HP 2..8 — mesh penuh: tiap player terhubung ke semua player lain
```

- **Signaling**: PeerJS cloud (`0.peerjs.com`). Library PeerJS 1.5.4
  di-vendor lokal di `js/peerjs.min.js` (92 KB), jadi game tidak
  tergantung CDN saat dibuka. Kalau signaling tidak menjawab dalam
  8 detik, lobby menampilkan pesan offline yang jelas.
- **Room**: kode 6 huruf (tanpa I/O/0/1 biar gampang dibaca).
  Host punya Peer ID `ff-fish-<KODE>-host` — joiner menemukan host
  dari kode itu, tanpa daftar room di server. Player lain punya ID
  `ff-fish-<KODE>-<acak>`.
- **Topologi**: mesh. Tiap pasang player hanya pakai 1 koneksi (aturan
  dedup: yang ID-nya lebih kecil yang menelepon).
- **Dunia bersama**: semua player mulai dari titik yang sama
  (x=0, tengah kolom air), jadi koordinat dunia absolut bisa langsung
  dibandingkan. NPC / plankton / ubur-ubur / bintang laut tetap
  di-simulasikan lokal tiap HP (dunia game ini tak berbatas dan
  populasinya mengikuti kamera masing-masing) — yang dishare adalah
  posisi ikan tiap player + Ikan Emas dari host. Mabar = berenang
  bareng di laut yang sama, balapan tumbuh paling besar.
- **Host = wasit Ikan Emas**: host men-simulasikan 3 Ikan Emas yang
  berenang di sekitar titik tengah semua player, menyiarkan
  posisinya 5x/detik. Klien yang mulutnya menyentuh Ikan Emas
  mengirim klaim ke host; host mengesahkan klaim pertama, menyiarkan
  `prey-gone` ke semua player, dan mengirim `eat-ok` ke pemenang
  (tumbuh +1200 area via `queueGrowth`). Klaim kedua untuk Ikan Emas
  yang sama ditolak (`eat-deny`) — Ikan Emasnya muncul lagi.
- **Sinkronisasi**:
  - Posisi ikan tiap player: 10x/detik (`{t:'state'}` — posisi dunia
    absolut, arah, radius, stage, hidup/mati, pause, dash, wag).
    Klien menginterpolasi gerakan di antara update.
  - Ikan Emas dari host: snapshot lengkap 5x/detik (`{t:'prey'}`).
  - Papan skor live dari state terbaru tiap player, diurutkan dari
    radius ikan (tampilkan `sizeText` + nama stage).
- **Nama + title**: nama diisi di menu utama (maks 12 huruf, disimpan
  di localStorage `fishFrenzy.mpName`). Title dipilih dari daftar di
  lobby (tersimpan di `fishFrenzy.mpTitle`): Pemula, Pemburu Ikan,
  Si Cepat, Kapten Laut, Raja Laut, Hiu Ganas, Pemburu Harta,
  Legenda Samudra. Nama + title tampil di atas ikan tiap player
  (ikan remote dibedakan juga dengan warna per slot), plus papan
  skor live.
- **Host keluar**: player dengan ID terkecil otomatis jadi host baru
  dan melanjutkan simulasi Ikan Emas (Ikan Emas lama di-reset sekali).
- **Menang/kalah**: mencapai stage Sea King (stage 4) = klaim menang
  ke host; host mengumumkan pemenang + papan peringkat ke semua
  player. Dimakan = ikanmu jadi 💀 di layar teman, teman tetap
  lanjut; Play Again di layar game over = respawn dari ukuran awal.
  Kalau semua player mati, host mengumumkan akhir dengan peringkat
  ukuran terbesar.

## File yang diubah / ditambah

| File | Keterangan |
|---|---|
| `app/src/main/assets/js/multiplayer.js` | **Baru.** Semua logika mabar: PeerJS, lobby, mesh, host-wasit Ikan Emas, sinkron state, ikan remote + label + panah tepi, papan skor, migrasi host. Punya game-adapter (satu-satunya tempat yang menyentuh global game) supaya bisa dites tanpa browser. |
| `app/src/main/assets/js/peerjs.min.js` | **Baru.** PeerJS 1.5.4 di-vendor lokal (92 KB). |
| `app/src/main/assets/css/mp.css` | **Baru.** Gaya lobby, slot, papan skor, layar akhir, canvas overlay. |
| `app/src/main/assets/index.html` | Nama + tombol 👥 Mabar Online di menu, lobby `#mpLobby`, papan skor `#mpBoard`, layar akhir `#mpEnd`, canvas overlay `#mpFx`, script PeerJS + multiplayer. |
| `README.md` | Bagian "Mabar Online" (ringkas, menunjuk ke file ini). |
| `tests/mp-harness.js` | Test fungsional (node, FakePeer + adapter game palsu — tidak menjalankan kode game). |
| `tests/smoke.js` | Cek statis halaman + JS (tanpa jsdom / tanpa mengeksekusi game). |

Yang **tidak** diubah: `game.js`, semua file `sim/` / `core/` /
`render/` / `ui/`, `xbox-controller.js`, `MainActivity.java`,
Gradle, workflow Actions. Multiplayer tidak mengubah satu baris pun
kode game: game dimulai dengan meng-klik tombol difficulty di menu
(`startGame()` ada di dalam IIFE game.js dan memang tidak bisa
dipanggil dari luar), dan transisi lokal (mati/menang/respawn)
dideteksi dengan polling `gameState`/`player` tiap tick. Mode
single-player melewati semua hook karena `FishMP.active` false.
Controller Xbox virtual + joystick sentuh bawaan tidak disentuh,
jadi tetap jalan di mode mabar.

## Test yang sudah dijalankan

- `node tests/mp-harness.js` — **24/24 PASS**: buat room, 2 player
  gabung (slot 1–2, nama + title benar), tolak gabung saat penuh
  (8 orang), mesh, host start, state 10 Hz + interpolasi posisi
  remote, snapshot Ikan Emas host → klien, makan + arbitrase host
  (klaim kedua ditolak, Ikan Emas muncul lagi), migrasi host saat
  host keluar, klaim menang Sea King, path offline (pesan jelas,
  tidak crash).
- `node tests/smoke.js` — **PASS** (cek statis: semua `id` yang
  dipakai `multiplayer.js` ada di `index.html`, urutan script benar
  — PeerJS sebelum multiplayer, multiplayer setelah
  xbox-controller — dan tidak ada referensi ke global game
  Feeding Frenzy).
- `node --check` semua file JS yang diubah — lolos.

## Yang belum diuji di HP beneran

- Koneksi WebRTC antar 2 HP Android asli (WebView) — logika protokol
  sudah dites dengan FakePeer, tapi STUN dan jaringan seluler bisa
  beda. Kalau dua HP satu WiFi tidak bisa saling terhubung, cek dulu
  internet + coba lagi (PeerJS cloud kadang lambat).
- Performa dengan 8 player penuh (baru dites 3 player di harness).
  Beban per HP: state 10 Hz × 7 teman + snapshot Ikan Emas 5 Hz dari
  host — kecil, tapi belum diukur di HP kentang.
- Posisi remote antar HP dengan ukuran layar yang beda jauh (posisi
  dunia absolut + `worldToScreen` lokal, jadi mestinya aman, tapi
  belum dites lintas ukuran).
- **Catatan**: halaman game tidak dijalankan di jsdom pada test ini
  (cek statis saja) — verifikasi akhir tetap harus lewat build APK
  + main di 2 HP.

## Batasan yang diketahui

1. **Mabar butuh internet** — hanya untuk signaling PeerJS dan
   WebRTC. Tanpa internet, mabar tidak bisa; single-player tetap bisa.
2. **Rematch = buat/gabung ulang**: setelah game selesai, tombol
   "Kembali ke Menu" me-reload halaman — room lama bubar, buat room
   baru dengan kode yang sama kalau mau main lagi.
3. **NPC/plankton tidak dishare**: tiap HP mensimulasikan NPC-nya
   sendiri di sekitar ikannya. Yang dishare: posisi ikan tiap player
   + Ikan Emas dari host. Jadi dua player bisa makan "ikan yang sama"
   di layarnya masing-masing — itu NPC lokal, bukan rebutan.
4. **Pause = jeda lokal**: pause hanya menjeda game kamu; teman
   tetap main dan kamu terlihat ⏸ di layar mereka.
5. **Skor bersifat kooperatif-jujur**: ukuran ikan tiap player
   dilaporkan sendiri lewat state; host hanya jadi wasit untuk Ikan
   Emas, bukan memvalidasi tiap pertumbuhan.
6. **PeerJS cloud itu layanan publik gratis** (0.peerjs.com): kode
   room 6 huruf bisa ditebak orang iseng kalau disebar. Jangan pakai
   nama asli kalau tidak mau terlihat orang lain di room.

## Perbaikan 2026-12-04 — tombol Mabar tidak membuka lobby (APK build #3)

**Gejala di HP:** tombol 👥 Mabar Online kelihatan di menu, tapi
dipencet lobby tidak kebuka sama sekali — tanpa error, tanpa reaksi.

**Penyebab pasti:** `mpShow()` di `multiplayer.js` hanya mengeset
`el.style.display`, tapi `#mpLobby` / `#mpBoard` / `#mpEnd` memakai
atribut `hidden` di `index.html` dan `mp.css` menegaskan
`#mpLobby[hidden]{display:none}`. Inline `display:''` yang kosong
tidak mengalahkan aturan `[hidden]`, jadi lobby tetap `display:none`
meski `openLobby()` sudah jalan sempurna (state `'lobby'`, status
terisi). Dibuktikan dengan jsdom + file asli: sebelum perbaikan,
sesudah klik `lobby.hidden === true` dan computed display `none`;
sesudah perbaikan, `hidden === false` dan display `block`. Bug yang
sama juga membuat papan skor dan layar akhir tidak pernah tampil.

**Kenapa test lama tidak menangkapnya:** harness tidak punya DOM sama
sekali dan smoke test hanya statis — keduanya hijau (25/25 + 35/35)
padahal bug ada. Test baru `tests/dom-lobby.js` (jsdom, file asli)
yang menangkapnya: 15/15.

**Yang diperbaiki (hanya `js/multiplayer.js` + test):**
- `mpShow()` sekarang men-toggle juga atribut `hidden`
  (`el.hidden = !show`), jadi lobby/papan/layar akhir benar-benar
  tampil. `#mpRoomInfo` (inline `display:none`, tanpa `hidden`)
  tetap jalan.
- Tombol Mabar + semua tombol lobby di-bind lewat helper `bindTap`
  (touchend + click, guard dedup 500 ms). Sebelumnya hanya `click` —
  tombol lobby (class `mp-btn`, di luar `#overlay`) tidak dicover
  `fastTap` milik `xbox-controller.js` (itu hanya `#overlay .btn`).
- `openLobby()` dibungkus try/catch dan tidak lagi silent fail: nama
  kosong sekarang menampilkan banner game + fokus ke kolom nama
  (sebelumnya pesan hanya ditulis ke `#mpStatus` di dalam lobby yang
  tersembunyi).
- Init: tombol di-bind dulu, tiap langkah dijaga try/catch, supaya
  satu langkah init yang throw tidak mematikan binding tombol.

**Test sesudah perbaikan:** harness 25/25, smoke 45/45 (termasuk 8
cek statis baru untuk perbaikan ini), dom-lobby 15/15. Verifikasi
akhir tetap: build APK dari branch ini + pencet Mabar Online di HP.

## Perbaikan 2026-12-04 — signaling: "Buat Room" tidak bisa (izin INTERNET)

**Gejala (APK build #4, commit dde7c1e):** lobby kebuka, tapi "Buat Room"
diam lalu muncul `❌ Tidak bisa ke server signaling (butuh internet /
sinyal lemah). Coba lagi saat online, atau main sendiri.` Slot 5–8
"— kosong —", tombol Mulai Game tertulis "Menunggu host memulai…".

**Penyebab pasti: `AndroidManifest.xml` tidak punya izin INTERNET.**
Aplikasi Android tanpa `<uses-permission
android:name="android.permission.INTERNET" />` tidak boleh membuka
socket jaringan apa pun — termasuk WebSocket `wss://0.peerjs.com:443`
yang dipakai PeerJS untuk signaling. Game single-player sepenuhnya
offline, jadi hilangnya izin ini tidak ketahuan sampai Mabar dicoba.
Bukti: manifest repo dibaca utuh (tidak ada `uses-permission` sama
sekali); PeerJS 1.5.4 ter-vendor memakai default `wss://0.peerjs.com:443`
(terverifikasi dari source); server PeerJS hidup (HTTP 200, ~1 detik,
dari jaringan lain); pesan error di screenshot persis sama dengan
handler timeout 8 detik di `multiplayer.js` — event `open` tidak pernah
fire. Perbaikan utama: tambah izin INTERNET di manifest (izin normal,
tanpa dialog persetujuan).

**Bug kedua (di `multiplayer.js`):** `peer.on('error')` tidak
membersihkan `_peerOpenTimer`, jadi pesan error spesifik yang tampil
duluan ditimpa pesan timeout generik 8 detik kemudian — makanya di HP
user yang kelihatan selalu pesan timeout. Perbaikan: timer dibersihkan
di handler error (cek peer usang dulu, baru bersihkan timer), peer
dihancurkan + `FishMP.peer = null` untuk kegagalan signaling fatal, dan
timeout handler juga men-null-kan peer.

**Perbaikan lain di `multiplayer.js`:** cek `navigator.onLine` dulu
(offline langsung pesan tepat tanpa menunggu); opsi PeerJS ditulis
eksplisit (`host 0.peerjs.com, port 443, path /, secure true, key
peerjs`); timeout 8 → 12 detik (handshake di 4G lemah); semua pesan
gagal menyebut retry lewat tombol Buat Room / Gabung tanpa reload.

**Test baru:** `tests/signaling.js` — 21/21 PASS di kode baru; dijalankan
ke kode lama hasilnya 4/21 (menangkap bug). `mp-harness.js` 25/25,
`smoke.js` 45/45, `dom-lobby.js` 15/15 (satu ekspektasi harness diubah:
setelah timeout `FishMP.peer === null`, bukan peer hancur yang masih
menunjuk).

## Live chat mabar (2026-12-04)

Pesan teks antar pemain lewat jalur data channel WebRTC yang SAMA
(tipe pesan `'chat'`, broadcast mesh, maks 100 karakter, jeda 1 detik
anti-spam, log 50 pesan terakhir). Tombol "💬 Buka Chat" di lobby dan
"💬 Chat" di bawah papan skor live; panel bisa dibuka/tutup saat lobby,
main, maupun layar akhir. Nama + title pengirim ikut di pesan; pesan
masuk saat panel tertutup memunculkan badge merah. Detail: `CHAT.md`.

## Voice chat / mic mabar (2026-12-04)

Suara antar pemain lewat WebRTC yang SAMA (PeerJS mesh): yang
menyalakan mic menelepon semua peer di room dengan MediaStream
mic-nya (`peer.call`, codec Opus, audio saja, tanpa video, tanpa
server baru). Default MATI — nyalakan lewat tombol 🎙️ di lobby
atau tombol mic bulat mengambang saat main; tombol mengambang itu
bisa dipindah + diubah ukurannya lewat "Atur Layout" (klaster
`'mic'` di `js/layout.js`). Ada tombol 🔇 Bisukan Semua dan
indikator 🎙️ siapa yang sedang bicara (papan skor + slot lobby).
Keluar room = mic mati + semua track di-stop. Izin
`RECORD_AUDIO` (+ `MODIFY_AUDIO_SETTINGS`) di manifest dan
`onPermissionRequest` di `MainActivity` (WebChromeClient bawaan
menolak semua permission request). Detail: `VOICE_CHAT.md`.
