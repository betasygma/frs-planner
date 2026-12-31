export type TermType = "GASAL" | "GENAP";

export interface Period {
  year: number;
  type: TermType;
}

/** `year` adalah tahun awal akademik: Genap 2026 berlangsung pada 2027. */
export function periodLabel(year: number, type: TermType): string {
  return `${type === "GASAL" ? "Gasal" : "Genap"} ${year}/${year + 1}`;
}

export function periodKey({ year, type }: Period): string {
  return `${year}:${type}`;
}

const toIndex = ({ year, type }: Period) => year * 2 + (type === "GENAP" ? 1 : 0);
const fromIndex = (index: number): Period => ({ year: Math.floor(index / 2), type: index % 2 ? "GENAP" : "GASAL" });

/** Semua periode dari `from` sampai `to`, terbaru lebih dulu. Kosong bila `from` sesudah `to`. */
export function listPeriods(from: Period, to: Period): Period[] {
  const count = Math.max(0, toIndex(to) - toIndex(from) + 1);
  return Array.from({ length: count }, (_, offset) => fromIndex(toIndex(to) - offset));
}

/** Perkiraan periode pengambilan: semester ganjil = Gasal, genap = Genap. */
export function suggestPeriod(courseSemester: number, entry: Period, active: Period): Period | null {
  const type: TermType = courseSemester % 2 === 1 ? "GASAL" : "GENAP";
  let year = entry.year + Math.floor((courseSemester - 1) / 2);
  if (entry.type === "GENAP" && type === "GASAL") year += 1;
  let index = toIndex({ year, type });
  // Mata kuliah yang diambil lebih awal: mundur ke periode sejenis terakhir.
  while (index > toIndex(active)) index -= 2;
  return index >= toIndex(entry) ? fromIndex(index) : null;
}
