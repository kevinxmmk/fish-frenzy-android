# Voice Chat (Mic) — Mabar Online

Ngobrol langsung pakai mic saat mabar, tanpa server baru dan tanpa
aplikasi lain. Suara dikirim lewat WebRTC yang SUDAH ADA (PeerJS mesh
yang sama dengan data channel mabar) — codec Opus, audio saja, tanpa
video, jadi tetap ringan.

## Cara pakai (di HP)

1. Masuk room mabar seperti biasa (Buat Room / Gabung).
2. Nyalakan mic lewat salah satu tombol ini:
   - **🎙️ Mic** di lobby, atau
   - **tombol mic bulat mengambang** saat main (kanan-tengah layar).
3. Saat pertama kali menyalakan mic, HP meminta **izin Mic** —
   ketuk "Izinkan". Kalau ditolak, mic tetap mati dan game jalan
   normal; izin bisa dinyalakan lagi di Pengaturan HP → Aplikasi →
   Kanibal Fish → Izin → Mikrofon.
4. Teman satu room langsung mendengarmu; kamu mendengar teman yang
   mic-nya nyala. Yang sedang bicara ditandai **🎙️** di papan skor
   dan di daftar pemain lobby, dan tombol mic-mu berdenyut hijau
   saat kamu bicara.
5. **🔇 Bisukan Semua** (di lobby dan di bawah papan skor):
   membisukan suara SEMUA teman. Mic sendiri tetap jalan.

## Aturan mic (privasi)

- **Default MATI.** Mic tidak pernah nyala sendiri — hanya kalau
  pemain menekan tombol mic.
- Mic hanya aktif di dalam room mabar. **Keluar room / reload =
  mic mati**, semua track mic di-stop, semua panggilan suara
  ditutup.
- Tidak ada rekaman, tidak ada server suara: suara langsung
  HP-ke-HP (P2P) antar pemain di room, dan hilang begitu room
  bubar.

## Tombol mic bisa dikustomisasi

Tombol mic mengambang saat main **bisa dipindah + diubah
ukurannya** lewat "🎛 Atur Layout" (menu / panel jeda), sama seperti
analog dan tombol A/B/X/Y — klaster ketiga `'mic'` di
`js/layout.js`. Seret gagang ✥ untuk memindah, geser slider "Mic
🎙️" untuk ukuran (70–150%). Posisi tersimpan di HP
(`fishFrenzy.layout.v1`). Tombol mic juga dipaksa tampil saat mode
edit, supaya posisinya bisa diatur lebih dulu sebelum mabar.

## Cara kerja (teknis)

- Tiap pemain yang menyalakan mic memanggil semua peer di room
  dengan MediaStream mic-nya: `peer.call(peerId, stream)`
  (PeerJS 1.5.4, `getUserMedia({audio: {echoCancellation,
  noiseSuppression, autoGainControl}, video: false})`).
- Peer yang mic-nya mati tetap menerima panggilan dan menjawab
  **tanpa stream** (receive-only): dia mendengar teman, tapi teman
  tidak mendengarnya. Begitu dia menyalakan mic, panggilan lama
  ditutup dan dia menelepon ulang semua peer dengan stream-nya.
- Satu panggilan suara per pasangan (dedup seperti data channel):
  kalau dua arah kebuka bersamaan, yang dipertahankan hanya
  panggilan dari yang id-nya lebih kecil.
- Peer baru gabung saat mic nyala ikut ditelepon; peer keluar =
  panggilan + elemen audionya dibersihkan.
- Suara masuk diputar lewat elemen `<audio>` tersembunyi (autoplay)
  per peer. Indikator bicara: `AnalyserNode` mengukur level suara
  tiap 250 ms (RMS > 0,02 = bicara), untuk mic sendiri dan tiap
  stream masuk.
- Tanpa mic / izin ditolak / `getUserMedia` gagal: mic tetap mati,
  status memberi tahu penyebabnya, game + chat teks jalan normal.

## Izin yang dibutuhkan

| Izin | Di mana | Keterangan |
|---|---|---|
| `RECORD_AUDIO` | `AndroidManifest.xml` + diminta saat runtime | Izin dangerous (targetSdk 34): deklarasi saja tidak cukup |
| `MODIFY_AUDIO_SETTINGS` | `AndroidManifest.xml` | WebRTC mengatur mode audio (echo cancellation / routing) |

Tanpa dua izin ini mic tidak bisa nyala. Yang paling penting:
`MainActivity` harus meng-override `onPermissionRequest` di
`WebChromeClient` — WebChromeClient bawaan **menolak** semua
permission request, jadi tanpa override ini `getUserMedia` di
WebView tidak akan pernah berhasil. Alurnya: WebView minta
`RESOURCE_AUDIO_CAPTURE` → kalau izin `RECORD_AUDIO` belum ada,
aplikasi minta ke sistem Android → hasilnya balik di
`onRequestPermissionsResult`, baru request WebView di-grant/deny.
Hanya audio yang di-grant; video tetap ditolak (game ini audio
saja).

## File yang diubah / ditambah

| File | Perubahan |
|---|---|
| `app/src/main/AndroidManifest.xml` | + `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS` |
| `app/src/main/java/com/fishfrenzy/game/MainActivity.java` | **Baru di delta** (diambil dari repo branch `fish-frenzy-p2p`): `onPermissionRequest` + `onRequestPermissionsResult` + `REQ_MIC` |
| `app/src/main/assets/js/multiplayer.js` | Seksi voice chat: `toggleMic` / `startMic` / `stopMic`, `callPeerVoice`, `onIncomingCall` (dedup), `attachRemoteAudio` / `closeRemoteAudio`, `toggleMuteAll`, indikator bicara (`voiceLevelTick`), `updateMicUI` / `updateMicVisibility`; hook di `startPeer`, `wireConn`, `handlePeerGone`, `enterPlaying`, `showMpEnd`, `leaveRoom`, `renderBoard` / `renderSlots`, `bindMpButtons` |
| `app/src/main/assets/index.html` | Tombol `#mpMicBtn` (mengambang), `#mpMicLobbyBtn`, `#mpMuteAllBtn`, `#mpMuteAllBoardBtn`; link `css/voice.css`; slider mic di editor layout |
| `app/src/main/assets/css/voice.css` | **Baru**: gaya tombol mic mengambang (bulat, status nyala/mati, cincin bicara) |
| `app/src/main/assets/js/layout.js` | Klaster ketiga `'mic'` (BASE_SIZE 56, `clusterEl`, `apply`, grip, slider) |
| `app/src/main/assets/css/layout.css` | Mic ikut outline/grip + dipaksa tampil saat mode edit |
| `tests/voice-chat-test.js` | **Baru**: 47 cek (FakePeer + FakeCall + getUserMedia palsu) |
| `tests/dom-voice.js` | **Baru**: 28 cek (jsdom, file asli) |
| `tests/smoke.js` | + bagian 11 (18 cek voice chat) |
| `tests/map-layout-backsound.js` | 3 ekspektasi default layout diperbarui (`mic: null`) + 1 cek mic baru |
| `README.md`, `MULTIPLAYER.md` | Bagian voice chat |

Tidak diubah: logika game / makan / tumbuh, skin / koin, chat teks,
mystery box, minimap, backsound, signaling, `game.js`, `sim/`,
`render/`, `xbox-controller.js`, Gradle, workflow.

## Test

- `node tests/voice-chat-test.js` — **47/47 PASS**: mic default
  mati, toggle di luar mabar ditolak, mic nyala = stream + call ke
  semua peer, peer baru ikut di-call, receive-only (mic mati tetap
  mendengar), dedup 1 panggilan per pasangan, matikan mic = track
  di-stop + panggilan ditutup, mute-all (termasuk stream baru yang
  masuk saat mute), izin ditolak = mic tetap mati + status jelas +
  game jalan, tanpa mediaDevices = unsupported, peer keluar =
  panggilan + audio dibersihkan, leaveRoom = mic mati + bersih,
  klaster mic di layout.
- `NODE_PATH=/tmp/jsdom-test/node_modules node tests/dom-voice.js`
  — **28/28 PASS**: tombol mic ada + default mati, toggle di luar
  mabar ditolak, mic nyala dari lobby (getUserMedia palsu), tombol
  mengambang tampil saat main, mute-all lewat papan skor, editor
  layout (grip + slider 120% → skala 1,2 tersimpan di localStorage),
  reset layout, leaveRoom mematikan mic.
- Regresi (semua hijau, total 546): `mp-harness` 25/25, `smoke`
  81/81, `dom-lobby` 15/15, `skins-test` 52/52, `signaling` 21/21,
  `chat-harness` 18/18, `dom-chat` 21/21, `map-layout-backsound`
  73/73, `graphics-test` 53/53, `makan-test` 31/31, `mystery-test`
  49/49, `mystery-mp-test` 15/15, `mati-test` 17/17.
- `node --check` lolos untuk `multiplayer.js`, `layout.js`, dan
  semua test. Satu bug ketemu lewat test: `leaveRoom` memanggil
  `updateMicVisibility()` sebelum `state` dimatikan, jadi tombol
  mic tetap tampil setelah keluar room — diperbaiki dengan
  memindahkan penonaktifan state sebelum pemanggilan itu.

## Cara test di APK (butuh 2 HP asli — mic tidak bisa dites penuh dari Node)

1. Install APK di 2 HP. HP 1 buat room, HP 2 gabung.
2. Di HP 1, pencet **🎙️ Mic** di lobby → dialog izin Mic muncul
   → ketuk Izinkan → tombol jadi "🎙️ Mic: Nyala".
3. Bicara di HP 1: HP 2 harus mendengar suaranya; nama HP 1 di
   papan skor HP 2 bertanda 🎙️.
4. Di HP 2, pencet tombol mic mengambang saat main → HP 1
   mendengar HP 2.
5. Di HP 2, pencet **🔇 Bisukan Semua** → suara HP 1 hilang;
   pencet lagi → suara kembali.
6. Buka "🎛 Atur Layout" saat mabar → seret tombol mic ke tempat
   lain, geser slider Mic → tombol berpindah + membesar; tutup
   editor → posisi tersimpan.
7. Keluar room di HP 1 → mic mati, HP 2 tidak mendengar lagi.

## Batasan yang diketahui

- **Mic TIDAK bisa dites penuh dari Node / emulator tanpa mic:**
  test di atas menguji logika di atas `getUserMedia` + PeerJS
  (dengan mock). Verifikasi akhir wajib di 2 HP asli: suara
  terdengar dua arah, izin Mic muncul sekali, dan tidak ada
  feedback/echo yang parah (echo cancellation aktif).
- `MainActivity.java` tidak bisa dikompilasi di VM ini (tidak ada
  Android SDK) — kodenya mengikuti pola WebChromeClient standar
  dan hanya memakai API yang sudah dipakai file aslinya
  (`ActivityCompat`, `ContextCompat`, `WebChromeClient`); build
  APK lewat Actions yang akan membuktikannya.
- Kalau dua pemain menyalakan mic persis bersamaan, sempat ada 2
  panggilan sesaat sebelum dedup menutup satu — terdengar dobel
  sepersekian detik, lalu normal.
- Indikator bicara butuh `AudioContext`; di browser lama tanpa itu,
  suara tetap jalan, hanya indikatornya yang tidak muncul.
- Suara teman memakai speaker HP (bukan earpiece); di tempat ramai
  bisa feedback kalau volume speaker terlalu keras — pakai headset
  kalau mau.
