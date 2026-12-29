import { ApiRequestError } from "../api/client";

export function schemeErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    if (error.statusCode === 409) {
      if (error.message.includes("Clashes with")) {
        return `Jadwal bentrok dengan ${error.message.replace("Clashes with ", "")}.`;
      }
      if (error.message.includes("Two classes")) {
        return "Mata kuliah ini sudah memiliki kelas lain dalam skema.";
      }
      if (error.message.includes("Scheme name already exists")) {
        return "Nama skema sudah digunakan untuk semester ini.";
      }
      return "Perubahan bertentangan dengan data skema.";
    }
    if (error.statusCode === 422) {
      const limit = error.message.match(/(\d+)\s*SKS/);
      if (error.message.includes("Total SKS exceeds")) {
        return `Total SKS melebihi batas ${limit?.[1] ?? ""} SKS.`.trim();
      }
      if (error.message.includes("Course is already mastered")) {
        return "Mata kuliah ini sudah dikuasai.";
      }
      if (error.message.startsWith("Course is not eligible: ")) {
        return `Belum bisa diambil. ${error.message.replace("Course is not eligible: ", "")}`;
      }
      if (error.message.includes("Course is not eligible")) {
        return "Mata kuliah ini belum memenuhi syarat untuk skema.";
      }
      if (error.message.includes("another term")) {
        return "Kelas berasal dari semester akademik yang berbeda.";
      }
      return "Kelas tidak dapat ditambahkan ke skema ini.";
    }
    if (error.statusCode === 403) return "Anda tidak memiliki izin untuk mengubah skema ini.";
    if (error.statusCode === 404) return "Skema atau kelas tidak ditemukan.";
  }
  return error instanceof Error ? `${fallback} ${error.message}` : fallback;
}
