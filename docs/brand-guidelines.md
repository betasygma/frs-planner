# Brand guidelines: FRS Planner

Versi 1.0. Acuan nama, suara, dan identitas. Ukuran komponen dan token ada di `ui-spec.md`.

## Identitas

- **Nama:** FRS Planner. "Study Path Planner" tidak dipakai di antarmuka.
- **Janji:** menyusun rencana FRS yang layak dan tidak bentrok, dari ponsel.
- **Pengguna:** mahasiswa S1 Informatika ITS.
- **Status:** proyek mahasiswa, bukan aplikasi resmi ITS. Kalimat "Bukan aplikasi resmi ITS" tampil di halaman Masuk, Daftar, dan footer.

## Batas peniruan gaya web ITS

| Boleh | Tidak boleh |
| --- | --- |
| Tata letak minimalis, kartu putih bersudut besar, satu aksen biru | Logo atau lambang ITS dan myITS |
| Sidebar di desktop, hamburger di ponsel | Nama "myITS" atau "ITS" sebagai bagian nama produk |
| Font Roboto dan warna biru yang serupa | Halaman masuk yang meniru SSO ITS |
| | Menyalin berkas CSS atau aset |

Di halaman Daftar, tulis "Buat sandi baru, jangan pakai sandi myITS".

## Suara

Jelas, singkat, tenang. Menjelaskan apa yang terjadi dan langkah berikutnya.

| Situasi | Pakai | Hindari |
| --- | --- | --- |
| Sapaan ke pengguna | Anda | kamu |
| Tombol | Kata kerja + objek: "Tambah ke skema" | "OK", "Submit" |
| Galat | "Kelas bentrok dengan Basis Data. Pilih kelas lain." | "Terjadi kesalahan" tanpa arahan |
| Kosong | "Belum ada skema. Buat skema pertama Anda." | "Data tidak ditemukan" |
| Berhasil | "Kelas ditambahkan ke skema." | "Sukses!!!" |
| Konfirmasi | Tombol menyebut aksi: "Hapus skema" | "Ya" |

Tanpa emoji, tanpa tanda seru, huruf kapital hanya di awal kalimat dan nama diri.

## Istilah baku

| Pakai | Arti | Jangan |
| --- | --- | --- |
| Periode | "Gasal 2026/2027" atau "Genap 2026/2027" (tahap 11) | Term |
| Semester | semester kurikulum atau semester mahasiswa | untuk periode |
| Mata kuliah (MK di ruang sempit) | | matkul |
| Kelas | satu pilihan jadwal | offering |
| Skema | rencana jadwal | draf |
| Diskusi | percakapan per mata kuliah dan dosen | utas, thread |
| Prasyarat | | prerequisite |

## Warna

| Peran | Nilai | Kontras | Catatan |
| --- | --- | --- | --- |
| Primer | `#0168FA` | 4,81:1 di putih | Latar tombol (teks putih), ikon aktif |
| Primer gelap | `#0154C9` | 6,19:1 di latar halaman | Hover, pressed, dan tautan teks |
| Latar halaman | `#F4F5F8` | | |
| Permukaan | `#FFFFFF` | | |
| Teks | `#001737` | 16,36:1 | |
| Teks sekunder | `#475569` | 6,95:1 | |
| Batas kontrol | `#64748B` | 4,76:1 | Input, select, checkbox |

`#0168FA` sebagai teks di latar halaman hanya 4,42:1, jadi tautan memakai primer gelap.

## Tipografi

Roboto, di-host sendiri (`@fontsource-variable/roboto`), cadangan `system-ui, sans-serif`. Ketebalan 400 (isi), 500 (tombol, label), 600 (judul).

## Ikon

`lucide-react`, satu gaya garis. ## Ikon aplikasi

Kalender bercentang, putih dan biru primer. Tanpa huruf agar terbaca di 16px.

| Berkas | Pakai |
| --- | --- |
| `assets/app-icon.svg` | Favicon dan sumber ikon |
| `assets/apple-touch-icon.png` (180px, tanpa sudut bulat) | Ikon layar utama iOS |

Pemasangan (Tahap 14): salin ke `frontend/public/`, lalu tambahkan di `frontend/index.html`:

```html
<link rel="icon" href="/app-icon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
```

Jangan menambahkan unsur lambang ITS.
