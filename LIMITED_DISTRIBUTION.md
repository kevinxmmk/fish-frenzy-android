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
   - `KANIBAL_KEYSTORE_PASSWORD` — kata sandi keystore. Buat passphrase acak
     panjang (minimal 16 karakter, workflow menolak yang lebih pendek) dan
     simpan juga di password manager.
   - `KANIBAL_KEY_ALIAS` — misalnya `kanibal-fish`.
   - `KANIBAL_KEY_PASSWORD` — **wajib sama persis** dengan
     `KANIBAL_KEYSTORE_PASSWORD`. Format PKCS12 tidak mendukung kata sandi
     kunci yang berbeda; keytool akan mengabaikannya dan build rilis gagal.
3. Jalankan workflow **Buat Keystore Rilis Kanibal Fish (SEKALI SAJA)** dan
   ketik konfirmasi `BUAT-KEYSTORE-BARU`.
4. Download artifact keystore segera, lalu **hapus artifact/run-nya dari
   GitHub**. Repo ini publik, jadi artifact bisa diunduh siapa pun yang login
   GitHub selama masa simpannya (1 hari). Isi artifact bukan keystore polos,
   melainkan `kanibal-fish-release.jks.enc` terenkripsi OpenSSL AES-256
   dengan kata sandi keystore sebagai passphrase. Cadangkan file `.enc` itu
   di dua tempat aman; tanpa kata sandinya file itu tidak bisa dibuka.
5. Salin isi `KANIBAL_KEYSTORE_ENC_BASE64.txt` ke GitHub Actions secret baru
   bernama `KANIBAL_KEYSTORE_ENC_BASE64`. Workflow build rilis akan
   mendekripsinya di runner memakai `KANIBAL_KEYSTORE_PASSWORD`.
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

- Keystore polos, file base64 keystore polos, dan kata sandi tidak boleh
  masuk repo, chat, screenshot, atau catatan biasa. Yang boleh berpindah
  hanya bentuk terenkripsinya (`.jks.enc` / secret
  `KANIBAL_KEYSTORE_ENC_BASE64`).
- Membuka cadangan `.enc` secara lokal (butuh OpenSSL):
  `openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in kanibal-fish-release.jks.enc -out kanibal-fish-release.jks`
  lalu masukkan kata sandi keystore saat diminta. Jangan ketik kata sandinya
  sebagai argumen perintah.
- Workflow pembuatan keystore hanya boleh dijalankan sekali. Menjalankannya
  lagi membuat kunci berbeda yang tidak cocok dengan registrasi/update lama.
- Artifact keystore adalah cadangan sementara, bukan tempat penyimpanan
  permanen.
