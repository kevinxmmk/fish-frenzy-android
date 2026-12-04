# Perbaikan Deteksi Makan — Mulut vs Badan dari Sisi Mana Pun

Keluhan user: makan ikan lain harusnya bisa dari berbagai sisi, tapi yang kena
cuma buntut dan kepala. Minta supaya kalau **mulut pemain menabrak badan ikan
lain (tengah badan, perut, punggung — sisi mana pun) ikan itu juga kena makan**.

## Penyebab lama

Tes makan di `sim/player.js` adalah lingkaran mulut pemain vs lingkaran-lingkaran
kecil badan mangsa (`FISH_HIT` di `constants.js`):

```
FISH_HIT = [[0.55, 0.4], [0.05, 0.56], [-0.45, 0.4], [-1.3, 0.28]]
MOUTH_HIT = [0.72, 0.32]   // pusat mulut 0.72r di depan pusat, radius 0.32r
```

Lingkaran badan itu duduk di sumbu tubuh dan paling lebar cuma **0.56r** di
tengah badan — padahal badan yang digambar (`fishBodyPath` di `render/render.js`)
menggelembung sampai **~0.72r** di perut. Akibatnya:

- **Dari depan (kepala):** mulut ketemu lingkaran kepala (+0.55, 0.4) — kena
  bahkan sebelum menyentuh hidung secara visual. Terasa "bisa".
- **Dari belakang (buntut):** mulut ketemu lingkaran ekor (−1.3, 0.28) — kena
  begitu menyentuh sirip ekor. Terasa "bisa".
- **Dari samping (perut/punggung):** mulut harus mendorong **~0.16r ke DALAM**
  badan yang terlihat sebelum ada pasangan lingkaran yang bersentuhan. Jadi
  gigitan menyamping kelihatan mentok di sisi badan tapi tidak terjadi apa-apa.

Dibuktikan di test: gigitan menyamping (mulut di samping perut, menempel di
badan yang terlihat) = MISS dengan logika lama, HIT dengan logika baru.

## Cara kerja baru

Fungsi baru `mouthHitsFish(mouth, prey)` di `sim/fish.js`. Badan mangsa yang
bisa dimakan dimodelkan sebagai **satu elips** yang cocok dengan gambar
(`BODY_ELLIPSE` di `constants.js` = `[0.05, 0.95, 0.70]`: pusat 0.05r di
belakang hidung, sumbu panjang 0.95r dari hidung +1.0r sampai pangkal ekor
−0.9r, sumbu pendek 0.70r), **ditambah sirip ekor** sebagai lingkaran lama
(`TAIL_HIT = [-1.3, 0.28]`, sama seperti `FISH_HIT[3]`).

- Pusat mulut di dalam elips → makan.
- Di luar elips → jarak ke tepi elips dihitung (konservatif, pakai sumbu
  pendek) — mulut yang baru menyentuh sisi badan terhitung makan, mulut yang
  masih ada celah terlihat tidak terhitung. Dari depan sedikit lebih ketat
  dari dulu (dulu makan walau mulut masih 0.28r dari hidung); dari samping
  sekarang pas menempel langsung makan.
- Yang dihitung **hanya mulut**: mangsa yang menempel di ekor atau sisi badan
  pemakan TIDAK kemakan (bukan sembarang sentuhan).
- Aturan ukuran **tidak berubah**: tetap `EAT_MARGIN = 1.15` — hanya ikan yang
  lebih kecil yang bisa dimakan, ikan lebih besar tetap berbahaya. Sistem
  tumbuh, kecepatan, dan animasi tidak disentuh.

Dipakai di 3 tempat (aturan yang sama dua arah, supaya adil):

- `sim/player.js` — pemain makan NPC: `mouthHitsFish(pm[0], n)`.
- `sim/player.js` — predator makan pemain: `mouthHitsFish(mouthCircle(n...), player)`
  (dulu mulut predator ke sisi badan pemain juga tidak kena; sekarang kena —
  aturan yang sama seperti yang diminta user, cuma dibalik).
- `sim/npc.js` — NPC makan NPC: `mouthHitsFish(m[0], o)`.

Tidak diubah: `fishCircles` lama tetap dipakai untuk sengatan ubur-ubur
(`fishHitsJelly`) dan camar (`fishMeetsGull`) — itu mekanik sentuhan badan,
bukan makan. Klaim Ikan Emas di mabar (`multiplayer.js`) juga tidak diubah
(tesnya sudah lingkaran mulut vs pusat mangsa, sudah kena dari sisi mana pun).

Catatan: elips tidak memperhitungkan putaran badan saat ikan berenang vertikal
(`bodyK` di `drawFish`) — sama seperti `FISH_HIT` lama yang juga tidak
mengenal putaran. Sirip punggung/dada tidak termasuk badan yang bisa dimakan
(sirip bukan daging).

## File yang diubah

Di `~/workspace/fish-frenzy-makan/` (basis `fish-frenzy-combined2`, commit
`2bad099`):

- `app/src/main/assets/constants.js` — tambah `BODY_ELLIPSE`, `TAIL_HIT`.
- `app/src/main/assets/sim/fish.js` — tambah `mouthHitsFish(mouth, prey)`.
- `app/src/main/assets/sim/player.js` — makan NPC + dimakan predator pakai
  `mouthHitsFish` (2 baris).
- `app/src/main/assets/sim/npc.js` — NPC makan NPC pakai `mouthHitsFish`
  (1 baris).
- `tests/makan-test.js` — baru, 31 test.
- `MAKAN.md` — file ini.

## Test

- `node tests/makan-test.js` — **31/31 PASS**: mulut ke perut/punggung/
  kepala/buntut/diagonal = makan; mangsa menghadap 4 arah tetap kena dari
  samping; ekor & sisi badan pemain ke mangsa = TIDAK makan; celah terlihat
  = TIDAK makan; ikan sama besar / lebih besar = TIDAK bisa dimakan;
  kasus pembeda (gigitan menyamping: lama MISS, baru HIT).
- Regresi, semua hijau: `mp-harness.js` 25/25, `smoke.js` 45/45,
  `dom-lobby.js` 15/15, `skins-test.js` 40/40, `signaling.js` 21/21,
  `chat-harness.js` 18/18, `dom-chat.js` 21/21.
- `node --check` lolos untuk semua JS yang diubah.

## Cara test di APK (setelah push + build)

1. Main, cari ikan yang lebih kecil dari ikanmu.
2. Tabrakkan mulutmu ke **tengah badannya dari samping** (bukan kepala /
   buntut) — ikan itu harus langsung kemakan begitu mulut menyentuh badannya.
3. Coba dari atas (punggung) dan dari bawah (perut): sama, harus kemakan.
4. Coba tempelkan ekor / sisi badanmu ke ikan kecil tanpa mulut menyentuh:
   ikan itu harus tetap hidup.
5. Coba tabrak ikan yang lebih besar: tetap tidak bisa dimakan, dan kalau
   mulutnya kena badanmu dari samping, kamu dimakan (sama seperti dulu,
   cuma sekarang dari samping juga kena).

Belum di-push ke GitHub — menunggu penggabungan + build oleh parent.
