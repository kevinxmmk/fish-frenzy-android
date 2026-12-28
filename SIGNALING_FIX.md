# Perbaikan signaling Mabar Online — "Buat Room" tidak bisa (Fish Frenzy)

Tanggal: 2026-12-04. Basis: `fish-frenzy-p2p` commit `dde7c1e`
(APK build #4). Belum di-push ke GitHub.

## Gejala (dari screenshot user)

Lobby kebuka, slot 5–8 tertulis "— kosong —", tombol "Menunggu host
memulai…" + "Keluar" tampil, tapi ada error merah:

> ❌ Tidak bisa ke server signaling (butuh internet / sinyal lemah).
> Coba lagi saat online, atau main sendiri.

User: "kok gini + gabisa buat room".

## Penyebab pasti: AndroidManifest.xml TIDAK punya izin INTERNET

Bukti (bukan tebakan):

1. **Manifest repo dibaca utuh** (`app/src/main/AndroidManifest.xml`,
   branch `main` — branch `fish-frenzy-p2p` tidak pernah menyentuh file
   ini): tidak ada satu pun `<uses-permission>`. Aplikasi Android
   tanpa izin `INTERNET` tidak boleh membuka socket jaringan apa pun —
   termasuk WebSocket `wss://0.peerjs.com:443` yang dipakai PeerJS
   untuk signaling. Game single-player sepenuhnya offline, jadi
   hilangnya izin ini tidak ketahuan sampai Mabar dicoba.
2. **Kode PeerJS benar.** Library ter-vendor (PeerJS 1.5.4) memakai
   default `host 0.peerjs.com, port 443, path /, key 'peerjs',
   secure true` — terverifikasi dari source minified-nya. Socket yang
   dibuka: `wss://0.peerjs.com:443/peerjs?key=peerjs&id=…&token=…`.
   `MainActivity.java` sudah benar (JavaScript on, DOM storage on,
   MixedContent `ALWAYS_ALLOW`, origin `https://appassets…`).
   `usesCleartextTraffic=false` tidak masalah karena koneksinya `wss`.
3. **Server PeerJS hidup.** Dari VM ini: `https://0.peerjs.com/`
   menjawab HTTP 200 dalam ~1 detik; endpoint `…/peerjs?key=…`
   menjawab 403 (server merespons, menolak request HTTP mentah tanpa
   upgrade WebSocket — wajar). Jadi bukan servernya yang mati.
4. **Pesan di screenshot persis sama dengan handler timeout 8 detik**
   di `multiplayer.js` — artinya event `open` PeerJS tidak pernah
   fire. Konsisten dengan socket yang tidak pernah terhubung karena
   izin INTERNET tidak ada.

**Perbaikan utama (tanpa ini, tidak ada tweak JS yang bisa berhasil):**
tambah ke `app/src/main/AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.INTERNET" />
```

Izin normal (bukan dangerous) — tidak memunculkan dialog persetujuan
ke pemain. Diff manifest vs `main`: hanya baris ini (+ komentar).

## Bug kedua (di `multiplayer.js`): pesan error spesifik ketimpa timeout

`peer.on('error')` sebelumnya **tidak membersihkan `_peerOpenTimer`**.
Kalau PeerJS error sebelum `open`, pesan spesifik tampil — lalu timer
tetap jalan dan 8 detik kemudian menimpanya dengan pesan timeout
generik. Makanya di HP user yang kelihatan selalu pesan timeout, bukan
penyebab aslinya. Perbaikan: timer dibersihkan di handler error (cek
peer usang **dulu**, baru bersihkan timer — kalau dibalik, error telat
dari peer yang sudah dihancurkan bisa mematikan timer peer baru hasil
retry). Untuk kegagalan signaling fatal (`network`, `server-error`,
`socket-error`, `socket-closed`, `unavailable-id`), peer dihancurkan
dan `FishMP.peer = null`. Timeout handler juga men-null-kan peer —
ini penting, bukan kosmetik: kalau tidak, event `open` telat dari peer
usang bisa lolos dan menampilkan "Room jadi!" palsu.

## Perbaikan lain di `multiplayer.js` (basis = versi gabungan terbaru)

- **Cek offline dulu** (`navigator.onLine === false`): langsung pesan
  "HP sedang offline — nyalakan data/Wi-Fi…" tanpa menunggu timeout.
- **Opsi PeerJS eksplisit:** `host 0.peerjs.com, port 443, path '/',
  secure true, key 'peerjs'` (sebelumnya hanya `debug` + `config`,
  mengandalkan default library).
- **Timeout 8 → 12 detik:** handshake TLS + WebSocket di 4G lemah
  butuh waktu; kasus offline murni sekarang instan lewat cek di atas.
- **Semua pesan gagal menyebut retry** lewat tombol Buat Room /
  Gabung tanpa reload (tombol tetap aktif; `startPeer` menghancurkan
  peer lama dulu).
- **Pesan dibedakan:** offline vs server diam vs room tidak ditemukan
  vs kode sudah dipakai — bukan satu pesan generik.
- `mpStatus()` juga menyimpan `FishMP._lastStatus` (buat test).

Tidak diubah: gameplay single-player, logika room/mesh/host, `game.js`,
`sim/`, `core/`, `render/`, `ui/`, `xbox-controller.js`,
`MainActivity.java`, Gradle, workflow Actions. File skin/koin tidak
disentuh (dikerjakan subagent lain paralel).

## File di folder ini (`~/workspace/fish-frenzy-signaling/`)

| File | Keterangan |
|---|---|
| `app/src/main/AndroidManifest.xml` | **PERBAIKAN UTAMA** — tambah izin INTERNET (diff vs main: hanya itu) |
| `app/src/main/assets/js/multiplayer.js` | Fix signaling (diff vs gabungan: hanya perubahan di atas) |
| `tests/signaling.js` | **BARU** — 21 test jalur signaling (lihat bawah) |
| `tests/mp-harness.js` | 1 ekspektasi diubah (lihat bawah) |
| `tests/smoke.js`, `tests/dom-lobby.js` | Disalin dari `fish-frenzy-p2p` (tidak diubah) |
| `MULTIPLAYER.md` | + bagian "Perbaikan 2026-12-04 — signaling" di akhir |
| `PR_BODY.md`, `app/.../index.html`, `css/mp.css`, `js/peerjs.min.js` | Disalin dari gabungan, tidak diubah (supaya smoke test jalan) |

## Test (semua hijau)

- `node tests/signaling.js` — **21/21 PASS** (offline instan, peer
  lambat jadi room, timeout → peer null + pesan retry, error network
  tidak ditimpa timeout, retry tanpa reload, opsi PeerJS eksplisit,
  join offline). Dijalankan ke `multiplayer.js` **lama** hasilnya
  **4/21** — test ini benar-benar menangkap bug (`MP_FILE=… node
  tests/signaling.js`).
- `node tests/mp-harness.js` — **25/25 PASS**. Satu ekspektasi diubah:
  test offline lama mengharapkan `peer.destroyed === true` padahal
  `FishMP.peer` masih menunjuk peer hancur; kontrak baru: setelah
  timeout `FishMP.peer === null` + pesan menyebut retry. Perubahan ini
  harus ikut saat merge (file harness kanonik ada di `fish-frenzy-p2p/
  tests/mp-harness.js` — terapkan perubahan satu baris yang sama).
- `node tests/smoke.js` — **45/45 PASS**.
- `NODE_PATH=/tmp/jsdom-test/node_modules node tests/dom-lobby.js`
  — **15/15 PASS** (jsdom tidak ter-vendor; sudah terinstal di
  `/tmp/jsdom-test`).
- `node --check` semua JS — lolos.

## Cara push (belum dilakukan)

Push ke branch `fish-frenzy-p2p` yang sudah ada (PR #1 open, jangan
di-merge): `app/src/main/AndroidManifest.xml`,
`app/src/main/assets/js/multiplayer.js`, `tests/signaling.js`,
`tests/mp-harness.js`, `MULTIPLAYER.md`. Lalu trigger ulang workflow
"Build Fish Frenzy Client APK" di branch `fish-frenzy-p2p`
(`workflow_dispatch`), download APK, dan test di HP dengan internet
normal: isi nama → 👥 Mabar Online → Buat Room → **room harus jadi
dalam < 2 detik** dengan pesan "Room XXXXXX jadi! Kasih kode ini ke
temanmu…", tanpa error signaling. Kalau masih muncul error signaling
setelah APK baru ini, berarti HP benar-benar offline / PeerJS cloud
sedang down — pesan barunya akan membedakan kedua kasus itu.

## Catatan merge (kalau digabung dengan skin + koin)

`multiplayer.js` di sini adalah versi gabungan terbaru + fix signaling.
Subagent skin/koin mungkin juga menyentuh `multiplayer.js` (sinkron
skinId) — gabungkan dengan diff: perubahan signaling di file ini
hanya di sekitar `startPeer` / `peer.on('error')` / `mpStatus` /
`SIGNAL_TIMEOUT_MS` / header, jadi tidak bentrok dengan penambahan
field skin di tempat lain.
