# Audit UI: Jadwal, Skema, Diskusi

Basis: kode di commit `495994b`. Acuan: `ui-spec.md` 3.1, `brand-guidelines.md`, panduan `ui-ux-pro-max`.
Bukti: **U** = diukur di Chromium 375x740 dengan API tiruan berisi `data/schedule-gasal-2026.csv`, **K** = dibaca dari kode.

## Ukuran Jadwal (U)

| Ukuran | Sekarang | Prototipe target (91 kelas) |
| --- | --- | --- |
| Kartu pertama mulai | 411px | belum dibuat |
| Tinggi kartu | 338px (3 teratas) | median 187px, maksimum 246px |

Prototipe: Roboto 14px, judul 15px tanpa kode, kode di baris meta, satu baris per dosen (maksimum 3), tanpa badge, tombol sejajar 40px, padding 16px. Yang diukur hanya kartu; header belum diprototipekan.

Anggaran direvisi: header dan filter maksimum 200px, kartu maksimum 250px (200 + 250 + 12 + 250 = 712).

## Temuan

| ID | Layar | Temuan | Bukti | Perbaikan | Tahap |
| --- | --- | --- | --- | --- | --- |
| U1 | Jadwal | Meta menampilkan enum mentah "2026 GASAL"; modal "Pilih skema" menyebutnya "semester" | U, K | "Gasal 2026/2027", sebut "periode" | 11 |
| U2 | Jadwal | Judul kartu sekitar 24px dan diawali kode | U | 15px, nama dulu, kode di meta | 14 |
| U3 | Jadwal | Badge "Gasal" mengulang periode yang sudah dipilih di filter | U | Hapus; bahasa masuk baris meta hanya bila bukan Indonesia | 14 |
| U4 | Jadwal | Dosen digabung satu paragraf dengan gelar, sulit dipindai | U | Satu baris per dosen | 14 |
| U5 | Jadwal | Judul, deskripsi, dan panel filter memakan 411px | U | Hapus deskripsi dan bingkai panel | 14, 15 |
| U6 | Jadwal | Tanpa skema, modal mengarahkan ke halaman Skema sehingga konteks kelas hilang | K | Buat skema langsung di modal | 15 |
| U7 | Skema | Form "Buat skema baru" berada di atas skema yang sudah ada | K | Jadikan tombol yang membuka modal | 15 |
| U8 | Skema | Tiga tombol per skema dan tombol merah di tiap kelas mendominasi | K | Pindahkan ke menu ⋯ | 15 |
| U9 | Skema | Periode tampil "2026 · Gasal" | K | Format periode baku | 11 |
| U10 | Diskusi | Tiap komentar berupa Card dengan sampai 4 tombol | K | Sesuai tata letak Diskusi di spec | 16 |
| U11 | Diskusi | Kartu panduan dan kotak tulis besar; input berkas bawaan browser berbahasa mengikuti browser | K | Panduan diringkas; komposer menempel dengan ikon lampiran | 16 |

## Belum diuji

- Tinggi layar nyata lebih kecil bila bilah alamat browser tampil (misalnya iPhone kecil). Target 2 kartu berlaku untuk viewport CSS 740px.
- Skema dan Diskusi belum diukur di browser.
- Safari, perangkat fisik, pembaca layar, dan pembesaran teks.
