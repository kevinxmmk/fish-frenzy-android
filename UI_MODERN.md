# UI Modern — Kanibal Fish

Modernisasi tampilan UI dan tombol-tombol game supaya terlihat lebih modern.
**Murni visual (CSS saja)** — tidak ada satu pun file JS yang berubah, tidak ada
id/class DOM yang dihapus atau diganti nama, tidak ada posisi tombol yang
dipindah, dan custom layout pemain tetap dihormati.

## Bahasa desain

Tema laut dalam + kaca (glassmorphism), konsisten di semua layar:

- **Tombol pil** — semua tombol utama dan tombol mabar membulat penuh
  (`border-radius: 999px`), bukan lagi kotak bersudut 8–10px.
- **Gradasi** — tombol utama gradasi biru laut (`#4fc3f7 → #29b6f6 → #0288d1`),
  tombol mabar gradasi hijau, tombol yang sedang aktif gradasi + glow.
- **Kaca** — tombol sekunder, panel, HUD, papan skor, minimap, dan chat memakai
  latar tembus pandang + `backdrop-filter: blur(...)` sehingga latar laut di
  belakangnya tetap terasa.
- **Bayangan lembut + kilau atas** — tiap tombol punya bayangan halus dan
  highlight tipis di tepi atas (efek tombol 3D ringan).
- **Animasi tekan** — tombol mengecil halus (`scale(0.96)`) saat ditekan,
  kartu skin/slot naik sedikit saat disentuh.
- **Fokus terlihat** — cincin fokus biru muda untuk navigasi keyboard/DPAD
  (panah di menu), dan `prefers-reduced-motion` mematikan animasi.

## Yang diubah per area

| Area | Sebelum | Sesudah |
| --- | --- | --- |
| Tombol menu (Mudah/Sedang/Sulit, Main Lagi, dll) | Kotak biru datar `#29b6f6`, sudut 8px | Pil gradasi biru laut + glow + tekan halus; tombol default bercincin putih |
| Tombol sekunder (Demo, Hapus rekor, dll) | Abu-abu tembus pandang datar | Pil kaca blur + border tipis |
| Baris Grafik/Suara/Backsound | Tombol toggle kotak menempel | Bar pil kaca (segmented control), toggle aktif gradasi + glow |
| Judul menu + judul lobby/toko | Putih polos + text-shadow | Teks gradasi putih → biru laut + drop-shadow |
| HUD + bar (tumbuh/ngebut/kedalaman) | Teks polos di atas game | Kartu kaca membulat; bar progres trek kaca ujung membulat |
| Tombol jeda + toggle 🎮 | Lingkaran hitam datar | Lingkaran kaca blur + bayangan + tekan halus |
| Tombol Mabar (Buat Room, Gabung, dll) | Kotak hijau datar + border putih 2px | Pil gradasi hijau + glow; tombol Mulai gradasi biru; tombol kesulitan kaca, aktif gradasi |
| Input nama/kode + select gelar | Kotak hitam border putih 2px | Kaca membulat 14px + cincin fokus biru saat diketik |
| Slot pemain lobby | Kotak hitam datar | Kartu kaca membulat + bayangan, naik sedikit saat disentuh |
| Papan skor + minimap | Kotak hitam datar | Kartu kaca blur + bayangan |
| Chat | Panel hitam datar, pesan teks polos | Panel kaca membulat 20px + header gradasi; pesan jadi **gelembung** (pesan sendiri biru muda, rata kanan); badge merah bercincin |
| Toko skin | Kartu hitam datar, tombol beli hijau kotak | Kartu kaca membulat, naik saat disentuh, yang terpasang bercincin emas + glow; tombol beli pil gradasi hijau; **chip koin jadi emas gradasi** (teks gelap) |
| Editor layout | Panel hitam datar | Kartu kaca membulat + bayangan |
| Tombol senjata (Mystery Box) | Kotak ungu + border emas | Pil + kilau atas + bayangan lebih dalam (warna tiap senjata tetap) |
| Slider (volume, ukuran layout) | Slider bawaan browser | Trek membulat + thumb putih bulat berbayangan |
| Tombol Xbox A/B/X/Y + analog | Sudah cukup modern | Tetap sama bentuk/ukuran/posisinya — hanya ditambah transisi tekan, kilau atas tombol, dan blur pada analog |
| Tabel rekor | Kotak hitam datar | Kartu kaca membulat |

## File

Di `~/workspace/fish-frenzy-ui-modern/` (basis `fish-frenzy-combined6`, commit `2768f7e`):

- `app/src/main/assets/css/ui-modern.css` — **baru**: seluruh modernisasi
  (token desain di `:root`, override semua tombol/panel/HUD/chat/toko).
  Dimuat TERAKHIR di `index.html` supaya menimpa CSS lama dengan bersih.
- `app/src/main/assets/index.html` — **diubah 1 baris**: tambah
  `<link rel="stylesheet" href="css/ui-modern.css?v=1">` setelah `mati.css`.
  Tidak ada id/class yang berubah (97 id, sama persis dengan basis).
- `app/src/main/assets/styles.css` — **disalin utuh dari repo** (tidak diubah;
  sebelumnya tidak ada di workspace delta).
- `app/src/main/assets/xbox-controller.css` — **dipoles ringan** (diambil dari
  repo): transisi tekan di tombol A/B/X/Y + toggle, kilau atas (inset shadow),
  blur pada analog. Ukuran/posisi/warna tombol TIDAK berubah.
- `tests/ui-modern-test.js` — **baru**, 40 cek (lihat bawah).

Tidak diubah: semua file JS, `game.js`, `sim/`, `render/`, `core/`, `ui/`,
`mp.css`, `skins.css`, `layout.css`, `mystery.css`, `mati.css`, manifest,
Gradle, workflow. Logika game/mabar/skin/chat/mystery box/makan tidak disentuh.

## Test — semua hijau (total 510)

- `tests/ui-modern-test.js` — **40/40**: file baru ada + dimuat terakhir,
  97 id DOM basis tetap ada, tidak ada id baru, **0 file JS berubah**
  (24 file dicek hash-nya vs basis), kurung CSS seimbang, tidak ada aturan
  posisi untuk `#xboxStick`/`#xboxButtons`, semua aturan modern kunci ada,
  `xbox-controller.css` lengkap + tidak mengubah ukuran/posisi tombol.
- Regresi: `mp-harness` 25/25, `smoke` 63/63, `dom-lobby` 15/15,
  `skins-test` 52/52, `signaling` 21/21, `chat-harness` 18/18,
  `dom-chat` 21/21, `map-layout-backsound` 72/72, `graphics-test` 53/53,
  `makan-test` 31/31, `mystery-test` 49/49, `mystery-mp-test` 15/15,
  `mati-test` 17/17. `node --check` lolos (tidak ada JS yang diubah).
- `div` di `index.html` seimbang 75/75.

## Cara test di APK (setelah push + build)

1. Buka game: judul menu gradasi biru, tombol kesulitan pil gradasi,
   baris Grafik/Suara/Backsound jadi bar pil kaca.
2. Pencet tombol apa pun: mengecil halus saat ditekan.
3. Buka Mabar Online: tombol Buat Room/Gabung pil hijau, slot pemain kartu
   kaca, input nama/kode membulat dengan cincin biru saat diketik.
4. Buka Toko Skin: kartu kaca, chip koin emas, tombol beli pil hijau.
5. Buka chat di lobby/mabar: pesan tampil sebagai gelembung, pesan sendiri
   biru muda di kanan.
6. Main: HUD + bar jadi kartu kaca, tombol jeda lingkaran kaca, tombol
   senjata pil (warna tiap senjata tetap), slider volume thumb putih bulat.
7. Custom layout pemain (posisi/ukuran analog + tombol A/B/X/Y) harus tetap
   seperti yang sudah diatur — tidak berubah.
