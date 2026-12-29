# Audit `features.md` terhadap kode

Basis: commit `9b05894`. Metode: pembacaan kode backend dan frontend. Test backend **tidak** dijalankan (mesin Prisma tidak bisa diunduh di lingkungan audit). "Sesuai" berarti logikanya ada di kode, bukan sudah diuji.

**Pembaruan (Tahap 3):** B1 sampai B5 sudah diperbaiki, dan tombol "Diskusi" kini meminta konfirmasi. Tabel di bawah menggambarkan kondisi saat audit. Test unit lolos (107); e2e belum dijalankan.

**Pembaruan (Tahap 4):** G3 dan G5 sudah dikerjakan.

## Ringkasan

| Fitur | Prioritas | Status | Catatan |
| --- | --- | --- | --- |
| F1 Autentikasi | P0 | Sesuai | |
| F2 Nilai dan status akademik | P0 | Sesuai | |
| F3 Kelayakan dan peta studi | P0 | Sebagian | B2, B5, G4 |
| F4 Jadwal | P0 | Sebagian | G1 |
| F5 Skema | P0 | Sebagian | B1 |
| F6 Diskusi | P0 | Sebagian | B3, B4, G2 |
| F7 Lampiran | P1 | Sesuai | |
| F8 Data admin | P0 CRUD, P2 impor | Sebagian; impor ada | G3, G5 |
| F9 Publikasi dan email | P1 | Sesuai | Langganan berlaku global, bukan per term. |
| Aturan umum (pagination) | | Sebagian | G6 |
| Testing, cakupan 90% | P0 | Belum diverifikasi | Jalankan `pnpm test:cov`. |

## Bug: perilaku menyimpang dari aturan

| ID | Aturan | Yang terjadi | Lokasi | Bukti | Arah perbaikan |
| --- | --- | --- | --- | --- | --- |
| B1 | F5: tolak bentrok dan sebut kelas yang bentrok | Pesan menyebut kelas yang **sedang ditambahkan**. Fungsi mengembalikan anggota kedua pasangan, dan kelas baru ada di akhir daftar. Jika skema sudah bentrok, pasangan lama yang dilaporkan. | `scheme.rules.ts` `findClash`, `scheme.service.ts` `addItem` | Dijalankan: tambah "Algoritma" saat ada "Basis Data", yang disebut "Algoritma". | Di `addItem`, bandingkan kelas baru dengan yang sudah ada dan kembalikan yang lama. |
| B2 | F2, F3: status mengikuti percobaan terakhir | Status Gagal, Lulus lemah, dan Belum diambil selalu ditimpa menjadi Bisa diambil atau Terkunci. UI yang menyiapkan status itu tidak pernah menampilkannya. | `academic.service.ts` `getStudyMap` | Kode | Pisahkan status nilai dari kelayakan. Hati-hati: filter "dapat diambil" dan `addItem` bergantung pada `status`. |
| B3 | F6: pengguna lain hanya melihat "disembunyikan oleh admin" | Alasan penyembunyian (`hiddenReason`) tetap dikirim ke semua pengguna lewat API. UI hanya menyembunyikannya di layar. | `discussion.service.ts` `getThread` | Kode | Kirim alasan hanya ke admin dan penulis. |
| B4 | F6: satu utas per mata kuliah dan kumpulan dosen | Daftar diskusi tidak menampilkan dosen, sehingga utas kelas paralel dengan mata kuliah sama tidak bisa dibedakan. | `findThreads`, `DiscussionsPage.tsx` | Kode | Sertakan nama dosen di respons dan kartu. |
| B5 | F3: alasan terkunci ditampilkan | Beberapa prasyarat menghasilkan kode `PREREQUISITE` yang sama, sedangkan kode itu dipakai sebagai key React. | `StudyMapPage.tsx` | Kode | Gabungkan kode dan pesan sebagai key. |

## Fitur yang belum ada

| ID | Aturan | Kekurangan | Butuh backend |
| --- | --- | --- | --- |
| G1 | F4 | Filter term, program, mata kuliah, dosen, bahasa di UI. Daftar pilihan mata kuliah dan dosen juga belum punya endpoint. | Sebagian |
| G2 | F6 | Panel samping diskusi dengan komponen yang sama dengan halaman utas. | Tidak |
| G3 | F8 (P0) | CRUD term, mata kuliah, prasyarat, alias, dosen. | Ya |
| G4 | F3 | Prasyarat di kartu peta studi (sekarang hanya di panel detail). | Tidak |
| G5 | F8 | Pilihan cepat slot waktu standar di form kelas. | Tidak |
| G6 | Aturan umum | `/grades`, `/schemes`, `/admin/terms`, `/admin/changes` mengembalikan array tanpa `page`, `limit`, `meta`. | Ya |

## Perlu keputusan

- F6: utas dibuat saat mahasiswa memilih membuatnya. Sekarang tombol "Diskusi" langsung membuat utas tanpa konfirmasi, sehingga daftar bisa terisi utas kosong.
- F3: prasyarat dianggap lulus bila pernah lulus, walaupun percobaan terakhir gagal. F2 menyebut percobaan terakhir menentukan status.
