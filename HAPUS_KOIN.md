# Hapus Permanen: Mode Tes Top-Up Koin — Fish Frenzy

User sudah selesai mengetes skin, jadi fitur top-up koin mode tes
dihapus PERMANEN dari game (basis: `~/workspace/fish-frenzy-combined5/`,
commit `6cc7eb5`). Tidak ada lagi tombol, fungsi, referensi, atau komentar
tentang top-up koin mode tes di kode.

## Yang diubah

| File | Perubahan |
| --- | --- |
| `app/src/main/assets/js/skins.js` | Hapus blok mode tes (konstanta jumlah top-up + fungsi top-up), hapus 2 baris API top-up tes, hapus binding tombol tes di init |
| `app/src/main/assets/index.html` | Hapus tombol tes + catatan mode tes dari overlay `#skinShop` |
| `app/src/main/assets/css/skins.css` | Hapus gaya tombol tes + catatan mode tes |

## Yang dihapus

- Dokumen mode tes (file .md lama)
- Test mode tes (`tests/unlimited-koin-test.js`)

## Yang TIDAK diubah

- Harga skin (Truk Muat Sawit tetap 2500, Pelangi Ajaib 2000, dst.)
- Cara dapat koin dari main (makan +1/+5, naik tahap, Ikan Emas +25, dst.)
- Skin Truk Muat Sawit + efek dash, dan semua fitur lain
- Koin yang sudah dimiliki pemain tetap tersimpan di `localStorage`
  (`fishFrenzy.coins`) — penghapusan ini tidak mereset saldo siapa pun.
  Kalau pemain sebelumnya men-top-up ke jumlah besar lewat tombol tes,
  saldo itu tetap ada di HP-nya sampai dipakai habis; tidak ada lagi cara
  menambahnya lewat tombol tes.

## Verifikasi

- `grep` pola-pola mode tes (nama fungsi, nama konstanta, id tombol,
  kelas CSS, label tombol, dan angka top-up) → **0 hasil**
- `node --check` lolos untuk semua JS yang diubah
- Test (semua hijau, total 470): mp-harness 25/25, smoke 63/63,
  dom-lobby 15/15, skins-test 52/52, signaling 21/21, chat-harness 18/18,
  dom-chat 21/21, map-layout-backsound 72/72, graphics-test 53/53,
  makan-test 31/31, mystery-test 49/49, mystery-mp-test 15/15,
  mati-test 17/17
- Diff vs basis `fish-frenzy-combined5`: hanya 3 file diubah + 2 file
  dihapus di atas, tidak ada perubahan lain

## Cara test di APK (setelah push + build)

1. Buka game → pencet 🎨 Skin Absurd di menu.
2. Toko skin sudah **tidak ada** tombol kuning mode tes
   dan tidak ada catatan mode tes — hanya chip koin + grid 13 skin.
3. Beli skin tetap lewat jalur normal: koin berkurang sesuai harga,
   saldo tidak bisa minus, koin didapat dari main seperti biasa.
