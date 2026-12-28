# Ledekan Kematian — "WOILAH MATI CIK, DASAR SKILL ISUE"

## Yang dibuat

Kalau ikan pemain mati karena **kegigit / dimakan ikan yang lebih besar**,
layar game over menampilkan ledekan besar:

> **WOILAH MATI CIK, DASAR SKILL ISUE**

Tampil di bawah judul "💀 Kamu dimakan!", huruf besar tebal warna kuning
emas dengan bayangan merah + animasi pop 0,45 detik. Tombol "Main Lagi" dan
"Ganti Kesulitan" tetap di bawahnya, tidak tertutup.

Mati karena sebab lain — misal ditangkap burung camar
("Seekor burung camar menangkapmu!") — **tidak** menampilkan ledekan,
judul dan tampilannya tetap seperti semula.

## Kenapa cuma kematian dimakan yang kena ledekan

Hanya ada dua penyebab kematian di game (`playerCollisions` di
`sim/player.js`): dimakan ikan (`'Kamu dimakan!'`) dan ditangkap camar
(`'Seekor burung camar menangkapmu!'`). Ubur-ubur hanya menyengat /
mengecilkan ikan, tidak membunuh. Logika ledekan mencocokkan string
penyebabnya, jadi penyebab lain aman.

## File yang diubah (basis: `fish-frenzy-combined3`, commit `90bf435`)

- `app/src/main/assets/ui/dialogs.js` — `showGameOver(reason)`: kalau
  `reason === 'Kamu dimakan!'` tampilkan `#gameOverRoast` dengan teks
  ledekan; kalau tidak, sembunyikan + kosongkan (supaya tidak nyangkut
  dari game over sebelumnya). Versi script tidak berubah selain ini.
- `app/src/main/assets/index.html` — elemen baru
  `<p id="gameOverRoast" hidden></p>` di panel `#gameOver`, link
  `css/mati.css?v=1`, dan `ui/dialogs.js?v=2` → `?v=3` supaya WebView
  tidak pakai cache lama.
- `app/src/main/assets/css/mati.css` — **baru**: gaya ledekan
  (30px, 900, kuning emas, bayangan merah, animasi pop).
- `tests/mati-test.js` — **baru**: 17 cek (jsdom, file asli).

Tidak diubah: logika kematian, `sim/player.js`, `game.js`, mabar,
skin, chat, signaling, minimap, mystery box, manifest, Gradle, workflow.
Di mabar, layar game over lokal yang sama dipakai, jadi ledekannya ikut
tampil saat mati dimakan di mabar.

Catatan: mode demo tidak punya layar game over (mati → banner lalu
auto-restart), jadi ledekan tidak ditampilkan di demo. Sengaja.

## Test

- `tests/mati-test.js` — **17/17**: mati kegigit = roast tampil + teks
  persis + tombol tetap ada; mati camar = roast hidden + kosong; mati
  kegigit lagi setelah camar = roast tampil lagi (tidak nyangkut).
- Regresi (semua hijau): `mp-harness` 25/25, `smoke` 63/63,
  `dom-lobby` 15/15, `skins-test` 40/40, `signaling` 21/21,
  `chat-harness` 18/18, `dom-chat` 21/21, `map-layout-backsound` 72/72,
  `graphics-test` 53/53, `makan-test` 31/31, `mystery-test` 49/49,
  `mystery-mp-test` 15/15. Total keseluruhan 440 cek hijau.
- `node --check` lolos untuk `dialogs.js` dan `game.js`.
- `index.html`: div seimbang 75/75.

## Cara test di APK (setelah push + build)

1. Main single-player, sengaja berenang ke ikan yang jauh lebih besar
   sampai kegigit → layar game over menampilkan
   "WOILAH MATI CIK, DASAR SKILL ISUE" besar di bawah "💀 Kamu dimakan!".
2. Mati karena camar (berenang ke permukaan saat camar datang) → layar
   game over biasa tanpa ledekan.
3. Mabar: mati dimakan ikan pemain lain / NPC besar → ledekan tampil
   sama seperti single-player.
