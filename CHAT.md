# Live Chat — Mabar Online Fish Frenzy

Chat teks antar pemain di mode Mabar Online, supaya pemain bisa saling
interaksi (koordinasi, ejekan, rayakan menang). Chat hanya aktif di mode
mabar; single-player tidak berubah sama sekali.

## Cara kerja

- **Jalur yang sama**: pesan chat adalah tipe pesan baru `'chat'` di
  data channel WebRTC yang sudah ada (PeerJS, mesh penuh). Tidak ada
  koneksi baru, tidak ada server baru, host BUKAN relay khusus.
- **Broadcast mesh**: pengirim kirim ke semua peer yang terhubung
  (`broadcast()` yang sama dengan state/mangsa). Tiap penerima
  menampilkan pesan sekali — tidak ada teruskan ulang, jadi tidak ada
  duplikat. Pengirim menyimpan pesannya sendiri di log lokal saat
  mengirim (tidak menunggu echo).
- **Isi pesan**: `{ t:'chat', id, name, title, slot, text, ts }`.
  Nama + title diambil dari isi pesan, pola yang sama seperti pesan
  `'state'`. Render memakai `escapeHtml`, jadi tag HTML di pesan
  ditampilkan sebagai teks, tidak dieksekusi.
- **Batas**: maks **100 karakter** per pesan (input `maxlength=100`,
  plus dipotong di `sendChat` sebagai backstop), **jeda minimal 1 detik**
  antar pesan (anti-spam — kirim kedua terlalu cepat ditolak dengan
  hint "⏳ Pelan-pelan, tunggu 1 detik…"), log menyimpan **50 pesan**
  terakhir (yang lama dibuang).
- **Kapan bisa chat**: lobby, saat main, dan layar akhir (`state`
  `lobby`/`playing`/`ended`). Di single-player (`FishMP.active`
  false) `sendChat` menolak dengan reason `'off'`.
- **Badge unread**: kalau panel tertutup dan ada pesan masuk, badge
  merah berisi jumlah pesan muncul di tombol chat (lobby + papan skor).
  Buka panel = dibaca, badge hilang.

## UI

- **Tombol buka chat** ada di dua tempat (keduanya pakai `bindTap`
  yang sama seperti tombol lobby — `touchend` + `click` + guard
  dedup 500 ms):
  - Di lobby: tombol "💬 Buka Chat" di bawah baris Mulai/Keluar.
  - Saat main: tombol "💬 Chat" kecil di bawah papan skor live
    (`#mpBoard` itu `pointer-events:none`, tombolnya di-override
    `pointer-events:auto` di mp.css supaya tetap bisa diklik).
- **Panel chat** (`#mpChat`, `z-index: 80`, di atas lobby 60 dan
  layar akhir 70): header berisi "💬 Chat Room" + kode room,
  log pesan (nama berwarna per slot, title kuning, jam HH:MM,
  pesan sendiri berwarna biru muda), hint batas, input teks +
  tombol Kirim. Panel bisa dibuka/tutup; tutup tidak menghapus log.
- **Keyboard HP**: `keydown`/`keyup`/`keypress` di input di-
  `stopPropagation` supaya tidak memicu tombol game (misal Esc =
  jeda di `game.js`) saat mengetik. Enter di input mengirim pesan.
  Posisi panel: kanan bawah, `max-height: 55vh`, bisa di-scroll.
  Catatan: saat panel terbuka, panel menutupi sebagian tombol Xbox
  kanan bawah — itu pilihan pemain (tutup chat untuk main lagi).
  Kalau keyboard HP menutupi input, tutup lalu buka lagi panelnya;
  perilaku pastinya tergantung `windowSoftInputMode` activity
  Android (di luar file game ini).

## File yang diubah

Basis: `~/workspace/fish-frenzy-combined/` (P2P + fix lobby + Bahasa
Indonesia + deskripsi Kevin Ganteng).

- `app/src/main/assets/js/multiplayer.js` — logika chat
  (`sendChat`, `onChat`, `addChatMessage`, `renderChat`,
  `setChatOpen`/`toggleChat`, `updateChatBadge`, `bindTap` untuk
  tombol chat + `stopPropagation` di input, reset log di
  `leaveRoom`, `case 'chat'` di `handleMessage`, API publik
  `FishMP.sendChat`/`toggleChat`/`setChatOpen` + konstanta
  `CHAT_MAX_LEN`/`CHAT_MIN_MS`/`CHAT_MAX_LOG` + hook test
  `FishMP._onChat`).
- `app/src/main/assets/index.html` — tombol chat di lobby +
  di papan skor + panel `#mpChat` (log, hint, input, tombol Kirim).
- `app/src/main/assets/css/mp.css` — gaya panel chat, log,
  badge unread, dan `pointer-events:auto` untuk tombol di papan skor.
- `tests/chat-harness.js` (baru) — test protokol node + FakePeer.
- `tests/dom-chat.js` (baru) — test DOM jsdom dengan file asli.

## Test

| Test | Hasil |
|---|---|
| `node tests/chat-harness.js` | 18/18 PASS |
| `NODE_PATH=/tmp/jsdom-test/node_modules node tests/dom-chat.js` | 21/21 PASS |
| Regresi di salinan lengkap (`/tmp/chat-verify`): `smoke.js` | 45/45 PASS |
| Regresi: `mp-harness.js` | 25/25 PASS |
| Regresi: `dom-lobby.js` | 15/15 PASS |
| `node --check` semua JS yang diubah | lolos |

Yang diuji chat-harness: host kirim → 2 teman menerima (nama +
title benar), balasan nyebar ke semua (mesh, bukan relay host),
pesan 150 karakter dipotong jadi 100, spam <1 detik ditolak lalu
boleh lagi setelah jeda, pesan kosong ditolak, single-player
ditolak, log dibatasi 50 pesan, `leaveRoom` membersihkan log.

Yang diuji dom-chat: panel awalnya hidden, tombol lobby membuka
panel, kirim tampil + input kosong + pesan sendiri ditandai, Enter
mengirim, spam ditolak + hint tampil, tag `<script>` di-escape
(tidak jadi elemen), badge unread muncul saat panel tertutup lalu
hilang saat dibuka, tombol chat di papan skor membuka panel.

Catatan: `dom-chat.js` dan `dom-lobby.js` butuh jsdom (tidak
di-vendor di repo): `npm install jsdom --no-save`, lalu jalankan
dengan `NODE_PATH` ke folder `node_modules`-nya. Kalau jsdom tidak
ada, test SKIP (exit 0).

## Cara test mabar di 2 HP

1. Build APK dari branch `fish-frenzy-p2p` (setelah file ini
   di-push) dan install di 2 HP.
2. HP 1: isi nama → 👥 Mabar Online → Buat Room. HP 2: isi nama →
   Mabar Online → ketik kode → Gabung.
3. Di lobby, pencet "💬 Buka Chat", ketik pesan, Kirim — cek pesan
   muncul di HP lain dengan nama + title pengirim.
4. Host ▶ Mulai Game, saat main pencet "💬 Chat" di bawah papan
   skor — cek chat tetap bisa dipakai sambil main, dan pesan teman
   yang masuk saat panel tertutup memunculkan badge merah.
5. Coba kirim 2 pesan cepat-cepat → yang kedua ditolak dengan hint
   "Pelan-pelan…". Coba kirim pesan >100 karakter → terpotong.

## Batasan

- Chat butuh room yang sudah terhubung (sama seperti mabar: butuh
  internet untuk signaling + WebRTC). Kalau signaling gagal, chat
  ikut tidak bisa — itu keterbatasan mabar yang sedang diperbaiki
  terpisah, bukan bug chat.
- Tidak ada riwayat chat antar sesi (log hilang saat keluar room /
  reload). Tidak ada moderasi/filter kata — ini game teman-teman,
  bukan publik.
- Pesan hanya teks; belum ada emoji picker, stiker, atau voice.
