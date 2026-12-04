# HUD — Wadah/panel dihapus, isinya tetap

## Permintaan user (final)

Screenshot gameplay menunjukkan kartu/panel HUD di pojok kiri atas dan
pojok kanan atas terlalu lebar dan memakan layar. Arah awal ("dibuat
lebih ramping") lalu diubah user menjadi "di ilangin aja si", dan
klarifikasi finalnya:

- **YANG DISIMPAN:** tombol pause, indikasi, bar tumbuh ke tahap
  berikutnya, bar Ngebut (boost), bar Kedalaman (depth), FPS, koin.
- **POJOK KIRI ATAS:** panjang + bobot (1.6 g · 6 cm, Burayak, Mudah)
  **BIARIN AJA**, tidak diubah.
- **YANG DIHAPUS:** item-nya aja — kartu/panel lebar yang membungkus
  semua itu (kotak besar di pojok kanan dan kiri). Isinya tetap ada
  tapi tanpa wadah lebar yang memakan layar: elemen-elemen kecil yang
  melayang tanpa panel besar, bukan panel besar yang dihapus beserta
  isinya.

## Yang dilakukan

Satu file CSS baru, `app/src/main/assets/css/hud-nocard.css`, dimuat
**terakhir** di `index.html` (setelah `css/ui-modern.css`) supaya
aturannya menang atas kartu kaca ui-modern. Isinya hanya satu aturan:

```css
#bars {
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
```

Efeknya: wadah kartu `#bars` (pojok kanan atas) hilang — latar kaca,
border, dan padding-nya lenyap. Semua isinya tetap tampil seperti
semula, melayang langsung di atas game dengan text-shadow dari
`styles.css`:

- label "Tumbuh ke tahap berikutnya" + bar tumbuh (160px, tidak diubah)
- label "Ngebut" + bar boost, label "Kedalaman" + bar depth
- FPS ("58 FPS · Otomatis Rendah")
- tombol jeda (tetap 44px, tetap bisa dipencet)
- chip koin `#coinHud` (🪙, dibuat `js/skins.js`)

`#hud` (pojok kiri atas) **sengaja tidak disentuh sama sekali** —
"1.6 g · 6 cm", "Burayak", "Mudah" tampil persis seperti sebelumnya.

Tidak ada id/class yang dihapus, tidak ada JS yang diubah:
`updateHud()` (`ui/hud.js`) dan `refreshCoinDisplays()` (`js/skins.js`)
tetap jalan tiap frame. Posisi `#mpBoard` (tengah atas, 64px) dan
`#mpMinimapWrap` (118px) tidak diubah. `TOP_GUARD_PX = 72` di
`js/layout.js` tetap melindungi strip atas (tombol jeda masih di
dalamnya).

## File yang diubah/ditambah (vs basis `fish-frenzy-combined7`, commit `1ddfaa86`)

| File | Perubahan |
| --- | --- |
| `app/src/main/assets/css/hud-nocard.css` | **Baru**: 1 aturan, hapus wadah kartu `#bars` |
| `app/src/main/assets/index.html` | **1 baris**: link `css/hud-nocard.css?v=1` setelah ui-modern |
| `tests/hud-nocard-test.js` | **Baru**: 32 cek statis |
| `HUD_NOCARD.md` | Dokumen ini |

Catatan: implementasi sebelumnya di workspace ini (`css/hud-hide.css`,
menyembunyikan isi panel) sudah **dibuang total** karena bertentangan
dengan klarifikasi final user — file itu tidak ada lagi di workspace.

## Test — semua hijau (total 689)

- `tests/hud-nocard-test.js` — **32/32**: file ada + dimuat terakhir,
  semua 107 id DOM basis tetap ada, tidak ada id baru, tidak ada file
  JS yang berubah (24 file), wadah `#bars` hilang, **tidak ada**
  `display: none` di file ini, `#hud` tidak disentuh, lebar bar /
  tombol jeda / chip koin tidak diubah, kurung seimbang, index.html
  hanya tambah 1 baris.
- Regresi: `mp-harness` 25/25, `smoke` 81/81, `dom-lobby` 15/15,
  `skins-test` 52/52, `signaling` 21/21, `chat-harness` 18/18,
  `dom-chat` 21/21, `dom-voice` 28/28, `map-layout-backsound` 73/73,
  `graphics-test` 53/53, `makan-test` 31/31, `mystery-test` 49/49,
  `mystery-mp-test` 15/15, `mati-test` 17/17, `voice-chat-test`
  47/47, `ui-modern-test` 40/40, `layout-chat-test` 71/71.
- `node --check` lolos (tidak ada JS yang diubah).

## Cara test di APK (setelah push + build)

1. Main satu run, bandingkan dengan screenshot user sebelumnya:
   - **Pojok kiri atas:** TIDAK BERUBAH — "1.6 g · 6 cm", "Burayak",
     "Mudah" tampil seperti dulu (kotak kecilnya tetap ada).
   - **Pojok kanan atas:** kotak kaca besar HILANG. Yang terlihat
     hanya elemen-elemen kecil melayang: label + 3 bar (tumbuh,
     Ngebut, Kedalaman), FPS, tombol jeda bundar, dan 🪙 koin —
     tanpa latar/border/padding di belakangnya. Area main yang
     tadinya tertutup kotak sekarang terlihat lautnya.
2. Ketuk tombol jeda — panel jeda tetap terbuka normal.
3. Makan plankton/ikan — bar tumbuh dan chip koin tetap bergerak/
   bertambah seperti biasa.
4. Mabar: papan skor (tengah atas) dan minimap tetap di tempatnya.
