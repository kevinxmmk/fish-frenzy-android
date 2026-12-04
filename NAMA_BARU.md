# Ganti Nama: "Kanibal Fish (Makan atau Dimakan)"

Nama baru game (Bahasa Indonesia, sedikit absurd — dipilih user setelah menolak
nama Jawa "Iwak Mangan Iwak"). Alasan: nama "Fish Frenzy" terlalu mirip
"Feeding Frenzy" (EA) untuk rilis Play Store.

Urutan final (revisi user): **"Kanibal Fish"** adalah nama utama,
**"(Makan atau Dimakan)"** adalah sub-judulnya.

## Nama lengkap vs nama pendek

- Nama lengkap: **Kanibal Fish (Makan atau Dimakan)** — dipakai di judul,
  menu, dan deskripsi.
- Nama pendek: **Kanibal Fish** — dipakai di tempat yang pendek
  (label aplikasi Android, `short_name` manifest) supaya tidak kepanjangan /
  terpotong di launcher.

## File yang diubah (basis `fish-frenzy-combined3`, commit `90bf435`)

| File | Perubahan |
| --- | --- |
| `app/src/main/assets/index.html` | `<title>` dan `<h1>` menu → "🐟 Kanibal Fish (Makan atau Dimakan)". Tagline + credits Kevin Ganteng tidak diubah (sudah berbunyi "makan atau dimakan", jadi makin cocok). |
| `app/src/main/assets/manifest.webmanifest` | `name` → "Kanibal Fish (Makan atau Dimakan)", `short_name` → "Kanibal Fish", `description` diawali nama lengkap. `id` tidak diubah (internal). |
| `app/src/main/res/values/strings.xml` | **Baru di delta** (file ini tidak ada di workspace gabungan; isinya diambil dari repo branch `fish-frenzy-p2p` dan diverifikasi: hanya `app_name`). `app_name` → "Kanibal Fish". |
| `README.md` | Judul → "Makan atau Dimakan (Kanibal Fish)"; paragraf pembuka menjelaskan game ini dibuat dari game Fish Frenzy. |

Tidak diubah: package name Android (`com.fishfrenzy.game`), nama file, ID
internal, workflow CI ("Build Fish Frenzy Client APK"), tema aplikasi
(`Theme.FishFrenzy`), komentar kode internal, atribusi lisensi upstream, dan
layar game over / pesan kematian (di `fish-frenzy-mati`, digabung terpisah).

## Yang sengaja tetap "Fish Frenzy"

- `README.md`: atribusi game asli ("Game asli: Fish Frenzy © 2026 Sergey
  Ilyin, MIT — https://github.com/gray0072/ivan") dan nama workflow CI.
  Lisensi MIT upstream wajib dicantumkan.
- Komentar header di file JS/CSS (`Fish Frenzy — ...`) — internal, tidak
  terlihat pemain, dan merujuk ke game aslinya.

## Cara test di APK (setelah push + build)

1. Install APK baru menimpa APK lama (package name sama, jadi harus bisa
   update tanpa uninstall).
2. Nama aplikasi di launcher / daftar aplikasi: **Kanibal Fish**.
3. Buka game: judul menu **🐟 Kanibal Fish (Makan atau Dimakan)**.
4. Gameplay, mabar, skin, chat, mystery box: tidak berubah sama sekali.
