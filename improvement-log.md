# Improvement Log: UI/UX FRS Planner

Versi: 0.27 (Tahap 12: validasi ulang skema)
Basis: commit `be57f98`
Acuan desain: `docs/ui-spec.md` versi 3.1 dan `docs/brand-guidelines.md`. `features.md` mengikat sebagai batas minimum.

## Mulai di sini (serah terima ke sesi baru)

**Proyek.** FRS Planner, <https://github.com/betasygma/frs-planner>. NestJS, Prisma, PostgreSQL di `backend/`; React 19, Vite, Tailwind 4 di `frontend/`. Aturan produk: `docs/features.md`. Spec UI: `docs/ui-spec.md` versi 3.1.

**Posisi.** Tahap 1 sampai 11 selesai dan lolos uji (149 test unit, 14 e2e, uji manual). Tahap 12 selesai di kode (157 test unit); e2e dan uji manual menunggu pemilik. **Berikutnya: Tahap 13.** T3 baru diperlukan di Tahap 19. A13 dan A17 menunggu sumber resmi; data yang ada dipakai dulu.

**Cara kerja yang diminta pemilik.**

- Jawaban berbahasa Indonesia; tantang asumsi yang lemah sebelum setuju.
- Satu tahap per patch: berkas `.patch` untuk `git am`, `improvement-log.md` yang diperbarui, dan panduan uji terminal (PowerShell) serta manual web.
- Ambil `main` terbaru sebelum bekerja. Pemilik kadang mengubah sendiri (contoh: ZIP dikecualikan dari lampiran). Jangan kembalikan perubahannya.
- Jangan membuat patch bila diminta analisis atau rencana saja.
- Alat pemilik: chat web Claude dan Copilot di VS Code.

**Verifikasi tiap tahap.** `pnpm build`, `pnpm test:cov`, `pnpm test:e2e` (dijalankan pemilik bila lingkungan asisten tidak bisa). Tata letak di 375, 768, 1024, 1440px.

**Catatan lingkungan asisten.** Engine Prisma tidak bisa diunduh: `prisma generate` berjalan dengan `PRISMA_SCHEMA_ENGINE_BINARY` dan `PRISMA_QUERY_ENGINE_LIBRARY` menunjuk berkas tiruan; e2e tidak bisa dijalankan. Uji browser memakai `vite preview` dan Playwright dengan API tiruan. Rute Peta Studi: `/academic/study-map`.

## Keputusan 0.22 (menggantikan yang bertentangan di bawah)

| ID | Keputusan |
| --- | --- |
| K5 | Deadline sekitar pertengahan Februari 2027; code freeze sekitar 31 Januari 2027. |
| K6 | Gaya mendekati web ITS tanpa logo atau nama ITS/myITS. Primer `#0168FA`, font Roboto, "Bisa diambil" ungu. Mengganti teal, oranye, dan Plus Jakarta Sans (D8). Mode gelap ditunda (menutup T4). |
| K7 | 375x740: 2 kartu utuh (header dan filter maks. 200px, kartu maks. 250px; direvisi setelah `docs/ui-audit.md`). Tombol tampak 40px, area sentuh 44px. |
| K8 | Sidebar mulai 1024px; di bawahnya menu hamburger, tanpa bilah bawah (menutup T2). |
| K9 | Tahap 11 menandai nilai berperiode salah ("Periksa periode") tanpa mengubah data. |
| K10 | "Suka" dan Home menjadi fitur tambahan di Tahap 19 (menutup T1). |
| K11 | Uji alur cari kelas, tambah ke skema, cek bentrok dengan 3 mahasiswa sebelum Tahap 14. |

A1 terkonfirmasi: nilai yang diubah menjadi "2025 Genap" langsung membuka mata kuliah yang berprasyarat ML atau PPL. Penyebabnya data yang tercatat pada periode salah akibat label.

Urutan skill (dokumen saja): `brand` (selesai), `design` (selesai), `ui-ux-pro-max` (selesai, `docs/ui-audit.md`), `design-system` (selesai, `docs/design-tokens.md`).

## Keputusan final (versi 0.20)

| ID | Topik | Keputusan |
| --- | --- | --- |
| K1 | Periode nilai | Hanya sampai periode aktif. Tidak ada batas "+2 semester": semester MK di kurikulum bukan waktu pengambilan. Nilai lulus sampai periode aktif memenuhi prasyarat (ubah F2/F3). |
| K2 | Semester sebelum masuk | Tulis "Belum mulai", bukan 0 atau negatif. |
| K3 | Ambil bersama prasyarat | Cukup dicentang mahasiswa sebagai "izin dosen wali", ditandai di skema. |
| K4 | Ambang prasyarat | Minimal C. D dan E tidak lulus. Kolom `min_grade` di CSV tetap diabaikan. |
| D1 | Urutan | Logika (11 sampai 13) sebelum tampilan. |
| D2 | Data lama | Nilai dengan tahun salah diperbaiki manual, tanpa migrasi otomatis. |
| D3 | Komponen | Pakai pustaka headless `@headlessui/react` (Combobox, Listbox, Menu, Dialog, Checkbox) dan ikon `lucide-react`. Ini mengubah aturan lama "tanpa dependency baru": combobox buatan sendiri mahal dirawat dan mudah gagal di keyboard serta ponsel. |
| D4 | Diskusi | Pola media sosial yang minimalis: tanpa kartu dan tanpa garis pemisah (pemisahan lewat jarak dan indentasi balasan), "Balas" berupa teks, aksi lain di menu ⋯, kotak tulis ringkas menempel di bawah, ada "Suka". |
| D5 | Home | Halaman baru dengan hero sapaan, info akun, dan publikasi di bagian bawah hero. |
| D6 | Ukuran berhasil | Di 375x740 terlihat minimal 2 kartu kelas dan 3 komentar pendek. |
| D7 | Tipografi | Susun ulang skala dari awal (lihat bawah). |
| D8 | Gaya | Ikuti rekomendasi `ui-ux-pro-max`: minimalis/Swiss, teal dengan aksen oranye, Plus Jakarta Sans. Menggantikan keputusan `system-ui` dan warna biru. |

## Arah desain

Keluaran `ui-ux-pro-max` (variance 2, motion 2, density 7): gaya Minimalism & Swiss; primer `#0D9488`, sekunder `#14B8A6`, aksen `#EA580C`, latar `#F0FDFA`, teks `#134E4A`, muted `#475569`, border `#99F6E4`, destruktif `#DC2626`.

Penyesuaian wajib:

| Masalah | Penyesuaian |
| --- | --- |
| Teks putih di `#0D9488` hanya 3,74:1 | Tombol dan tautan memakai teal `#0F766E` (5,47:1). |
| Teks putih di `#EA580C` hanya 3,56:1 | Aksen hanya untuk hiasan, atau teksnya hitam. |
| Border `#99F6E4` 1,26:1 | Cukup untuk hiasan; batas input perlu lebih gelap (minimal 3:1). |
| Teal dan oranye berbenturan dengan warna status | "Dikuasai", "Bisa diambil", "Lemah", "Terkunci" tetap dibedakan dengan label dan ikon, bukan warna saja. |
| Google Fonts = permintaan pihak ketiga | Host sendiri lewat `@fontsource-variable/plus-jakarta-sans`. |

Skala tipografi usulan (ponsel / desktop):

| Peran | Ukuran |
| --- | --- |
| Keterangan, badge | 12px |
| Teks pendukung | 13px |
| Teks isi | 14px |
| Judul kartu | 15px / 16px |
| Judul bagian | 16px / 18px |
| Judul halaman | 20px / 24px |
| Input dan select | 16px / 14px (16px di ponsel mencegah zoom iOS) |

Teks isi 14px lebih kecil dari saran dasar 16px; ini pilihan sadar, jadi uji keterbacaan di perangkat asli. Target sentuh tetap minimal 44px, kontras teks 4,5:1, tanpa emoji sebagai ikon, hormati `prefers-reduced-motion`.

Temuan tampilan yang sudah diverifikasi: preflight Tailwind tidak dimuat; font masih Arial; judul kartu jadwal `h2` sekitar 24px; `Card` memakai `p-6` termasuk tiap komentar; sampai 4 tombol berbingkai per komentar; Jadwal memakai 8 select bawaan.

Keluhan pengguna yang dicoba: susah mencari opsi; terlalu sering menggulir karena jarak dan font besar; tata letak Diskusi seperti web lama.

## Tahapan 11 sampai 19

| Tahap | Isi | Sumber | Selesai bila |
| --- | --- | --- | --- |
| 11 | Label "Gasal 2026/2027"; nilai hanya dari periode masuk sampai aktif; prasyarat menghitung periode aktif; "Belum mulai"; Gasal/Genap terisi otomatis dari kolom `semester` | A1, A2, A3, A8, R1 | Kasus ML, PPL, dan Simulasi terbuka dengan data yang benar; isian manual tidak ditimpa; `features.md` diperbarui |
| 12 | Skema divalidasi ulang; periode lama hanya baca; ambil bersama prasyarat | A4, A5, R3 | Skema yang jadi tak layak atau lewat SKS ditandai; menghapus prasyarat menandai turunannya |
| 13 | Seed aman; rahasia wajib; alias Topik Khusus; moderasi; pesan nama skema | A6, A7, A12, A14, A16 | Seed dua kali tidak mengubah data admin; start gagal tanpa rahasia |
| 14 | Fondasi tampilan: preflight, font, warna, skala, spacing, kartu, tombol, ikon; perbarui `ui-spec.md` | P2-1, P2-2, P2-4, P2-5, D7, D8 | Screenshot sebelum dan sesudah semua halaman; kontras dan target sentuh lolos |
| 15 | Combobox, listbox, checkbox modern; pencarian MK saat tambah nilai; filter diringkas menjadi chip aktif dan panel; pencarian di Nilai dan Peta Studi | R2, D3 | Semua bisa dipakai lewat keyboard; pencarian Nilai dilakukan di server karena berhalaman |
| 16 | Tata letak Diskusi baru, tanpa "Suka" | D4, D6 | 3 komentar pendek terlihat di 375x740 |
| 17 | Sidebar dan menu, skip link, judul tab, form daftar, label hari | K8, P2-3, P2-6, P2-7 | Semua alur bisa dipakai lewat keyboard |
| 18 | Ketahanan publikasi, impor, token, pendaftaran | A9, A10, A11, A15 | Test untuk kegagalan sebagian |
| 19 | Fitur tambahan: Home, lalu "Suka" (tabel, migrasi, endpoint, `features.md` F6) | D4, D5, K10 | Home menjadi halaman awal; satu pengguna satu suka per komentar |

A13 (verifikasi 8 kode MK ke kurikulum) dan A17 (data kelas semester 1) adalah pekerjaan data oleh pemilik. A18 (test) dicicil di tiap tahap.

### Rancangan Home

| Bagian | Isi | Data |
| --- | --- | --- |
| Hero | Sapaan, nama, NRP, angkatan, periode aktif | `GET /auth/me` perlu ditambah `nrp`, `entryYear`, `entryTerm` |
| Ringkasan | Semester, batas SKS, SKS lulus, IPK | `GET /academic/summary` |
| Bawah hero | 3 publikasi jadwal terbaru periode aktif | **Endpoint baru** `GET /publications`; saat ini hanya admin yang punya akses publikasi |
| Di bawahnya | Skema periode aktif dengan status bentrok atau kedaluwarsa | `GET /schemes` |
| Jalan pintas | Jadwal, Peta Studi, Nilai | – |

Tidak dimasukkan: seluruh Peta Studi, umpan diskusi, dan grafik (butuh endpoint baru atau datanya terlalu sedikit). Admin tidak memerlukan hero akademik.

## Pertanyaan terbuka (beserta saran)

| ID | Tahap | Pertanyaan | Saran |
| --- | --- | --- | --- |
| T1 | 16 | Hanya "Suka", atau beberapa reaksi? | Hanya "Suka": satu tabel, satu tombol. |
| T2 | 17 | Navigasi ponsel: menu seperti sekarang atau bilah bawah? | Bilah bawah: Home, Jadwal, Skema, Diskusi, Lainnya (Nilai, Peta Studi). Maksimal 5. |
| T3 | 17 | Publikasi di Home tampil untuk semua mahasiswa? | Ya, sebagai pengumuman; tanpa daftar penerima. |
| T4 | 14 | Mode gelap? | Tidak sekarang; siapkan token warna agar mudah ditambah. |

## Tujuan dan ukuran berhasil

Mahasiswa dapat menyusun skema FRS di ponsel tanpa kehilangan posisi, isian, atau sesi.

Target di lebar 375px:

| Alur | Sekarang | Target |
| --- | --- | --- |
| Buka Jadwal, lihat kelas pertama | Kartu mulai di 869px (tinggi layar uji 740px) | Terlihat tanpa menggulir |
| Tambah kelas dari kartu bawah | Notifikasi di luar layar | Notifikasi terlihat, posisi tetap |
| Ubah nilai di bagian bawah | Halaman lompat ke atas | Posisi tetap |
| Aksi setelah 15 menit | Dilempar ke halaman Masuk | Sesi diperbarui tanpa terasa |
| Lihat detail di Peta Studi | Panel di 5634px dari 6053px | Terlihat langsung setelah dipilih |

## Temuan

Bukti: **B** = diuji di Chromium 375px dengan API tiruan. **K** = dari pembacaan kode, belum diuji.

### P0: pengguna kehilangan pekerjaan atau konteks

| ID | Temuan | Bukti | Perbaikan | Selesai bila |
| --- | --- | --- | --- | --- |
| P0-1 | Token akses berlaku 15 menit (`auth.service.ts`), sedangkan `client.ts` tidak mencoba refresh saat 401. Pengguna dikeluarkan dan isian form atau komentar hilang. | B (401 tiruan), K (durasi) | Saat 401: refresh satu kali, ulangi permintaan. Panggilan refresh dipakai bersama karena token sekali pakai. | Komentar terkirim setelah token kedaluwarsa. Refresh gagal tetap menuju Masuk. |
| P0-2 | Setelah simpan atau hapus, seluruh halaman diganti spinner. Di Nilai posisi gulir 1625px menjadi 0. Skema dan Diskusi memakai pola yang sama. | B (Nilai), K (lainnya) | Spinner penuh hanya saat muat pertama. Muat ulang berikutnya mempertahankan isi. | Posisi gulir tidak berubah setelah aksi. |
| P0-3 | Di Jadwal, notifikasi sukses muncul di atas halaman dan tidak terlihat saat digulir. | B | Toast melayang (fixed). Sukses hilang sendiri sekitar 5 detik. Error tetap tampil sampai ditutup. | Terlihat dari posisi gulir mana pun dan tidak menutupi tombol. |
| P0-4 | Klik latar modal langsung menutupnya, sehingga isian form nilai atau kelas hilang. | B | Modal berisi form tidak ditutup lewat klik latar. | Isian bertahan setelah klik di luar. |

### P1: alur utama sulit dipakai

| ID | Temuan | Bukti | Perbaikan | Selesai bila |
| --- | --- | --- | --- | --- |
| P1-1 | Kartu langganan email dan filter mendorong daftar kelas keluar layar pertama. | B | Ponsel: pencarian tetap tampil, filter lain dilipat dengan jumlah filter aktif. Langganan dipindah ke bawah daftar. Tambah "Reset filter". | Kelas pertama terlihat di 375x740. |
| P1-2 | Setiap huruf di pencarian mengirim permintaan (9 huruf, 9 permintaan) dan daftar berganti spinner. | B | Jeda 300ms, hasil lama tetap tampil. Berlaku juga di Diskusi dan Admin. | Mengetik tanpa henti menghasilkan 1 permintaan. |
| P1-3 | Filter dan halaman tidak disimpan di URL, sehingga hilang setelah kembali dari Diskusi. | K | Simpan di query string. | Tombol kembali memulihkan filter dan halaman. |
| P1-4 | "Diskusi" tombol utama, "Tambah ke skema" tombol sekunder. | K | Tukar hierarkinya. | Satu tombol utama per kartu: Tambah ke skema. |
| P1-5 | Grid mingguan Skema 900px di layar 293px. | B | Di bawah 1024px: daftar per hari ke bawah. Grid mulai 1024px. | Tidak ada gulir samping di 375 dan 768px. |
| P1-6 | Detail Peta Studi berada di bawah seluruh daftar. | B | Di bawah 1024px: tampilkan di Modal yang sudah ada. Tambah nama mata kuliah di samping kode prasyarat. | Detail terlihat tanpa menggulir; fokus kembali ke kartu saat ditutup. |
| P1-7 | Tabel Nilai 450px di wadah 341px. | B | Di bawah 640px: satu kartu per nilai. | Nilai, SKS, dan aksi terlihat tanpa gulir samping. |
| P1-8 | Sebagian pesan error server berbahasa Inggris dan diteruskan apa adanya, misalnya "Class already exists". | K | Petakan pesan di frontend, dengan cadangan berbahasa Indonesia. | Tidak ada teks Inggris pada skenario gagal yang diuji. |

### P2: fondasi, aksesibilitas, konsistensi

| ID | Temuan | Bukti | Perbaikan |
| --- | --- | --- | --- |
| P2-1 | Preflight Tailwind tidak dimuat: tombol Masuk `outset 2px`, heading bermargin bawaan. | B | Muat preflight, lalu periksa daftar risiko di bawah. |
| P2-2 | Input berteks 14px dan setinggi 38px. Safari iOS memperbesar layar saat fokus pada input di bawah 16px. Tombol Menu 38px. | B (ukuran), zoom iOS belum diuji | Teks 16px di ponsel, tinggi minimal 44px. |
| P2-3 | Tidak ada skip link; judul tab sama di semua halaman. | K | Tambah skip link dan judul per halaman. |
| P2-4 | Judul tab "Study Path Planner", header "FRS Planner". | B | Pakai "Nama halaman · FRS Planner". `docs/project-overview.md` memakai kedua nama, jadi pilih satu. |
| P2-5 | "Dikuasai" dan "Bisa diambil" sama-sama hijau. Warna relasi prasyarat memakai hijau dan amber yang juga berarti status. | K | Ikuti tabel warna status di spec ("Bisa diambil" jadi biru), beri legenda, relasi ditandai label dan garis tepi tanpa hijau atau amber. |
| P2-6 | Daftar: aturan sandi baru muncul setelah gagal; alasan meminta agama tidak dijelaskan; form tetap aktif setelah berhasil. | K | Teks bantu sandi dan agama ("menentukan mata kuliah agama"). Ganti form dengan pesan sukses. Fokus ke isian pertama yang salah. |
| P2-7 | Admin menampilkan hari sebagai `SENIN`. | K | Pakai label "Senin". |

Risiko preflight (P2-1):

- Daftar di tab Publikasi kehilangan bullet.
- Heading tanpa kelas ukuran mengecil menjadi ukuran teks biasa.
- Tautan di Masuk dan Daftar hanya bergaris bawah saat hover. Buat selalu bergaris bawah.
- Jarak antar-elemen berubah di semua halaman, jadi perlu screenshot sebelum dan sesudah.

## Keputusan desain

> Untuk font, warna, tipografi, dan dependency, bagian "Keputusan final (versi 0.20)" menggantikan yang di sini.

Aturan desain ada di `docs/ui-spec.md` versi 2. Perubahan dari versi 1:

| Perubahan | Alasan |
| --- | --- |
| Font ditetapkan `system-ui` | Tanpa permintaan ke pihak ketiga. |
| Ukuran teks, target sentuh, dan kontras diberi angka | Versi 1 tidak bisa diuji. |
| Aturan muat ulang, pencarian, URL, dan sesi ditambahkan | P0-1, P0-2, P1-2, P1-3 |
| Toast hanya untuk sukses, melayang; modal form tidak ditutup lewat latar | P0-3, P0-4 |
| Perilaku ponsel ditulis per layar | P1-1, P1-5 sampai P1-7 |
| Badge mendapat tone `info` | P2-5 |
| Filter bahasa di Jadwal | Ada di `features.md` F4 dan sudah didukung API. |
| Tab Moderasi dihapus dari spec | Moderasi sudah dilakukan di halaman utas. Ini menyesuaikan spec dengan kode. |

Warna aksen dan netral tidak diubah: tidak ada temuan yang menuntutnya. Tanpa dependency baru. API dan backend hanya diubah untuk G3 dan G1 (endpoint pilihan filter).

## Selisih dengan `features.md`

Wajib dipenuhi. Hasil audit penuh (bug B1 sampai B5, kekurangan G1 sampai G6) ada di `docs/features-audit.md`.

| ID | `features.md` meminta | Kondisi sekarang |
| --- | --- | --- |
| G1 | F4: filter term, program, mata kuliah, dosen, bahasa | Terpenuhi (Tahap 6). Filter program hanya berisi `IF` karena semua kelas disimpan sebagai IF. |
| G2 | F6: panel samping diskusi | Terpenuhi (Tahap 7), dibuka dari Jadwal. |
| G3 | F8 (P0): CRUD term, mata kuliah, prasyarat, alias, dosen | Endpoint admin hanya untuk baca term dan CRUD serta impor kelas. |

## Audit logika (versi 0.19)

Basis: commit `38a3419`. Bukti: **T** = dijalankan, **K** = dibaca dari kode atau data.

### Kritis dan tinggi

| ID | Masalah | Bukti | Saran perbaikan |
| --- | --- | --- | --- |
| A1 | Tahun periode disimpan sebagai tahun awal akademik ("2026 Genap" = Feb-Jul 2027), tetapi ditampilkan seperti tahun kalender. Nilai Feb-Jul 2026 yang diisi "2026 Genap" dibaca sebagai periode sesudah Gasal 2026, sehingga prasyarat tetap terkunci. Ini dugaan penyebab kasus Pembelajaran Mesin dan Perancangan Perangkat Lunak. | T (aturan), K (dugaan pada data pengguna) | Tampilkan "Gasal 2026/2027" dan "Genap 2026/2027" di semua layar, ringkasan perubahan, dan form. Penyimpanan tetap. Koreksi nilai lama yang tahunnya salah. |
| A2 | Prasyarat hanya dihitung dari periode sebelum periode aktif (sesuai F3), sedangkan status "Dikuasai", IPK, dan SKS lulus menghitung semua periode. Tampilannya bertentangan. | T | Keputusan K1. Ubah `features.md` F3 bersamaan. |
| A3 | Nilai menerima tahun 2000-2100: sebelum masuk atau jauh di depan. Nilai masa depan menjadi percobaan terakhir dan mengubah IPK. | T | Tolak periode sebelum periode masuk; batasi periode depan sesuai K1. |
| A4 | Skema tidak divalidasi ulang. Setelah nilai diubah, batas SKS turun, atau SKS mata kuliah diubah admin, status tetap "Tidak bentrok" walau kelas tidak layak atau SKS lewat batas. | K | Hitung kelayakan dan total SKS saat membaca skema; tandai dengan alasan, jangan hapus otomatis. |
| A5 | Skema periode lain masih bisa diisi; kelayakan dan batas SKS memakai periode aktif. | K | Skema periode non-aktif hanya bisa dibaca, atau tolak penambahan. |
| A6 | Seed: mengaktifkan 2026 Gasal tanpa menonaktifkan periode lain (bisa dua periode aktif), menimpa mata kuliah, nama dosen, dan akun admin, serta memunculkan lagi prasyarat yang sudah dihapus. | K | Seed hanya mengisi yang belum ada; aktifkan periode hanya bila belum ada yang aktif. |
| A7 | Bila env kosong, JWT memakai rahasia bawaan yang ada di repo, dan seed memakai sandi admin bawaan. | K | Gagal start bila rahasia kosong; wajibkan `ADMIN_PASSWORD`. |
| A8 | Semester bisa nol atau negatif (angkatan 2028 pada 2026 Gasal = -3). | T | Batasi minimal 0 dan tampilkan "Belum mulai". |

### Sedang

| ID | Masalah | Bukti | Saran perbaikan |
| --- | --- | --- | --- |
| A9 | Publikasi tidak atomik; dua klik bersamaan bisa membuat publikasi ganda; perubahan ditandai terbit walau email gagal. | K | Tandai perubahan dalam transaksi bersyarat; catat penerima yang gagal dan sediakan kirim ulang. |
| A10 | Langganan bersifat global, sedangkan F9 meminta per periode. | K | Simpan langganan per periode, atau ubah spec. |
| A11 | Impor CSV tidak atomik. Jam mulai yang berubah membuat kelas duplikat. Ruang, nama kelas, dan bahasa tidak divalidasi. Pratinjau bisa berbeda dari hasil bila ada baris ganda. | K | Transaksi tunggal, validasi per baris, peringatan bila kelas yang sama muncul di jam lain. |
| A12 | Seed membuang 8 alias "Topik Khusus" karena koreksi nama "T.K." tidak cocok. Impor alias itu akan gagal. | T | Ganti awalan "Topik Khusus" menjadi "T.K." sebelum mencocokkan; log alias yang dilewati. |
| A13 | 21 kode mata kuliah tidak cocok dengan kolom semester: 13 UG dan 8 lainnya (EE234101, EK234201, EK234501, ER234301, ER234402, ER234403, ER234503, ER234505). | T | Kolom `semester` jadi acuan; verifikasi 8 kode itu ke kurikulum resmi. |
| A14 | Komentar dan lampiran tidak disimpan atomik; penulis bisa menghapus komentar yang disembunyikan admin (bukti moderasi hilang); komentar tersembunyi masih bisa dibalas. | K | Bersihkan bila gagal; larang hapus dan balas untuk komentar tersembunyi. |

### Rendah

| ID | Masalah | Bukti | Saran perbaikan |
| --- | --- | --- | --- |
| A15 | Rotasi refresh token tidak atomik; register dan verifikasi tanpa pembatas laju; email verifikasi gagal membuat akun tersangkut. | K | Cabut token dengan update bersyarat; tambah throttle; kirim ulang verifikasi. |
| A16 | Buat dan ganti nama skema melaporkan "nama sudah digunakan" untuk error apa pun. | K | Tangkap hanya error unik (P2002). |
| A17 | Semua mata kuliah semester 1 tidak punya kelas pada jadwal Gasal; Peta Studi tetap menulis "Bisa diulang". | K | Lengkapi data; beri pesan "Belum ada kelas". |
| A18 | Frontend tanpa test otomatis; cabang `publication.service.ts` baru 44% teruji. | T | Test untuk penerjemah error dan publikasi. |

### Permintaan fitur

| ID | Permintaan | Catatan rancangan |
| --- | --- | --- |
| R1 | Periode terisi otomatis saat tambah nilai | Pakai kolom `semester` (ganjil = Gasal), bukan mengurai kode. Tahun diisi dari angkatan dan semester. Tetap bisa diubah, dan isian manual tidak ditimpa. |
| R2 | Cari kode atau nama mata kuliah saat tambah nilai | Combobox dengan pencarian, bisa dipakai lewat keyboard. |
| R3 | Ambil mata kuliah bersama prasyaratnya | Melanggar F3, jadi perlu persetujuan eksplisit per kelas ("izin dosen wali"). Prasyarat harus layak dan ada di skema yang sama. Bila prasyarat dihapus, turunannya ditandai. |

K1 sampai K4 sudah diputuskan; lihat "Keputusan final".

## Di luar cakupan

Butuh backend atau keputusan produk: kirim ulang email verifikasi, lupa sandi, perpanjangan durasi token.

## Rencana bertahap

Urutan mengikuti dampak. Bila waktu terbatas, berhenti setelah tahap 3.

| Tahap | Cakupan | Temuan | Status |
| --- | --- | --- | --- |
| 0 | Persetujuan spec | | Selesai |
| 1 | Sesi, muat ulang, toast | P0-1, P0-2, P0-3 | Selesai; uji token 30 detik sudah dilakukan |
| 2 | Audit `features.md` | | Selesai |
| 3 | Bug aturan bisnis, dengan test | B1 sampai B5 | Selesai |
| 4a | CRUD mata kuliah, prasyarat, alias | G3 (sebagian) | Selesai di kode |
| 4b | CRUD dosen dan term, slot waktu standar | G3 (sisa), G5 | Selesai; uji manual hapus dosen lolos |
| 5 | Modal | P0-4 | Selesai |
| 6 | Jadwal dan seluruh filter | P1-1 sampai P1-4, G1 | Selesai; unit, e2e, dan uji manual lolos |
| 7 | Panel samping diskusi | G2 | Selesai; unit, e2e, dan uji manual lolos |
| 8 | Skema, Peta Studi, Nilai di ponsel | P1-5 sampai P1-7, G4 | Selesai; uji manual lolos |
| 9 | Pagination endpoint | G6 | Selesai; unit, e2e, dan uji manual lolos |
| 10 | Pesan error | P1-8 | Selesai; unit, e2e, dan uji manual lolos |
| 11 sampai 19 | Lihat "Tahapan 11 sampai 19" | Audit 0.19 dan P2 | Berikutnya: 11 |

Halaman utas sudah diaudit di 375px (Tahap 7). Daftar Diskusi dan halaman Admin belum; audit dulu sebelum menambah pekerjaan visual di sana.

## Verifikasi tiap tahap

- `pnpm` build frontend berhasil.
- Kriteria "Selesai bila" diuji di 375px; tata letak dicek di 768 dan 1440px.
- Screenshot sebelum dan sesudah.
- Alur keyboard: fokus terlihat, modal mengembalikan fokus. Kontras teks minimal 4,5:1.
- Tahap 1 diuji dengan backend asli, termasuk dua tab terbuka bersamaan.

## Keterbatasan audit

- API ditiru, data contoh (48 mata kuliah, 12 nilai). Backend asli tidak dijalankan.
- Belum diuji di perangkat fisik, Safari, atau pembaca layar.
- Belum ada masukan dari mahasiswa. Uji 3 sampai 5 orang pada alur "cari kelas, tambah ke skema, cek bentrok" sebelum tahap 4.
- Build baseline berhasil dengan dependensi yang dipasang lewat npm, bukan lockfile pnpm.

## Riwayat dan saran commit

### 0.28: perbaikan uji Tahap 12

- Kartu Jadwal kini menandai "Belum bisa diambil" (dengan alasan) dan "Sudah dikuasai". Sebelumnya kelas tersebut tidak bisa dibedakan.
- Menunggu uji manual 1 sampai 7.

```bash
git commit -m "fix: show course eligibility on schedule cards"
```

### 0.27: Tahap 12

- Skema periode aktif divalidasi ulang saat dibaca (kelayakan, batas SKS); status "Perlu ditinjau" dengan alasan per kelas.
- Skema periode tidak aktif hanya baca, tetapi boleh dihapus pemiliknya.
- Ambil bersama prasyarat lewat centang "izin dosen wali" (migrasi `SchemeItem.advisorApproved`). Prasyarat harus di skema yang sama dan layak sendiri, jadi tidak berantai.
- Batasan: izin tidak diverifikasi; setelah nilai periode aktif diisi, skema periode itu bisa ditandai "sudah dikuasai" sampai admin mengganti periode aktif.

```bash
git commit -m "feat: revalidate schemes and allow taking prerequisites together"
```

### 0.26: Tahap 11

- Label "Gasal 2026/2027"; nilai hanya dari periode masuk sampai aktif (422); prasyarat menghitung periode aktif; "Belum mulai"; tanda "Periksa periode".
- Form nilai: input tahun dan jenis diganti satu pilihan Periode, diisi otomatis dari semester mata kuliah.
- Batasan yang diketahui:
  - "Periksa periode" tidak menangkap nilai salah periode yang masih di dalam rentang.
  - Nilai bertanda tetap dihitung di IPK, SKS lulus, dan status "Dikuasai", tetapi yang sesudah periode aktif tidak memenuhi prasyarat.
  - Prasyarat menghitung periode aktif (K1), sedangkan IPS, batas SKS, dan syarat Tugas Akhir hanya periode sebelumnya.

```bash
git commit -m "feat: validate grade periods and show academic year labels"
```

### 0.25: Design tokens

- `docs/design-tokens.md`: token Tailwind 4 dan status komponen untuk Tahap 14.
- Perencanaan selesai. Berikutnya: Tahap 11.

```bash
git commit -m "docs: add design tokens and component states"
```

### 0.24: Audit UI

- `docs/ui-audit.md`: temuan U1 sampai U11; anggaran kartu direvisi.

```bash
git commit -m "docs: add UI audit for schedule, schemes, and discussions"
```

### 0.23: Ikon aplikasi

- `docs/assets/app-icon.svg` dan `apple-touch-icon.png`; dipasang ke frontend di Tahap 14.

```bash
git commit -m "docs: add app icon and favicon assets"
```

### 0.22: Grilling dan brand

- `docs/brand-guidelines.md` baru; `docs/ui-spec.md` versi 3.1; `docs/features.md` "Planned changes" disesuaikan.
- Tidak ada perubahan kode.

```bash
git commit -m "docs: add brand guidelines and record grilling decisions"
```

### 0.21: Dokumen

- `docs/ui-spec.md` versi 3.0 mengikuti keputusan D3 sampai D8.
- `docs/features.md` mendapat bagian "Planned changes"; aturan yang berlaku tidak diubah.
- `docs/architecture.md` dan `docs/database-schema.md` disesuaikan dengan kode (endpoint, pagination, hapus lunak).
- Tidak ada perubahan kode.

```bash
git commit -m "docs: record audit, decisions, and stages 11 to 18"
```

### 0.18: Tahap 10

- P1-8: pesan server diterjemahkan di satu tempat (`frontend/src/lib/translateError.ts`). Pesan yang tidak dikenal jatuh ke cadangan bahasa Indonesia per status, sehingga teks Inggris tidak diteruskan. Gagal jaringan juga diterjemahkan. API tetap berbahasa Inggris.
- Istilah "Term" di layar menjadi "Periode" ("Semester" tetap untuk semester kurikulum). Alasan kelayakan dan email verifikasi ikut diubah.
- Di luar kendali aplikasi: tombol "Choose Files" dan balon validasi bawaan mengikuti bahasa browser. Nama kolom CSV tetap.

```bash
git commit -m "fix(ui): show Indonesian error messages and use Periode for term"
```

### 0.17: Tahap 9

- G6: `GET /grades`, `/schemes`, `/admin/terms`, `/admin/changes` menerima `page` dan `limit` (bawaan 20, maksimum 100) dan mengembalikan `{ data, meta }`. Ini mengubah bentuk respons: frontend dan backend harus diperbarui bersamaan.
- Nilai, Skema, dan Publikasi punya kontrol halaman. Pilihan term Admin dan pilihan skema di Jadwal mengambil semua halaman.
- Publikasi menampilkan jumlah seluruh perubahan, sesuai yang dikirim.

```bash
git commit -m "feat(api): paginate grades, schemes, terms, and schedule changes"
```

### 0.16: Tahap 8

- P1-5: di bawah 1024px jadwal Skema berupa daftar per hari (hari kosong disembunyikan); grid lima kolom mulai 1024px.
- P1-6: di bawah 1024px detail Peta Studi tampil di Modal; dari 1024px panel samping menempel. Prasyarat dan mata kuliah yang dibuka menampilkan kode dan nama.
- G4: kartu Peta Studi menampilkan kode prasyarat.
- P1-7: di bawah 640px setiap nilai berupa kartu. Ringkasan akademik dua kolom.
- Build frontend lolos; tidak ada perubahan backend. Chromium dengan API tiruan: tidak ada gulir samping di 375, 768, 1024, 1440px; posisi gulir dan fokus kembali setelah Modal ditutup.

```bash
git commit -m "feat(ui): make schemes, study map, and grades usable on phones"
```

### 0.15: ZIP dan DOCX

- ZIP dikecualikan dari lampiran (keputusan pemilik). Uji manual Tahap 7 dan lampiran lolos; 13 test e2e lolos.
- Perbaikan: perubahan itu juga membuat DOCX, XLSX, PPTX, ODT, ODS, dan ODP ditolak server. Penanda isi wadah sekarang dicek, sehingga ZIP biasa yang diganti nama tetap ditolak.

```bash
git commit -m "fix(discussion): accept DOCX, XLSX, PPTX, and OpenDocument again"
```

### 0.14: Pratinjau dan jenis lampiran

- Gambar tampil langsung di komentar, bisa diperbesar dan diunduh. PDF dan dokumen tetap unduh saja.
- Jenis baru (maks. 5 MB): DOC, DOCX, XLS, XLSX, PPT, PPTX, ODT, ODS, ODP, MD, TXT, CSV. `features.md` F7 diperbarui.
- Server menentukan jenis dari ekstensi dan memeriksa isinya; audio, video, SVG, dan format bermakro ditolak.
- Risiko yang diterima: DOC/XLS/PPT lama bisa memuat makro.
- Perbaikan: nama berkas non-ASCII atau berkutip tidak lagi merusak header unduhan.
- Berikutnya sesudah Tahap 8: hapus satu lampiran dari komentar terkirim.

```bash
git commit -m "feat(discussion): preview images and allow document attachments"
```

### 0.13: Lampiran

- Tahap 7 diverifikasi dengan backend asli: 127 test unit, 13 test e2e, dan uji manual lolos.
- Memilih berkas lagi sekarang menambah lampiran, bukan mengganti. Pilihan yang melanggar batas ditolak dan lampiran lama tetap ada.
- Belum dikerjakan: mengubah lampiran pada komentar yang sudah terkirim. `features.md` F6 dan F7 tidak memintanya; butuh perubahan API dan penyimpanan berkas.

```bash
git commit -m "fix(discussion): keep earlier files when adding attachments"
```

### 0.12: Tahap 7

- Isi utas dipindah ke `ThreadView`, dipakai halaman `/discussions/:id` dan panel samping (F6).
- Di Jadwal, "Diskusi" membuka panel: 32rem di kanan, layar penuh di bawah 768px. URL memuat `?diskusi=<id>`; tombol kembali menutup panel.
- Panel bersifat modal: halaman di belakangnya terlihat tetapi tidak bisa dipakai sebelum panel ditutup.
- Draf komentar, balasan, lampiran, dan editan disimpan di memori per pengguna dan utas. Hilang bila halaman dimuat ulang.
- Temuan audit diperbaiki: teks panjang dan nama lampiran menimbulkan gulir samping (925px di layar 375px).
- Build frontend lolos; tidak ada perubahan backend. Chromium dengan API tiruan: Back, Escape (termasuk di dialog hapus), draf, dan fokus sesuai.

```bash
git commit -m "feat(discussion): open threads in a side panel"
```

### 0.11: Mengulang mata kuliah

- Tahap 6 diverifikasi dengan backend asli: 127 test unit, 13 test e2e, dan uji manual web lolos.
- Laporan: mata kuliah bernilai D/E/BC/C tidak muncul di Jadwal. Aturan kelayakan sudah benar; kelasnya yang tidak ada di term aktif.
- Patch pesan "Belum ada kelas untuk diulang" di Peta Studi tidak diterapkan; kode masih menulis "Bisa diulang".
- Terbuka (data): `data/schedule-gasal-2026.csv` tidak memuat satu pun kelas mata kuliah semester 1, padahal semester ganjil. Perlu jadwal resmi.
- Terbuka (belum terulang): nilai akun admin kembali kosong setelah restart. Tidak ditemukan kode yang menghapusnya.

```bash
git commit -m "fix(ui): explain when a repeatable course has no class this term"
```

### 0.10: Tahap 6

- P1-1: di bawah 768px pencarian tetap tampil, filter lain dilipat dengan jumlah filter aktif, ada "Reset filter", langganan email pindah ke bawah daftar.
- P1-2: jeda 300ms di Jadwal, Diskusi, dan tab Kelas Admin (Mata kuliah dan Dosen sudah punya). Hasil lama tetap tampil.
- P1-3: pencarian, filter, dan halaman disimpan di URL. Riwayat diganti (`replace`), jadi tombol kembali tidak menelusuri tiap filter atau halaman. Tautan menu "Jadwal" membuka tanpa filter.
- P1-4: "Tambah ke skema" tombol utama, "Diskusi" sekunder.
- G1: filter term, program, mata kuliah, dosen, bahasa. Endpoint baru `GET /offerings/filters?term=`.
- Perbaikan: term yang tidak dikenal atau diarsipkan, atau tanpa term aktif, sekarang menghasilkan daftar kosong (sebelumnya kelas dari semua term). Filter dosen menerima id persis.
- Margin teks di halaman Jadwal dirapatkan; preflight dikerjakan di Tahap 14.
- Test unit 127 lolos, cakupan statement 94,08%. Build frontend dan type check backend lolos. e2e belum dijalankan.
- Chromium dengan API tiruan: di 375x740 kartu pertama mulai di 411px dan tombol utama berakhir di 624px; 9 huruf menghasilkan 1 permintaan; tidak ada gulir samping di 375, 768, 1024, 1440px.

```bash
git commit -m "feat(schedule): add all filters, URL state, and search debounce"
```

### 0.9: Tahap 5

- Modal yang berisi isian tidak tertutup saat latar diklik. Modal tanpa isian (pilih skema, konfirmasi) tetap bisa.
- Tombol Tutup dan Escape tetap menutup dan membuang isian.

```bash
git commit -m "fix(ui): keep form modals open on backdrop click"
```

### 0.8: Tahap 4b

- Dosen: hapus permanen bila tidak dipakai. Bila dipakai, dilepas dari kelas term aktif (tercatat sebagai perubahan); riwayat lama dan diskusi tetap. Impor CSV mengaktifkan kembali dosen arsip.
- Term: term aktif tidak bisa dihapus; term yang sudah punya kelas, skema, atau publikasi diarsipkan. Ada aksi mengganti term aktif.
- Form kelas punya pilihan slot waktu standar.
- Butuh migrasi `20261229010000_term_lecturer_soft_delete` di database utama dan test.
- Test unit 125 lolos, cakupan statement 94,16%; SQL migrasi diuji di PostgreSQL. e2e belum dijalankan.

```bash
git commit -m "feat(admin): manage lecturers and terms"
```

### 0.7: Tahap 4a

Aturan hapus mata kuliah:

| Dipakai oleh | Hasil |
| --- | --- |
| Tidak ada | Dihapus permanen. |
| Kelas, skema, atau diskusi | Hilang dari daftar dan pilihan; kelas dihapus lunak, skema ditandai, perubahan masuk publikasi. |
| Riwayat nilai | Hapus permanen ditolak: diarsipkan. Nilai, IPK, dan SKS tetap; kelas dihapus seperti di atas. |
| Prasyarat mata kuliah lain | Ditolak sampai prasyarat itu dilepas. |

- Mata kuliah arsip yang sudah pernah dinilai tetap muncul di pilihan nilai untuk semua mahasiswa (tidak di jadwal, skema, atau peta studi).
- Membuat mata kuliah dengan kode arsip mengaktifkannya kembali.
- Nama lima mata kuliah bersyarat khusus tidak bisa diubah.
- D/E tidak bisa diulang bila prasyaratnya belum tercatat lulus (aturan F3). Alasan sekarang tampil di skema dan peta studi.
- Butuh migrasi: `20261229000000_course_soft_delete`.
- Test unit 117 lolos; SQL migrasi diuji di PostgreSQL. e2e belum dijalankan.

```bash
git commit -m "feat(admin): manage courses and archive graded ones"
```

### 0.6: Tahap 3

- B1: pesan bentrok menyebut kelas yang sudah ada di skema. Skema yang sudah bentrok tidak lagi menolak kelas baru yang tidak menabrak apa pun.
- B2: status Gagal dan Lulus lemah dipertahankan; kelayakan dikirim sebagai `eligible`.
- B3: alasan penyembunyian hanya dikirim ke admin dan penulis.
- B4: daftar diskusi menampilkan dosen.
- B5: key alasan terkunci dibuat unik.
- Tombol "Diskusi" meminta konfirmasi sebelum membuat utas (`GET /threads/lookup`).
- Test unit: 22 suite, 107 test lolos; cakupan statement 94,22%. Test e2e belum dijalankan.

```bash
git commit -m "fix: correct clash, study status, hidden reason and thread list"
```

### 0.5: Audit `features.md`

Tidak ada perubahan kode.

```bash
git commit -m "docs: audit features.md against the code"
```

### 0.4: Tahap 1

```bash
git commit -m "fix(ui): refresh expired sessions and keep page state on reload"
```

### 0.3: Spec UI versi 2

- `docs/ui-spec.md` ditulis ulang dan log diselaraskan dengannya.
- Selisih dengan `features.md` dicatat (G1 sampai G3).
- Belum ada kode yang diubah pada versi ini.

```bash
git add docs/ui-spec.md improvement-log.md
git commit -m "docs: revise UI spec and update improvement log to 0.3"
```

### 0.2: Audit dan prioritas ulang

```bash
git add improvement-log.md
git commit -m "docs: add prioritized UI/UX improvement plan"
```