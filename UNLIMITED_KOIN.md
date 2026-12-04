# Mode Tes: Uang Tak Terbatas (SEMENTARA) — Fish Frenzy

> ⚠️ **Fitur tes saja, BUKAN bagian permanen game.** Dibuat karena user
> mau mengetes semua skin (termasuk skin Truk Muat Sawit) tanpa nabung
> dulu. **Harus dihapus sebelum rilis Play Store** — lihat "Cara
> menghapus" di bawah.

## Cara pakai (di APK)

1. Buka game → pencet **🎨 Skin Absurd** di menu.
2. Di atas daftar skin ada tombol kuning mencolok:
   **🪙 Uang Tak Terbatas (Tes) — +99.999 koin**
   dengan catatan di bawahnya: *"🧪 Mode tes sementara: buat coba
   semua skin. Akan dihapus sebelum rilis."*
3. Pencet tombolnya → koin jadi **99.999** (status: "🧪 MODE TES:
   koin jadi 99.999! Silakan coba semua skin.").
4. Beli skin apa saja seperti biasa — saldo berkurang normal, cuma
   saldonya besar. Kalau koin sudah dipakai sampai di bawah 99.999,
   pencet lagi tombolnya untuk top-up kembali ke 99.999.

## Yang dilakukan kode

- `js/skins.js` — fungsi baru `grantTestCoins()` (top-up saldo ke
  `TEST_COINS = 99999`, tidak menumpuk kalau ditekan berulang) +
  binding tombol `#testCoinsBtn` di init. Diekspos sebagai
  `FishSkins.grantTestCoins` / `FishSkins.TEST_COINS`.
- `index.html` — tombol `#testCoinsBtn` + catatan mode tes di dalam
  overlay `#skinShop` (di atas grid skin).
- `css/skins.css` — gaya `.test-coins-btn` (kuning terang + garis
  putus-putus oranye, sengaja mencolok) + `.test-coins-note`.

## Yang TIDAK diubah

- Harga skin (Pelangi Ajaib tetap 2000, dst.) dan jalur beli normal
  (`buy()` — saldo berkurang seperti biasa, saldo tidak bisa minus).
- Cara dapat koin dari main (makan +1/+5, naik tahap, dst.).
- Mabar: koin tetap lokal per HP (localStorage
  `fishFrenzy.coins`), tidak disinkronkan ke pemain lain.
- Skin Truk Muat Sawit tidak disentuh (dikerjakan subagent lain).

## Cara menghapus (sebelum rilis)

1. `js/skins.js`: hapus blok "Mode tes" (`TEST_COINS` +
   `grantTestCoins()`), hapus 2 baris API (`FishSkins.grantTestCoins`,
   `FishSkins.TEST_COINS`), hapus binding `#testCoinsBtn` di init.
2. `index.html`: hapus tombol `#testCoinsBtn` + `<p
   class="test-coins-note">`.
3. `css/skins.css`: hapus blok `.test-coins-btn` +
   `.test-coins-note`.
4. Hapus `tests/unlimited-koin-test.js` + file ini.
5. Jalankan `node tests/skins-test.js` — harus tetap 40/40.

## Test

```sh
node tests/unlimited-koin-test.js  # harus 18/18 PASS
node tests/skins-test.js           # regresi dompet + toko, 40/40 PASS
node --check app/src/main/assets/js/skins.js
```
