# Minimap Mabar + Custom Layout + Backsound — Fish Frenzy

Tiga fitur baru (2026-12-04), di atas basis `2bad099` (P2P + skin +
koin + chat + fix signaling). **Map level dibatalkan** sesuai
klarifikasi user — yang dibuat adalah minimap mabar, bukan pilihan
map Laut Dangkal / Terumbu Karang / Laut Dalam.

## 1. Minimap mabar 🗺️

Peta kecil **150×110 px di pojok kanan atas** (di bawah bar + tombol
jeda), tampil hanya saat main mabar.

- **Pemain sendiri**: titik putih + cincin hijau, di tengah minimap.
- **Teman**: titik warna slot masing-masing + nama di atasnya
  (warna sama seperti di papan skor dan label ikan).
- **Ikan Emas ★**: bintang emas (dari snapshot host, sama seperti
  yang digambar di layar).
- Dunia game tak berbatas di sumbu x, jadi minimap menunjukkan posisi
  **relatif**: kiri/kanan = selisih posisi terhadap pemain sendiri
  (jendela ±1600 unit dunia); atas/bawah = kolom air tetap
  (permukaan y=400 di atas, dasar y=5000 di bawah). Teman di luar
  jangkauan dijepit ke tepi minimap supaya arahnya tetap kelihatan,
  dan namanya tetap tampil.
- **On/off**: tombol "🗺️ Minimap: Nyala/Mati" di papan skor, atau
  tombol ✕ di minimapnya. Pilihan diingat di localStorage
  (`fishFrenzy.minimap`, default nyala). Minimap hilang otomatis di
  layar akhir mabar / keluar room.
- Digambar tiap frame di `renderFrame()` multiplayer.js (rAF yang
  sudah ada), jadi tidak ada loop baru.

## 2. Custom Layout 🎛️

Pemain bisa **menggeser posisi dan mengubah ukuran** dua klaster
kontrol Xbox virtual: analog kiri (`#xboxStick`) dan tombol A/B/X/Y
(`#xboxButtons`).

- **Buka editor**: tombol "🎛 Atur Layout" di menu utama atau di
  panel jeda.
- **Memindah**: seret gagang ✥ di tiap klaster (sentuh / mouse).
  Posisi disimpan sebagai fraksi viewport, jadi tetap benar sesudah
  rotasi layar.
- **Ukuran**: slider Analog dan Tombol, 70%–150% dari ukuran bawaan.
- **Tersimpan otomatis** di localStorage (`fishFrenzy.layout.v1`),
  diterapkan tiap load + tiap resize. Tombol **↺ Reset**
  mengembalikan ke posisi bawaan.
- **Area penting dilindungi**: klaster tidak bisa menutupi strip
  atas layar (HUD kiri, bar + tombol jeda kanan, papan skor mabar)
  dan tidak bisa keluar dari layar.
- Tidak mengubah gameplay: hanya CSS (posisi + `transform:
  scale`); perhitungan analog memakai `getBoundingClientRect`,
  jadi tetap benar di posisi baru.
- Yang TIDAK diatur: joystick sentuh bawaan (separuh kiri layar)
  dan tahan-kanan-untuk-ngebut — keduanya tidak punya elemen tetap
  yang bisa digeser.

## 3. Backsound 🎵

Musik latar **orisinal, di-generate dengan Web Audio API** (bukan
file lagu, bukan musik berhak cipta): pad akor tenang + melodi
pentatonik A minor + bass lembut, loop 16 detik (Am9 – Fmaj7 –
Cmaj7 – G6), tempo pelan, nuansa bawah laut.

- **Kapan bunyi**: mulai saat main (termasuk demo), berhenti di
  menu / layar akhir / game over, jeda saat pause, lanjut lagi
  saat resume. Hook di `game.js` (`startGame`, `pauseGame`,
  `resumeGame`, `endGame`, kembali ke menu, keluar demo,
  lanjut dari Sea King) — semuanya dijaga `typeof FishMusic`
  supaya game tetap jalan kalau file backsound tidak termuat.
  Ada interval pengaman 2 detik yang menyinkronkan dengan
  `gameState` kalau ada transisi yang terlewat.
- **Tidak bentrok dengan SFX**: musik punya gain sendiri
  (`musicGain`) yang masuk ke `audioOut` yang sama dengan efek
  suara — tombol Suara mati tetap membisukan semuanya, dan volume
  musik diatur terpisah.
- **Kontrol**: baris "Backsound: Nyala/Mati + slider volume" di
  menu utama dan di panel jeda. Preferensi diingat:
  `fishFrenzy.music` (default nyala), `fishFrenzy.musicVol`
  (0–100%, default 50%).
- Butuh AudioContext yang sudah dibuat `ensureAudio()` dari gestur
  pemain (startGame); sebelum itu semua pemanggilan jadi no-op
  yang aman.

## File yang diubah / ditambah

| File | Keterangan |
| --- | --- |
| `app/src/main/assets/js/multiplayer.js` | Minimap: `minimapPoint`, `drawMinimap`, toggle + on/off, sembunyi di layar akhir/keluar room |
| `app/src/main/assets/css/mp.css` | Gaya `#mpMinimapWrap` |
| `app/src/main/assets/js/layout.js` | **Baru**: custom layout + editor (drag, skala, simpan/reset) |
| `app/src/main/assets/css/layout.css` | **Baru**: gaya panel editor + outline/gagang saat mengedit + slider volume |
| `app/src/main/assets/core/backsound.js` | **Baru**: musik latar Web Audio (komposisi orisinal) |
| `app/src/main/assets/game.js` | Hook backsound (9 baris, semua dijaga `typeof FishMusic`) |
| `app/src/main/assets/index.html` | Minimap + panel editor layout + kontrol backsound (menu + jeda) + link CSS/script baru |
| `tests/map-layout-backsound.js` | **Baru**: 72 test (minimap, layout, backsound, integrasi statis, node --check) |
| `MAP_LAYOUT_SOUND.md` | Dokumen ini |

Tidak diubah: logika makan / tumbuh (makin banyak makan makin
gede tetap berlaku), `sim/`, `render/`, `core/audio.js` (SFX),
skin/koin, chat, signaling, `MainActivity.java`, Gradle, workflow.

## Test

Semua hijau (total 257):

- `node tests/map-layout-backsound.js` — **72/72**: pemetaan
  minimap (tengah, tepi, jepit, inRange), toggle + persistensi;
  layout (normalisasi, jepit skala 0.7–1.5, jepit viewport +
  strip atas, set/get/reset, storage rusak); backsound (akor per
  langkah, melodi 32 langkah, clamp volume, start tanpa
  AudioContext = no-op, persistensi on/off + volume); integrasi
  statis (semua id baru ada di index.html, urutan script, hook
  game.js); `node --check` 5 file.
- Regresi lama: `mp-harness` 25/25, `smoke` 45/45,
  `skins-test` 40/40, `signaling` 21/21, `chat-harness` 18/18,
  `dom-lobby` 15/15, `dom-chat` 21/21 (dua terakhir butuh jsdom;
  kalau belum ada: `npm install jsdom --no-save` di folder
  sementara, lalu `NODE_PATH=... node tests/dom-lobby.js`).

## Cara test di APK (setelah push + build)

1. **Minimap**: mabar 2 HP → buat room → mulai game. Minimap
   muncul pojok kanan atas: titik putih (kamu, tengah), titik
   warna + nama teman, ★ emas kalau Ikan Emas dekat. Jalan menjauh
   dari teman → titiknya mentok di tepi minimap (arah tetap
   kelihatan). Pencet ✕ / tombol 🗺️ di papan skor → minimap
   hilang; pencet lagi → muncul. Tutup-buka game → pilihan
   on/off tetap.
2. **Custom layout**: di menu pencet "🎛 Atur Layout" → seret
   gagang ✥ analog ke tengah layar, besarkan tombol ke 150% →
   Simpan → Tutup → mulai game: analog + tombol ada di posisi
   baru dan tetap berfungsi (gerak + ngebut). Coba juga dari
   panel jeda. Pencet ↺ Reset → kembali ke bawah kiri/kanan.
3. **Backsound**: di menu, Backsound Nyala + volume 50% →
   mulai game: musik pelan terdengar di bawah efek suara makan.
   Pause → musik berhenti; Lanjutkan → musik jalan lagi.
   Game over / kembali ke menu → musik berhenti. Matikan
   Backsound → tidak ada musik; matikan Suara → musik juga mati.
