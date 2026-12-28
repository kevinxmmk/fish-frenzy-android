# Kanibal Fish — Limited Distribution

Package final: `com.kevinxmmk.kanibalfish`

Package lama `com.fishfrenzy.game` sudah pernah terpasang. Akun Limited
Distribution Google hanya bisa mendaftarkan package baru yang belum pernah
terlihat di Android, jadi package baru ini dipakai khusus untuk jalur gratis
maksimal 50 perangkat terotorisasi.

## Urutan wajib

1. **Jangan pasang APK package baru di HP mana pun dulu.** Package harus tetap
   benar-benar baru sampai registrasi selesai.
2. Isi GitHub Actions secrets di repo:
   - `KANIBAL_KEYSTORE_PASSWORD` — kata sandi keystore, buat yang panjang dan
     simpan juga di password manager.
   - `KANIBAL_KEY_ALIAS` — misalnya `kanibal-fish`.
   - `KANIBAL_KEY_PASSWORD` — kata sandi kunci, boleh sama dengan kata sandi
     keystore untuk PKCS12, tetapi tetap simpan di password manager.
3. Jalankan workflow **Buat Keystore Rilis Kanibal Fish (SEKALI SAJA)** dan
   ketik konfirmasi `BUAT-KEYSTORE-BARU`.
4. Download artifact keystore segera. Artifact hanya disimpan 1 hari.
   Cadangkan file `kanibal-fish-release.jks` di dua tempat aman.
5. Salin isi `KANIBAL_KEYSTORE_BASE64.txt` ke GitHub Actions secret baru
   bernama `KANIBAL_KEYSTORE_BASE64`, lalu hapus artifact/run keystore dari
   GitHub bila sudah tercadangkan.
6. Buat akun Android Developer Console jalur **Limited distribution** +
   **Personal**. Siapkan akun Google, verifikasi 2 langkah, profil pembayaran
   Google untuk nama legal/alamat, dan email kontak.
7. Daftarkan package `com.kevinxmmk.kanibalfish` dengan sidik jari SHA-256
   dari `SHA256-FINGERPRINT.txt`. Tunggu status **Registered**.
8. Otorisasi HP sendiri dan HP teman lewat menu **Devices** memakai QR/link.
   Link otorisasi berlaku 7 hari; maksimal 50 perangkat aktif.
9. Baru jalankan workflow **Build APK Rilis Kanibal Fish (Limited
   Distribution)** dengan konfirmasi `PACKAGE-SUDAH-TERDAFTAR`.
10. Pasang APK rilis pertama di HP yang sudah diotorisasi, tes game dan mabar,
    lalu bagikan ke teman yang perangkatnya sudah diotorisasi.

## Konsekuensi package baru

- Terpasang berdampingan dengan Kanibal Fish lama, bukan menimpa.
- Koin, skin, nama/title, layout tombol, dan data lokal lain tidak otomatis
  pindah dari package lama.
- Update berikutnya harus memakai package yang sama dan keystore yang sama.
  Kehilangan keystore atau kata sandinya berarti tidak bisa membuat update
  yang diterima sebagai aplikasi yang sama.
- Atribusi lisensi MIT game asli tetap dipertahankan di README/LICENSE.

## Keamanan

- Keystore, file base64 keystore, dan kata sandi tidak boleh masuk repo,
  chat, screenshot, atau catatan biasa.
- Workflow pembuatan keystore hanya boleh dijalankan sekali. Menjalankannya
  lagi membuat kunci berbeda yang tidak cocok dengan registrasi/update lama.
- Artifact keystore adalah cadangan sementara, bukan tempat penyimpanan
  permanen.
