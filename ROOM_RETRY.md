# Perbaikan room mabar "tidak ditemukan" — reconnect + retry gabung

Basis: `~/workspace/fish-frenzy-combined9/` (commit `ba4d569c`, build #11).
Workspace: `~/workspace/fish-frenzy-room-retry/`. Belum di-push.

## Bug yang dilaporkan user (2026-12-04 malam)

User mabar sama temannya: yang gabung dapat `❌ Room tidak ditemukan`
padahal host sudah buat room, kode benar, dan dua-duanya pakai APK
terbaru (build #11). Pesan itu dari error PeerJS `peer-unavailable` —
server signaling (0.peerjs.com) bilang peer host `ff-fish-<KODE>-host`
tidak ada.

## Dua penyebab di kode lama (`js/multiplayer.js`)

1. **Tidak ada handler `peer.on('disconnected')` dan tidak ada
   `peer.reconnect()` di mana pun.** Kalau socket host ke server
   signaling putus (pindah WiFi/data, sinyal naik-turun, HP sleep
   sebentar), peer host diam-diam tidak terdaftar lagi di server —
   tapi di layar host tetap tertulis "Room jadi!". Yang gabung dapat
   `peer-unavailable`.
2. **Yang gabung hanya mencoba `connectTo(hostId)` SEKALI.** Sekali
   `peer-unavailable` langsung gagal, tanpa retry — padahal registrasi
   host bisa telat/lolos sesaat.

## Yang diubah

### `app/src/main/assets/js/multiplayer.js` (satu-satunya file game yang berubah)

**a. HOST — reconnect otomatis (PeerJS 1.5.4, sudah terverifikasi di
`js/peerjs.min.js`):**
- `peer.on('disconnected')` baru: otomatis `peer.reconnect()` dengan
  peer yang SAMA (PeerJS menyimpan id di `_lastServerId`, jadi id host
  tidak berubah dan room tidak hilang). Status jadi `📶 Sinyal putus,
  menyambung lagi…`, sinyal `down`.
- Saat `'open'` lagi (reconnect), cabang host yang sudah ada menampilkan
  ulang "Room \<KODE> jadi!" + info room — tidak ada kode baru di sana,
  hanya dipastikan jalan juga untuk reconnect.
- `connectTo()` sekarang membuang entri koneksi yang sudah mati
  (`!ex.open`) sebelum menyambung ulang — sebelumnya langsung `return`
  kalau entri ada, jadi setelah reconnect joiner tidak pernah
  tersambung lagi ke host.

**Detail penting — urutan destroy:** `destroy()` PeerJS memicu event
`'disconnected'` secara **sinkron** (destroy → disconnect → emit).
Karena itu semua tempat yang menghancurkan peer (`startPeer`,
timeout `open`, cabang error fatal, `leaveRoom`) sekarang men-set
`FishMP.peer = null` **DULU** sebelum `destroy()`, supaya handler
`'disconnected'` melihat peer sudah null dan TIDAK mencoba reconnect
pada peer yang sengaja dihancurkan. Handler juga menjaga
`peer.destroyed`.

**b. JOINER — retry otomatis:**
- Kalau `connectTo` ke host gagal dengan `peer-unavailable`, coba lagi
  tiap 2 detik (`JOIN_RETRY_MS`), maks 6 percobaan (`JOIN_RETRY_MAX`,
  total ~12 detik). Status: `🔄 Room belum ketemu — mencoba lagi…
  (percobaan ke-N dari 6)`. Setelah semua habis baru tampil
  `❌ Room tidak ditemukan` seperti sekarang.
- Timer retry berhenti saat tersambung ke host (`wireConn` 'open' ke
  `hostId`), saat keluar room, dan saat buat/gabung room baru. Peer
  TIDAK dihancurkan saat `peer-unavailable` (bukan fatal) supaya retry
  bisa memakai peer yang sama.
- Hook test: `FishMP._setJoinRetryMs(ms)`, `FishMP._setJoinRetryMax(n)`
  (mengikuti pola `_setSignalTimeoutMs` yang sudah ada).

**c. Indikator sinyal di lobby:**
- State baru `FishMP._signalState`: `idle` (—) | `connecting`
  (menghubungkan…) | `ok` (terhubung) | `down` (putus, menyambung
  lagi…), ditulis ke elemen kecil `#mpSignal` di lobby lewat
  `renderSignal()`/`setSignal()`. Dipakai di: `startPeer`
  (connecting), `'open'` (ok), `'disconnected'` (down), error fatal /
  timeout / `leaveRoom` (idle).
- `#mpStatus` dan semua pesan error lama TIDAK diubah isinya.

**Tidak diubah:** logika game / makan / tumbuh, skin, chat, voice
chat, Mystery Box, HUD, alur buat/gabung room yang normal, dan pesan
error lain yang sudah ada.

### `app/src/main/assets/index.html`
- 1 baris baru di lobby, tepat di atas `#mpStatus`:
  `<div class="mp-signal" id="mpSignal">📶 Sinyal: —</div>`

### `app/src/main/assets/css/mp.css`
- 1 aturan baru: `.mp-signal { font-size: 13px; opacity: .85; margin: 6px 0 0; }`

### Test yang diperbarui (cek isolasi, preseden sama seperti saat auto-aim)
- `tests/ui-modern-test.js`: `#mpSignal` ditambah ke `KNOWN_NEW_IDS`.
- `tests/hud-nocard-test.js`: `#mpSignal` diizinkan sebagai id baru,
  `js/multiplayer.js` diizinkan berubah, `index.html` boleh tambah
  2 baris (link hud-nocard + div `#mpSignal`).

## File baru
- `tests/room-retry-test.js` — 28 cek (lihat bawah).
- `ROOM_RETRY.md` — dokumen ini.

## Test — semua hijau (total 717)

- `tests/room-retry-test.js` — **28/28**: host reconnect 1x dengan peer
  yang sama + id tidak berubah + status kembali "Room jadi!" + sinyal
  ok; `leaveRoom` tidak memicu reconnect; buat room ulang tidak
  membangunkan peer lama; joiner retry 3x lalu "Room tidak ditemukan"
  (tetap di lobby); host muncul di tengah retry -> tersambung + pesan
  `join` terkirim + timer berhenti; sinyal connecting/ok/down/idle;
  error network tetap fatal tanpa reconnect.
- Regresi: `mp-harness` 25/25, `smoke` 81/81, `dom-lobby` 15/15,
  `skins-test` 52/52, `signaling` 21/21, `chat-harness` 18/18,
  `dom-chat` 21/21, `dom-voice` 28/28, `map-layout-backsound` 73/73,
  `graphics-test` 53/53, `makan-test` 31/31, `mystery-test` 49/49,
  `mystery-mp-test` 15/15, `mati-test` 17/17, `voice-chat-test` 47/47,
  `ui-modern-test` 40/40, `layout-chat-test` 71/71, `hud-nocard-test`
  32/32. `node --check` lolos untuk `js/multiplayer.js`.
- Catatan: test jsdom (`dom-lobby`, `dom-chat`, `dom-voice`,
  `mati-test`, `layout-chat-test` bagian B) butuh jsdom — di
  environment ini `/tmp/jsdom-test` sempat hilang (restart), jadi
  dipasang ulang (`npm install jsdom` di `/tmp/jsdom-test`) lalu
  dijalankan dengan `NODE_PATH=/tmp/jsdom-test/node_modules`.

## Cara test di 2 HP (setelah push + build)

1. **Host putus sesaat:** host buat room (indikator lobby harus
   `📶 Sinyal: terhubung`). Host matikan data/WiFi ~5 detik lalu
   nyalakan lagi — indikator harus berubah jadi `📶 Sinyal: putus,
   menyambung lagi…` lalu kembali `terhubung`, dan kode room tetap
   tampil. Teman gabung SETELAH sinyal kembali terhubung -> harus
   masuk room.
2. **Gabung sesaat setelah host buat room:** host pencet Buat Room,
   teman langsung pencet Gabung (dalam 1-2 detik) — kalau percobaan
   pertama gagal, status teman harus menunjukkan `🔄 Room belum
   ketemu — mencoba lagi… (percobaan ke-2 dari 6)` lalu masuk room
   tanpa perlu pencet Gabung lagi.
3. **Room benar-benar tidak ada:** gabung dengan kode ngawur — setelah
   ~12 detik (6 percobaan) baru muncul `❌ Room tidak ditemukan`,
   dan pemain tetap di lobby.
4. **Keluar room:** pencet Keluar — indikator kembali `📶 Sinyal: —`,
   tidak ada reconnect yang jalan di belakang layar.

## Batasan yang diketahui (bukan bagian perbaikan ini)

- Kalau socket host putus, koneksi data (DataConnection) ke semua teman
  ikut mati — teman melihat host hilang dan bisa memicu migrasi host
  (perilaku lama yang sudah ada). Setelah host reconnect, teman
  menyambung ulang ke host lewat `'open'`-nya masing-masing; kalau
  migrasi sudah terlanjur terjadi, host lama tidak otomatis merebut
  kembali peran host. Itu di luar cakupan perbaikan ini.
- Perbaikan ini tidak mengganti server signaling (tetap PeerJS cloud
  gratis 0.peerjs.com) dan tidak menambah server sendiri.
