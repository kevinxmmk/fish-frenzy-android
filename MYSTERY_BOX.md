# Mystery Box 🎁💣 — Fish Frenzy

Kotak misteri (?) yang muncul acak di laut saat main. Sentuh dengan mulut → dapat
1 item acak. Item dipakai lewat **tombol senjata sendiri di layar** (tombolnya
mengikuti senjata yang dipegang: ikon + nama + warna beda tiap senjata) atau tombol
**F** di keyboard. Sebelum menembak ada **garis bidik**: garis putus-putus dari
mulut ke arah berenang + lingkaran target di ujungnya; ikan pertama yang kena
garis ditandai 🎯 merah. Arahkan ikanmu dulu lewat garisnya, baru pencet tombol
senjata buat nembak/lempar.

Sistem makan / tumbuh **tidak diubah sama sekali** — makin banyak makan, makin
gede (Burayak → Raja Laut). Mystery box cuma menambah item.

## Isi box (random, total bobot 100)

| Item | Peluang | Jenis | Fungsi |
| --- | --- | --- | --- |
| 💣 Granat | 25% | Senjata (garis bidik) | Dilempar ke arah berenang, meledak 1 detik kemudian. Radius ledakan ~260 + ½ ukuranmu. Ikan yang kena ke-stun 5 detik. |
| 🚀 RPG | 20% | Senjata (garis bidik) | Roket lurus super cepat, meledak saat kena ikan pertama / jarak maks (~1150). Ledakan paling besar (~340), stun 5 detik. |
| 🧨 Bom Waktu | 20% | Senjata (tanpa bidik) | Ditaruh di tempatmu berdiri, meledak 2 detik kemudian. Radius paling besar (~380), stun 5 detik. Minggir! |
| 🕸️ Jaring | 15% | Senjata (garis bidik) | Dilempar lurus, membungkus **1 ikan pertama** yang kena. Ikan itu ke-stun 5 detik. Tanpa ledakan area. |
| 🌶️ Cabai Rawit | 10% | Self (tanpa bidik) | Dimakan langsung: stamina ngebut penuh selama 6 detik. |
| 🫧 Gelembung Sabun | 10% | Self (tanpa bidik) | Gelembung pelindung 6 detik: predator tidak bisa memakanmu selama itu. |

Satu slot item: kalau sudah pegang item lalu buka box lagi, item lama **diganti**
(banner memberi tahu). Pakai item ada **cooldown 3 detik** (tombol redup +
hitung mundur) supaya tidak spam.

## Stun 5 detik — cara kerjanya

- **Ikan NPC** yang kena ledakan: **berhenti total 5 detik** — tidak bisa
  berenang, kabur, ngebut, atau lompat. Di atas kepalanya muncul **bintang-
  bintang emas berputar** (💫) supaya kelihatan jelas. Ikan yang ke-stun
  tetap bisa dimakan seperti biasa (malah gampang ditangkap, karena diam).
  Satu catatan jujur: mulutnya tetap terbuka, jadi ikan kecil yang sengaja
  berenang ke mulutnya masih bisa kemakan — sama seperti ikan pingsan.
- **Pemain lain (mabar)** yang kena ledakan teman: lambat 5 detik (efek yang
  sama seperti kena sengat ubur-ubur, tapi 5 detik) + bintang di atas
  kepalanya + tidak bisa ngebut selama itu. Flag stun ikut terkirim di
  state 10 Hz, jadi teman yang ke-stun kelihatan bintangnya di HP-mu.
- **Pemain TIDAK PERNAH ke-stun oleh ledakannya sendiri.** Yang dicek adalah
  peer id penembak vs peer id sendiri.
- Jaring hanya men-stun 1 ikan (tidak ada ledakan area).

Teknis: NPC di-stun lewat field yang sudah ada (`n.stunTimer`, dipakai juga
oleh sengatan ubur-ubur) + `speedVar = 0` (kecepatan NPC dikalikan
`speedVar` di `updateNpc`, jadi 0 = berhenti total). Kecepatan asli disimpan
dan dibalikin saat stun habis. Tidak ada perubahan di `sim/npc.js` atau
`sim/player.js`.

## Box — spawn & aturan

- Box pertama muncul **~12 detik** setelah run mulai, lalu tiap **22–38
  detik**, maks **2 box** hidup bersamaan. Box yang jauh (>2600 dari
  pemain) dibuang.
- Box digambar sebagai kotak emas berdenyut dengan tanda "?" — kelihatan
  dari jauh.
- Mode demo: box tidak spawn, item tidak bisa dipakai (anti-farming demo).

## Mabar — sinkronisasi (host = wasit, seperti Ikan Emas)

- **Host spawn box** (timer jalan di game loop host) dan menyiarkan
  daftarnya (`'mbox'`) kalau berubah + tiap 5 detik. Klien tidak spawn
  sendiri.
- **Siapa cepat dia dapat:** klien yang mulutnya kena box mengirim klaim
  (`'mbox-take'`) ke host; host yang memutuskan — klaim pertama yang
  sampai yang menang (`'mbox-gone'` ke semua). Klaim telat ditolak
  (`'mbox-deny'`, tidak dapat item). Host mengambil box sendiri langsung
  sah (tidak perlu round-trip).
- **Ledakan** disiarkan (`'blast'`); tiap HP menerapkan stun ke dunianya
  sendiri (NPC lokal + ikan sendiri kalau kena). Tidak ada server baru —
  jalur data channel P2P yang sama dengan state/chat.
- Kalau host keluar dan host pindah (migrasi), host baru mengambil alih
  daftar box yang sudah disinkron dan menyiarkannya ulang.
- Pesan baru di `multiplayer.js`: `'mbox'`, `'mbox-take'`, `'mbox-gone'`,
  `'mbox-deny'`, `'blast'`.

## Auto-aim 🎯 (tambahan 2026-12-04)

Senjata yang punya garis bidik (Granat, RPG, Jaring) **otomatis
mengunci target terdekat yang valid** — pemain tidak perlu
mengarahkan manual lagi:

- **Target valid:** ikan NPC yang bisa dimakan (lebih kecil dari
  pemain, aturan EAT_MARGIN yang sama seperti makan: `player.r >
  n.r * 1.15`) atau pemain lain di mabar yang juga lebih kecil.
  Ikan yang lebih besar / sama besar tidak pernah dikunci, dan diri
  sendiri tidak pernah jadi target.
- **Jangkauan kunci:** target harus berada dalam jangkauan senjata
  (granat 560, RPG 1150, jaring 650, diukur dari mulut). Target di
  luar jangkauan tidak dikunci.
- **Yang terlihat:** garis bidik berbelok mengikuti target yang
  dikunci (ujung garis = posisi target) + 🎯 merah di target itu.
  Proyektil meluncur ke arah target yang dikunci, ke arah mana pun
  (360°) — tidak peduli ikan sedang menghadap ke mana.
- **Tanpa target valid:** garis bidik + tembakan jalan lurus searah
  berenang, persis seperti sebelum auto-aim.
- **Tidak pakai auto-aim:** Bom Waktu (ditaruh di tempat) dan item
  self (Cabai Rawit, Gelembung Sabun).
- Damage / radius ledakan / stun 5 detik / cooldown 3 detik **tidak
  berubah**. Teknis: `findAutoTarget()` di `sim/mystery.js` (diekspos
  sebagai `Mystery.findAutoTarget`); kunci dihitung di `aimInfo()`
  dan di `useMysteryItem()` sebelum slot item dikosongkan.

## Tombol senjata + garis bidik (tambahan user 2026-12-04)

- Satu slot item, tapi tombol `#itemBtn` **mengikuti senjata yang
  dipegang**: tiap senjata punya ikon + nama + warna tombol sendiri
  (granat oranye, RPG merah, bom hitam/kuning, jaring biru, cabai merah,
  gelembung tosca). Tombol muncul hanya saat pegang item dan sedang main.
- **Garis bidik** (`Mystery.aimInfo()` / `drawMysteryAim()`): hanya untuk
  senjata `aim: true` (granat, RPG, jaring) dan hanya saat siap ditembak
  (cooldown habis). Garis dari mulut searah heading, sepanjang jangkauan
  senjata, beranimasi; ikan pertama yang kena garis (NPC dulu, lalu
  pemain lain di mabar) ditandai cincin merah + 🎯. Arah bidik = arah
  berenang ikanmu — belokkan ikannya untuk mengarahkan garis, lalu
  pencet tombol senjata / F.
- Tombol di HP: `touchend` + `click` dengan guard dedup 500 ms (pola yang
  sama seperti tombol lobby/skin). Tombol F di keyboard (diabaikan kalau
  sedang mengetik di input).

## File

| File | Keterangan |
| --- | --- |
| `app/src/main/assets/sim/mystery.js` | **Baru.** Semua logika box + item + proyektil + ledakan + stun + garis bidik + tombol senjata. |
| `app/src/main/assets/game.js` | Hook: `resetMystery()` di `startGame`, `updateMystery(dt)` tiap frame setelah `npcsEat`. |
| `app/src/main/assets/render/render.js` | Hook: `drawMysteryWorld()` + `drawMysteryAim()` tiap frame; `drawStunStars()` untuk NPC + pemain yang ke-stun. |
| `app/src/main/assets/js/multiplayer.js` | Sinkronisasi box + ledakan + flag `stun` di state 10 Hz + bintang di ikan remote. |
| `app/src/main/assets/index.html` | Script `sim/mystery.js`, CSS `css/mystery.css`, tombol `#itemBtn`. |
| `app/src/main/assets/css/mystery.css` | **Baru.** Gaya tombol senjata (warna per senjata). |
| `app/src/main/assets/ui/sounds.js` | Bunyi: buka box (arpeggio), ledakan (dentuman), kena stun (sengat). |
| `app/src/main/assets/core/utils.js`, `core/events.js`, `sim/fish.js` | Salinan utuh file asli (tidak diubah) — supaya test bisa memuat helper asli. |
| `tests/mystery-test.js` | **Baru.** Test logika (49 test). |
| `tests/mystery-mp-test.js` | **Baru.** Test sinkronisasi P2P (15 test). |
| `tests/auto-aim-test.js` | **Baru.** Test auto-aim (28 test): kunci terdekat, ikan besar tidak dikunci, di luar jangkauan tidak dikunci, garis bidik mengikuti kunci, proyektil ke arah kunci, tanpa target = lurus, bom tetap ditaruh, mabar (remote kecil dikunci / besar tidak), demo tanpa auto-aim. |
| `tests/smoke.js` | + Bagian 10: cek hook mystery (script, tombol, game.js, render.js, multiplayer.js, sounds.js). |

Tidak diubah: `sim/player.js` (fitur makan), `sim/npc.js`, `sim/spawn.js`,
`sim/state.js`, `constants.js`, `xbox-controller.js`, `MainActivity.java`,
Gradle, workflow Actions. Fitur minimap / custom layout / backsound /
grafik (subagent lain) tidak disentuh.

## Test

- `node tests/mystery-test.js` — **49/49 PASS**: daftar item, spawn maks
  2 box, ambil box → dapat item, cooldown 3 detik, granat meledak →
  NPC stun 5 + berhenti total + pulih setelah 5 detik, pemain sendiri
  tidak kena ledakan sendiri, ledakan orang lain men-stun pemain,
  RPG kena ikan pertama, jaring tepat 1 ikan tanpa ledakan area, bom
  meledak setelah 2 detik, cabai isi stamina 6 detik, gelembung kebal
  6 detik, garis bidik + target 🎯, gambar tidak throw, demo tanpa box.
- `node tests/mystery-mp-test.js` — **15/15 PASS**: room 2 pemain,
  snapshot box host → klien, klien ambil box → host sahkan → klien
  dapat item, granat klien meledak → host ke-stun 5 + NPC host ke-stun,
  penembak tidak ke-stun, stun habis → NPC jalan lagi, flag stun ikut
  di state 10 Hz, klaim telat ditolak.
- Regresi (di workspace ini, semua hijau): `mp-harness` 25/25, `smoke`
  45/45 (+16 cek mystery baru), `skins-test` 40/40, `signaling` 21/21,
  `chat-harness` 18/18, `dom-lobby` 15/15, `dom-chat` 21/21.
- Suite subagent lain (tidak disentuh, tetap hijau di workspace
  masing-masing): `map-layout-backsound` 72/72, `graphics-test` 53/53,
  `makan-test` 31/31.

## Cara test di APK (setelah push + build)

1. Main single-player: tunggu ~12 detik → box "?" emas muncul.
   Berenang sampai mulut menyentuh box → banner "🎁 Dapat 💣 Granat!"
   + tombol senjata muncul di kanan atas.
2. Arahkan ikan ke sekelompok ikan kecil — garis bidik putus-putus
   muncul + 🎯 merah di ikan pertama yang kena garis. Pencet tombol
   senjata (atau F) → granat meluncur, meledak ~1 detik kemudian →
   ikan di sekitar ledakan berhenti total 5 detik dengan bintang
   berputar di atas kepala. Ikan yang diam itu bisa dimakan seperti
   biasa.
3. Coba RPG (jangkauan jauh, ledakan besar), Bom Waktu (ditaruh,
   meledak 2 detik kemudian — minggir!), Jaring (tepat 1 ikan),
   Cabai (ngebut penuh 6 detik), Gelembung (kebal 6 detik).
4. Mabar 2 HP: box terlihat di kedua HP, siapa cepat dia dapat.
   Satu HP menembak granat ke arah HP lain → HP yang kena lambat
   5 detik + bintang di atas ikannya, penembak tidak kena apa-apa.
5. Buka box saat sudah pegang item → item lama diganti (banner
   memberi tahu). Pencet tombol 2x cepat → yang kedua ditolak
   cooldown 3 detik.

## Batasan

- Garis bidik mengikuti arah berenang ikan (tidak ada bidikan bebas
  pakai jari kedua) — belokkan ikannya untuk mengarahkan.
- Satu slot item (tidak bisa menumpuk senjata).
- Jaring hanya bekerja pada NPC, bukan pemain lain.
- Ledakan tidak memberi pertumbuhan / koin — stun hanya membuat
  mangsa diam supaya gampang dimakan.
- Di mabar, stun NPC hanya berlaku di HP masing-masing (NPC memang
  disimulasikan lokal per HP, seperti sebelumnya).
