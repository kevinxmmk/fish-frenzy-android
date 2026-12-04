# Panel Atur Layout Bisa Ditutup + Live Chat Bisa Dikustomisasi

Basis: `fish-frenzy-combined6` (commit `2768f7e`). Belum di-push.

## Masalah yang diperbaiki

1. **Panel "Atur Layout" susah ditutup.** Penyebabnya: tombol Tutup ada di
   baris paling bawah panel, dan panel (`max-height: 80vh`, `overflow-y:
   auto`) harus di-scroll dulu di layar landscape HP — tombolnya ketutup.
   Di screenshot user, panel menutupi layar dan tombolnya tidak kelihatan.
2. **Live chat tidak bisa dikustomisasi.** Tombol/panel chat posisinya paten
   (kanan bawah, `right: 12px; bottom: 12px`), tidak masuk sistem custom
   layout seperti analog dan tombol A/B/X/Y.

## Yang diubah

### 1. Panel bisa ditutup — 3 cara (index.html + layout.css + layout.js)

- **Tombol ✕ besar di pojok panel** (`#layoutCloseXBtn`, 44×44 px, merah,
  selalu kelihatan tanpa scroll).
- **Ketuk di luar panel** — backdrop gelap baru (`#layoutBackdrop`,
  z-index 84, di bawah panel 85, di atas menu/lobby/chat) menutup editor
  saat diketuk.
- **Baris tombol SAVE / DELETE / Tutup menempel di bawah panel**
  (`.layout-actions`, `position: sticky`) — selalu kelihatan tanpa scroll.
- **Buka lagi:** tombol "🎛 Atur Layout" di menu dan panel jeda tetap ada
  (`data-layout-open`, tidak diubah) — editor bisa dibuka lagi kapan saja
  sesudah ditutup.

### 2. Tombol SAVE dan DELETE (index.html + layout.js)

- **💾 SAVE** (`FishLayout.save()`): menyimpan layout yang sudah diatur ke
  `localStorage` (`fishFrenzy.layout.v1`). Status: "Layout tersimpan ✓ —
  tetap tersimpan saat game dibuka lagi." Seret gagang juga tetap
  auto-save seperti sebelumnya; SAVE adalah konfirmasi eksplisit.
- **🗑 DELETE** (`FishLayout.deleteSaved()`): menghapus kunci
  `fishFrenzy.layout.v1` dari storage dan mengembalikan layout bawaan
  (posisi CSS). Status: "Layout tersimpan dihapus — kembali ke bawaan."

### 3. Live chat bisa dikustomisasi (layout.js + layout.css + index.html)

- Panel chat (`#mpChat`) jadi **klaster ketiga** di sistem layout, sejajar
  analog dan tombol: skema simpanan jadi
  `{ stick, buttons, chat }` (simpanan lama tanpa `chat` tetap valid,
  `chat` jadi `null`).
- **Geser:** saat editor dibuka, panel chat ditampilkan sebagai pratinjau
  (kalau sedang tidak terbuka) dengan gagang seret ✥ yang sama; kalau
  chat memang sedang terbuka (di mabar), posisinya tidak diubah dan
  panel tidak ikut disembunyikan saat editor ditutup.
- **Ukuran:** slider baru "Chat:" (70–150%) di editor
  (`#layoutChatSize`), sama seperti slider Analog/Tombol.
- **Aturan yang sama:** posisi chat tidak bisa menutupi strip atas layar
  dan tidak bisa keluar layar; posisi/ukuran tersimpan di localStorage
  yang sama dan diterapkan tiap load + resize.
- Tombol buka chat (💬 di lobby dan papan skor) tetap di tempatnya —
  tombol itu bagian dari panel lobby/papan skor, yang dikustomisasi
  adalah **panel chatnya** (yang mengambang di layar saat main).

## File yang diubah

| File | Perubahan |
| --- | --- |
| `app/src/main/assets/index.html` | Backdrop `#layoutBackdrop`, tombol ✕ `#layoutCloseXBtn`, slider Chat, tombol SAVE/DELETE, baris tombol sticky |
| `app/src/main/assets/js/layout.js` | Klaster `chat`, pratinjau chat, backdrop, `FishLayout.save()` / `deleteSaved()`, `clampCluster` 6 argumen (lebar+tinggi) |
| `app/src/main/assets/css/layout.css` | Gaya backdrop, tombol ✕, footer sticky, chat saat mengedit (z-index 86, grip kelihatan) |
| `tests/map-layout-backsound.js` | Ekspektasi skema 3 klaster + signature `clampCluster` baru |
| `tests/layout-chat-test.js` | **Baru** — 71 cek (logika node + DOM jsdom + statis) |

Tidak diubah: logika game/mabar/chat, `multiplayer.js`, `game.js`,
`xbox-controller.js`, skin, mystery box, manifest, Gradle, workflow.
ID elemen lama dipertahankan (tombol SAVE/DELETE memakai id
`layoutSaveBtn`/`layoutResetBtn` yang sudah ada). Voice chat dan UI
modern (subagent lain) tidak disentuh.

## Test — semua hijau (total 523)

- `tests/layout-chat-test.js` — **71/71**: skema 3 klaster, simpanan lama
  kompatibel, SAVE terbaca saat load ulang, DELETE menghapus kunci
  storage, buka/tutup editor lewat ✕ / Tutup / backdrop, buka lagi
  (re-openable), drag grip chat mengubah posisi, slider Chat skala 1.3,
  chat yang sedang terbuka tidak ikut disembunyikan.
- Regresi: `mp-harness` 25/25, `smoke` 63/63, `dom-lobby` 15/15,
  `skins-test` 52/52, `signaling` 21/21, `chat-harness` 18/18,
  `dom-chat` 21/21, `map-layout-backsound` 72/72, `graphics-test` 53/53,
  `makan-test` 31/31, `mystery-test` 49/49, `mystery-mp-test` 15/15,
  `mati-test` 17/17. `node --check` lolos. Div `index.html` seimbang 77/77.

## Cara test di APK (setelah push + build)

1. Menu → **🎛 Atur Layout**: panel terbuka. Ketuk **✕** di pojok kanan
   atas → panel hilang. Buka lagi lewat 🎛 Atur Layout → panel muncul
   lagi. Ketuk di luar panel (area gelap) → panel hilang.
2. Di editor, panel chat muncul (pratinjau) — seret gagang ✥-nya untuk
   memindah, geser slider **Chat:** untuk mengubah ukuran.
3. Pencet **💾 SAVE** → status "tersimpan"; tutup-buka game → posisi
   chat tetap di tempat yang diatur.
4. Pencet **🗑 DELETE** → posisi chat + analog + tombol kembali ke bawaan.
5. Mabar 2 HP: buka chat, tutup editor — chat yang sedang terbuka tetap
   terbuka; posisi chat yang diatur ikut tampil di HP itu.
