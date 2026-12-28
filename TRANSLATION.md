# Terjemahan Fish Frenzy ke Bahasa Indonesia

Game: `kevinxmmk/fish-frenzy-android` (branch `main`, per 2026-12-04).
Semua teks UI yang dilihat user diterjemahkan dari Bahasa Inggris ke Bahasa
Indonesia yang natural dan singkat. **Logika game, identifier, key, nama file,
dan struktur tidak diubah** — hanya string yang ditampilkan.

Hasil kerja ada di folder ini (`app/src/main/assets/`, struktur sama seperti
repo). File P2P (lobby Mabar) ada terpisah di `p2p/` — lihat bagian bawah.
Tidak ada yang di-push ke GitHub.

## File yang diubah (12 file game + 2 file P2P)

| File | Yang diterjemahkan |
|---|---|
| `app/src/main/assets/index.html` | Menu utama, deskripsi cara main (6 paragraf), HUD, rekor, tombol, dialog jeda/game over/Raja Laut, `lang="en"` → `lang="id"` |
| `app/src/main/assets/constants.js` | Label kesulitan, nama stage |
| `app/src/main/assets/data/species.js` | Nama 10 spesies ikan |
| `app/src/main/assets/data/milestones.js` | Judul + subjudul dialog Raja Laut & ukuran maksimal |
| `app/src/main/assets/render/render.js` | Label grafik, petunjuk sentuh di canvas |
| `app/src/main/assets/game.js` | Banner demo, camar, cheat, naik tahap, label grafik "Auto" |
| `app/src/main/assets/sim/player.js` | Pesan mati (dimakan / ditangkap camar) |
| `app/src/main/assets/ui/dialogs.js` | Teks hasil game over |
| `app/src/main/assets/ui/hud.js` | Label bar pertumbuhan |
| `app/src/main/assets/ui/menu.js` | Tombol rekor/deskripsi, hapus rekor, banner |
| `app/src/main/assets/xbox-controller.js` | Label tombol Xbox (ngebut/jeda/suara) |
| `app/src/main/assets/manifest.webmanifest` | Deskripsi aplikasi |

## Daftar terjemahan utama

### Menu utama (`index.html`)
| Sebelum (EN) | Sesudah (ID) |
|---|---|
| Choose difficulty: | Pilih kesulitan: |
| Easy / Medium / Hard | Mudah / Sedang / Sulit |
| Graphics: | Grafik: |
| Auto / High / Medium / Low / Minimal | Otomatis / Tinggi / Sedang / Rendah / Minimal |
| Sound: On / Off | Suara: Nyala / Mati |
| Growth to next stage | Tumbuh ke tahap berikutnya |
| Dash | Ngebut |
| Depth | Kedalaman |
| Pause (Esc) | Jeda (Esc) |
| Records | Rekor |
| Level / Biggest / 👑 Sea King / 🐋 Max size (tabel rekor) | Level / Terbesar / 👑 Raja Laut / 🐋 Ukuran Maks |
| Show description / Show records | Tampilkan deskripsi / Tampilkan rekor |
| Clear records / Press again to clear / Records cleared | Hapus rekor / Tekan lagi untuk menghapus / Rekor dihapus |
| Play Again | Main Lagi |
| Change Difficulty | Ganti Kesulitan |
| ⏸ Paused / Continue | ⏸ Jeda / Lanjutkan |
| You are the Sea King! | Kamu Raja Laut! |
| Your time / Best (...) | Waktumu / Terbaik (...) |
| 🏆 New record! | 🏆 Rekor baru! |
| Cheats were used — this run doesn't count toward the record. | Cheat dipakai — run ini tidak dihitung sebagai rekor. |

### Deskripsi cara main (`index.html`, bagian About)
| Sebelum (EN) | Sesudah (ID) |
|---|---|
| You're a small fish in a boundless sea. Eat plankton and fish smaller than you, grow and climb the food chain — but watch out for anything bigger than you! | Kamu ikan kecil di laut yang tak berbatas. Makan plankton dan ikan yang lebih kecil darimu, tumbuh dan naik ke puncak rantai makanan — tapi awas, ada yang lebih besar darimu! |
| ← → — turn. Ctrl (or ↑) — dash (uses stamina, helps you catch prey or escape a predator). Esc — pause. | ← → — belok. Ctrl (atau ↑) — ngebut (pakai stamina, membantumu menangkap mangsa atau kabur dari predator). Esc — jeda. |
| On phone/tablet the game goes fullscreen: drag your thumb in the left half of the screen like a joystick to steer, touch and hold anywhere in the right half to dash. | Di HP/tablet, game-nya fullscreen: seret jempolmu di separuh kiri layar seperti joystick untuk berbelok, sentuh dan tahan di mana saja di separuh kanan untuk ngebut. |
| Green outline — you can eat that fish. Red outline — it will eat you. Fish eat with their mouth only, so staying behind a predator's tail is safe until it turns around. Jellyfish aren't lethal but sting and shrink you — avoid them, until you're a Shark: then you eat them. | Garis hijau — ikan itu bisa kamu makan. Garis merah — ikan itu akan memakanmu. Ikan hanya makan dengan mulutnya, jadi bersembunyi di belakang ekor predator itu aman sampai dia berbalik. Ubur-ubur tidak mematikan tapi menyengat dan membuatmu mengecil — hindari mereka, sampai kamu jadi Hiu: saat itu kamu bisa memakan mereka. |
| A pulsing red glow at the edge of the screen warns of a predator just out of view — the bigger and closer it is, the brighter and faster it beats; a double arrow means it's coming for you. | Cahaya merah berdenyut di tepi layar memperingatkan ada predator di luar pandangan — semakin besar dan dekat, semakin terang dan cepat denyutnya; panah ganda berarti dia sedang mengincarmu. |
| Become the sea's biggest predator — the Sea King — and then grow to the maximum size! | Jadilah predator terbesar di laut — Raja Laut — lalu tumbuh sampai ukuran maksimal! |

### Nama stage (`constants.js` — tampil di HUD, banner, game over)
| Sebelum | Sesudah |
|---|---|
| Fry | Burayak |
| Small Fish | Ikan Kecil |
| Big Fish | Ikan Besar |
| Shark | Hiu |
| Sea King | Raja Laut |

### Nama spesies (`data/species.js` — label data, saat ini tidak tampil di UI)
| Sebelum | Sesudah |
|---|---|
| Sardine | Sarden |
| Clownfish | Ikan Badut |
| Pufferfish | Ikan Buntal |
| Angelfish | Ikan Malaikat |
| Parrotfish | Ikan Kakatua |
| Tuna | Tuna |
| Stingray | Ikan Pari |
| Shark | Hiu |
| Orca | Paus Pembunuh |
| Fish | Ikan |

### Milestone / dialog (`data/milestones.js`, `ui/dialogs.js`, `game.js`, `sim/player.js`)
| Sebelum | Sesudah |
|---|---|
| You are the Sea King! | Kamu Raja Laut! |
| You climbed all the way to the top of the food chain. Now keep growing to the maximum size! | Kamu sudah sampai di puncak rantai makanan. Terus tumbuh sampai ukuran maksimal! |
| Maximum size reached! | Ukuran maksimal tercapai! |
| You are the biggest fish in the sea — this is as big as anyone can get. From here on, eating won't make you any bigger. | Kamu ikan terbesar di laut — ini sudah sebesar-besarnya. Mulai sekarang, makan tidak akan membuatmu lebih besar lagi. |
| Your result: …, stage: … (…) | Hasilmu: …, tahap: … (…) |
| You got eaten! | Kamu dimakan! |
| A seagull got you! | Seekor burung camar menangkapmu! |
| 🐦 Gull snack! | 🐦 Camilan burung camar! |
| 🐦 Shoo! The gull flew off | 🐦 Hus! Burung camarnya kabur |
| New stage: …! / Jellyfish can't sting you anymore — eat them! | Tahap baru: …! / Ubur-ubur tidak bisa menyengatmu lagi — makan mereka! |
| Demo — press any key or tap to exit | Demo — tekan tombol apa saja atau ketuk untuk keluar |
| Cheat: level … — … | Curang: level … — … |
| Maximum size / Growth to max size / Growth to next stage (HUD) | Ukuran maksimal / Tumbuh ke ukuran maksimal / Tumbuh ke tahap berikutnya |
| Drag to steer / Hold to dash (petunjuk canvas) | Seret untuk berbelok / Tahan untuk ngebut |
| Auto (label grafik di FPS) | Otomatis |

### Controller Xbox (`xbox-controller.js` — sebagian sudah Indonesia)
| Sebelum | Sesudah |
|---|---|
| Dash (tahan) / dash | Ngebut (tahan) / ngebut |
| Suara on/off / suara on / suara off | Suara nyala/mati / suara nyala / suara mati |
| Pause / lanjut / pause | Jeda / lanjut / jeda |

### Deskripsi aplikasi (`manifest.webmanifest`)
| Sebelum | Sesudah |
|---|---|
| Eat smaller fish, avoid bigger ones and grow from a tiny fry into the Sea King. | Makan ikan yang lebih kecil, hindari yang lebih besar, dan tumbuh dari burayak kecil menjadi Raja Laut. |

## Yang sengaja TIDAK diterjemahkan (dan alasannya)

- **"Fish Frenzy"** — nama game/judul, dipertahankan.
- **"Demo"** — nama mode; sudah umum dipakai dalam Bahasa Indonesia.
- **"FPS"** — istilah teknis (frame per second); umum di kalangan gamer.
- **"Level"** (header tabel rekor) — sudah umum dipakai dalam Bahasa Indonesia.
- **"Cheat"** — dipakai di `index.html` ("Cheat dipakai…") sebagai istilah gamer; banner debug `game.js` diterjemahkan jadi "Curang".
- **Satuan ukuran** (`g`, `kg`, `t`, `cm`, `m`) dan **format waktu** (`m:ss.s`) — satuan internasional, tidak diterjemahkan.
- **Komentar kode** (mis. `// from this stage (Shark) on…`) — bukan teks yang dilihat user.
- **Nama kunci/identifier** (`easy`, `medium`, `hard`, `data-difficulty`, `data-graphics`, `data-sound`, id spesies, `localStorage` keys) — tidak diubah supaya logika tetap jalan.
- **"Player"** di `multiplayer.js` hanya muncul sebagai nama cadangan kalau nama kosong — di file P2P sudah diganti jadi "Pemain" (lihat bawah).

## File P2P — terpisah supaya bisa digabung nanti (`p2p/`)

Lobby Mabar di `~/workspace/fish-frenzy-p2p/` sudah hampir seluruhnya
Bahasa Indonesia. Di folder `p2p/` ini ada salinan 2 file itu dengan sisa
teks Inggris yang diterjemahkan:

| File | Yang diterjemahkan |
|---|---|
| `p2p/app/src/main/assets/index.html` | Semua terjemahan base di atas (menu, HUD, dialog) + `Title:` → `Gelar:`, tombol kesulitan lobby Easy/Medium/Hard → Mudah/Sedang/Sulit, catatan lobby "Sea King" → "Raja Laut", "Pause (⏸ / Esc / tombol B)" → "Jeda (⏸ / Esc / tombol B)", `You are the Sea King!` → `Kamu Raja Laut!`, `Pause` → `Jeda` |
| `p2p/app/src/main/assets/js/multiplayer.js` | Nama cadangan `Player` → `Pemain` (2 tempat), `player di room` → `pemain di room` |

**PERHATIAN saat menggabung:** file-file di `p2p/` adalah salinan dari
`~/workspace/fish-frenzy-p2p/` per 2026-12-04 + terjemahan. Subagent lain
sedang memperbaiki lobby di `~/workspace/fish-frenzy-p2p/` — jangan timpa
folder itu langsung. Gabungkan dengan membandingkan (diff) versi terbaru
di sana dengan salinan di sini, lalu terapkan hanya perubahan terjemahan
yang tercantum di atas. Yang tidak berubah di `multiplayer.js` selain 3
penggantian di atas; yang tidak berubah di `index.html` P2P selain
terjemahan base + 6 penggantian lobby di atas. Dua komentar kode di
`multiplayer.js` yang masih menyebut "Sea King" (baris 18 dan 51) sengaja
dibiarkan — itu komentar, bukan UI.

## Verifikasi

- `node --check` semua file `.js` yang diubah (base + P2P): **lolos semua**.
- Grep string UI Inggris yang umum (Easy/Medium/Hard, Choose difficulty,
  Growth to next stage, Play Again, Sea King, Fry, nama spesies Inggris,
  dll) di semua file yang diubah: **tidak ada yang tertinggal** di teks
  yang dilihat user (hanya komentar kode).
- Diff `p2p/app/src/main/assets/index.html` vs `app/src/main/assets/index.html`:
  bedanya hanya tambahan lobby Mabar (`mp.css`, canvas `#mpFx`, `#mpLobby`,
  `#mpBoard`, `#mpEnd`) — terjemahan base diterapkan identik di keduanya.
- Tidak diuji di browser/APK (hanya cek statis + sintaks).
