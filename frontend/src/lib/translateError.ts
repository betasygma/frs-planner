// Satu-satunya tempat pesan server (bahasa Inggris) diubah menjadi teks untuk pengguna.
// Tambah pesan baru di backend berarti tambah barisnya di sini; yang terlewat jatuh ke cadangan per status.

const EXACT: Record<string, string> = {
  "Course not found": "Mata kuliah tidak ditemukan.",
  "Grade not found": "Nilai tidak ditemukan.",
  "Grade period is before the entry period": "Periode nilai tidak boleh sebelum periode masuk Anda.",
  "Grade period is after the active period": "Periode nilai tidak boleh melewati periode aktif.",
  "Term not found": "Periode tidak ditemukan.",
  "Offering not found": "Kelas tidak ditemukan.",
  "Lecturer not found": "Dosen tidak ditemukan.",
  "Scheme not found": "Skema tidak ditemukan.",
  "Scheme item not found": "Kelas tidak ada di skema ini.",
  "Thread not found": "Diskusi tidak ditemukan.",
  "Comment not found": "Komentar tidak ditemukan.",
  "Reply target not found": "Komentar yang dibalas tidak ditemukan.",
  "Attachment not found": "Lampiran tidak ditemukan.",
  "One attempt is allowed per course per term": "Nilai untuk mata kuliah dan periode tersebut sudah tercatat.",
  "Email already registered": "Email tersebut sudah terdaftar.",
  "Invalid or expired verification token": "Tautan verifikasi tidak valid atau sudah kedaluwarsa.",
  "Invalid email or password": "Email atau kata sandi tidak valid.",
  "Email has not been verified": "Email belum diverifikasi. Buka tautan verifikasi dari email Anda.",
  "No unpublished schedule changes": "Tidak ada perubahan jadwal yang belum dipublikasikan.",
  "CSV must include a header and at least one row": "CSV harus berisi baris judul dan minimal satu baris data.",
  "CSV file is required": "Pilih berkas CSV.",
  "Only CSV files are accepted": "Hanya berkas CSV yang diterima.",
  "No active term": "Belum ada periode aktif.",
  "Class already exists": "Kelas tersebut sudah ada.",
  "End time must be after start time": "Jam selesai harus setelah jam mulai.",
  "Another class (possibly a deleted one) already uses this slot":
    "Slot ini sudah dipakai kelas lain (mungkin kelas yang sudah dihapus).",
  "Maximum 3 files per comment": "Maksimal tiga lampiran untuk setiap komentar.",
  "Invalid attachment type": "Jenis berkas tidak didukung.",
  "File signature does not match its type": "Isi berkas tidak sesuai dengan jenisnya.",
  "Unknown lecturer sets cannot create threads": "Diskusi tidak bisa dibuat untuk kelas tanpa dosen.",
  "Unknown lecturer": "Dosen tidak dikenal.",
  "Unknown lecturer set": "Susunan dosen tidak dikenal.",
  "Comment cannot be edited": "Komentar ini tidak dapat diubah.",
  "Scheme name already exists for this term": "Nama skema sudah digunakan untuk periode ini.",
  "Offering belongs to another term": "Kelas berasal dari periode yang berbeda.",
  "Course is already mastered": "Mata kuliah ini sudah dikuasai.",
  "Schemes of an inactive period are read only": "Skema periode yang tidak aktif hanya bisa dilihat.",
  "Course is not eligible": "Mata kuliah ini belum memenuhi syarat.",
  "Course code already exists": "Kode mata kuliah sudah dipakai.",
  "This course name is used by eligibility rules": "Nama mata kuliah ini dipakai aturan kelayakan, jadi tidak bisa diubah.",
  "Prerequisites would form a cycle": "Prasyarat akan membentuk lingkaran.",
  "Course code or alias already exists": "Kode atau alias mata kuliah sudah dipakai.",
  "Lecturer code already exists": "Kode dosen sudah dipakai.",
  "Term already exists": "Periode itu sudah ada.",
  "Active term cannot be deleted": "Periode aktif tidak bisa dihapus.",
  "Only program IF is accepted": "Hanya program IF yang diterima.",
  "Invalid day or time range": "Hari atau rentang jam tidak valid.",
  "Class was deleted; recreate it through offering CRUD": "Kelas sudah dihapus. Buat lagi lewat tab Kelas.",
  "Change class times through offering CRUD, not CSV import": "Ubah jam kelas lewat tab Kelas, bukan impor CSV.",
  "email must be a valid ITS student email": "Gunakan email mahasiswa ITS yang valid.",
  "startTime must be HH:MM": "Jam mulai harus berformat HH:MM.",
  "endTime must be HH:MM": "Jam selesai harus berformat HH:MM.",
};

const PATTERNS: [RegExp, (match: string) => string][] = [
  [/^Clashes with (.+)$/, (name) => `Jadwal bentrok dengan ${name}.`],
  [/^Add the prerequisite to this scheme first: (.+)$/, (names) => `Tambahkan dulu prasyaratnya ke skema ini: ${names}.`],
  [/^Two classes of (.+) are not allowed$/, (name) => `${name} sudah memiliki kelas lain dalam skema.`],
  [/^Total SKS exceeds the (\d+) SKS limit$/, (limit) => `Total SKS melebihi batas ${limit} SKS.`],
  [/^Course is not eligible: (.+)$/s, (reasons) => `Belum bisa diambil. ${reasons}`],
  [/^Course is a prerequisite of: (.+)$/, (codes) => `Mata kuliah ini masih menjadi prasyarat: ${codes}.`],
  [/^Unknown lecturer code: (.+)$/, (codes) => `Kode dosen tidak dikenal: ${codes}.`],
  [/^Unknown course code: (.+)$/, (codes) => `Kode mata kuliah tidak dikenal: ${codes}.`],
  [/^Unknown course alias: (.+)$/, (alias) => `Alias mata kuliah tidak dikenal: ${alias}.`],
  [/^CSV missing required column: (.+)$/, (column) => `Kolom wajib tidak ada di CSV: ${column}.`],
];

const BY_STATUS: Record<number, string> = {
  400: "Data yang dikirim tidak valid. Periksa kembali isian.",
  401: "Sesi berakhir. Silakan masuk lagi.",
  403: "Anda tidak memiliki izin untuk tindakan ini.",
  404: "Data tidak ditemukan.",
  409: "Perubahan bertentangan dengan data yang ada.",
  413: "Ukuran berkas melebihi batas.",
  422: "Data tidak dapat diproses.",
  429: "Terlalu banyak permintaan. Coba lagi sebentar.",
};

/** Menerjemahkan satu pesan yang dikenal; null bila tidak dikenal. */
export function translateMessage(message: string): string | null {
  if (Object.hasOwn(EXACT, message)) return EXACT[message];
  for (const [pattern, render] of PATTERNS) {
    const match = pattern.exec(message);
    if (match) return render(match[1]);
  }
  return null;
}

/** Array adalah pesan validasi isian dari server. */
export function translateError(message: string | string[] | undefined, status: number): string {
  const messages = Array.isArray(message) ? message : message ? [message] : [];
  const translated = messages.map(translateMessage).filter((item): item is string => item !== null);
  if (translated.length > 0) return [...new Set(translated)].join(" ");
  return BY_STATUS[status] ?? (status >= 500
    ? "Server sedang bermasalah. Coba lagi nanti."
    : `Permintaan gagal (${status}).`);
}
