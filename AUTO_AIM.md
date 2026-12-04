# Auto-Aim Senjata Mystery Box 🎯

Bom, RPG, dan Jaring dari Mystery Box sekarang **auto-aim**: tidak perlu
mengarahkan manual lagi.

## Cara kerja

- Saat pegang senjata yang punya garis bidik (Granat, RPG, Jaring),
  game otomatis mengunci **target terdekat yang valid** — dihitung
  ulang tiap frame dari `aimInfo()` (garis bidik) dan sekali lagi
  saat tombol senjata ditekan (`useMysteryItem()`).
- **Target valid:** ikan NPC yang bisa dimakan (lebih kecil dari
  pemain, aturan EAT_MARGIN yang sama seperti makan: `player.r >
  n.r * 1.15`) atau pemain lain di mabar yang juga lebih kecil.
  Ikan yang lebih besar / sama besar tidak pernah dikunci; diri
  sendiri tidak pernah jadi target (diri sendiri tidak ada di daftar
  `remotePlayers`).
- **Jangkauan kunci:** target harus berada dalam jangkauan senjata
  (granat 560, RPG 1150, jaring 650, diukur dari mulut). Di luar
  jangkauan = tidak dikunci.
- **Yang terlihat:** garis bidik berbelok mengikuti target yang
  dikunci (ujung garis = posisi target) + 🎯 merah di target itu.
  Proyektil meluncur ke arah target yang dikunci, ke arah mana pun
  (360°) — tidak peduli ikan sedang menghadap ke mana.
- **Tanpa target valid:** garis bidik + tembakan jalan lurus searah
  berenang, persis seperti sebelum auto-aim (perilaku lama
  dipertahankan, termasuk 🎯 pada ikan pertama yang kena garis).
- **Tidak pakai auto-aim:** Bom Waktu (ditaruh di tempat) dan item
  self (Cabai Rawit, Gelembung Sabun).
- Damage / radius ledakan / stun 5 detik / cooldown 3 detik **tidak
  berubah**. Sistem makan / tumbuh tidak diubah.

## Teknis

- `findAutoTarget()` di `sim/mystery.js` (diekspos sebagai
  `Mystery.findAutoTarget`, bersama `Mystery.canEatTarget`).
  `aimInfo()` mengembalikan field baru `locked: true/false` dan
  `dir` (arah tembak); `drawMysteryAim()` di `render.js` tidak
  perlu diubah karena sudah menggambar dari `aimInfo()`.
- Satu jebakan yang ketemu saat implementasi: `useMysteryItem()`
  mengosongkan slot item **sebelum** menembak, padahal
  `findAutoTarget()` membaca senjata yang sedang dipegang — jadi
  kunci target sekarang dihitung **sebelum** slot dikosongkan.
  Tanpa perbaikan ini proyektil selalu meluncur searah berenang
  (ditangkap test §7/§9: 26/28 sebelum perbaikan, 28/28 sesudahnya).

## File yang diubah (basis `fish-frenzy-combined8`, commit `396e2696`)

| File | Perubahan |
| --- | --- |
| `app/src/main/assets/sim/mystery.js` | `findAutoTarget()` + `canEatTarget()` + `eatMargin()` baru; `aimInfo()` memakai kunci; `useMysteryItem()` menembak ke arah kunci; API `Mystery.findAutoTarget` / `canEatTarget`; komentar header diperbarui. |
| `tests/auto-aim-test.js` | **Baru** (28 test). |
| `tests/ui-modern-test.js` | Cek isolasi diperbarui: `sim/mystery.js` diizinkan berubah (auto-aim). |
| `tests/hud-nocard-test.js` | Cek isolasi diperbarui: satu-satunya file JS yang berubah adalah `sim/mystery.js` (auto-aim). |
| `MYSTERY_BOX.md` | Bagian "Auto-aim 🎯" + entri test baru. |
| `AUTO_AIM.md` | Dokumen ini. |

Tidak diubah: `game.js`, `render.js`, `sim/player.js`, `sim/npc.js`,
`constants.js`, `js/multiplayer.js`, skin, chat, voice chat, minimap,
manifest, Gradle, workflow.

## Test

- `node tests/auto-aim-test.js` — **28/28 PASS**: tanpa item /
  bom / cabai = tidak ada kunci; target terdekat yang bisa dimakan
  dikunci; ikan besar tidak dikunci (dan dilewati kalau ada ikan
  kecil yang lebih jauh); di luar jangkauan granat tapi dalam
  jangkauan RPG; garis bidik mengikuti kunci (ujung garis = posisi
  target, `locked: true`); tanpa kunci = lurus + perilaku lama;
  granat + jaring meluncur ke target; tanpa target = lurus; bom
  tetap ditaruh; mabar (remote kecil dikunci, remote besar tidak);
  demo tanpa auto-aim.
- Regresi (semua hijau, total 717): `mp-harness` 25/25, `smoke`
  81/81, `dom-lobby` 15/15, `dom-chat` 21/21, `dom-voice` 28/28,
  `skins-test` 52/52, `signaling` 21/21, `chat-harness` 18/18,
  `map-layout-backsound` 73/73, `graphics-test` 53/53, `makan-test`
  31/31, `mystery-test` 49/49, `mystery-mp-test` 15/15, `mati-test`
  17/17, `voice-chat-test` 47/47, `ui-modern-test` 40/40,
  `layout-chat-test` 71/71, `hud-nocard-test` 32/32,
  `auto-aim-test` 28/28.
- Catatan: dua cek isolasi di `ui-modern-test.js` /
  `hud-nocard-test.js` sempat gagal (1 cek tiap file) karena
  keduanya mengasumsikan tidak ada file JS yang berubah di luar
  delta mereka — keduanya diperbarui agar mengizinkan
  `sim/mystery.js` (auto-aim), sesuai preseden penggabungan
  sebelumnya. Bukan penurunan kualitas.

## Cara test di APK (setelah push + build)

1. Main single-player, tunggu ~12 detik → buka Mystery Box sampai
   dapat Granat / RPG / Jaring.
2. Berenang ke dekat sekelompok ikan kecil TANPA menghadap ke
   mereka (misal ikannya di belakangmu) → garis bidik putus-putus
   otomatis berbelok ke ikan kecil terdekat + 🎯 merah di ikan itu.
3. Pencet tombol senjata (atau F) → proyektil meluncur ke ikan
   yang dikunci, meledak / menjaring, ikan ke-stun 5 detik.
4. Coba saat hanya ada ikan yang lebih besar di dekatmu → tidak
   ada kunci, garis bidik lurus searah berenang seperti biasa.
5. Mabar 2 HP: arahkan ke HP teman yang ikannya lebih kecil →
   garis bidik mengunci temanmu (🎯), tembak → dia lambat 5 detik.
