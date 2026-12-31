import { periodLabel } from "../../lib/period";
export interface Term {
  id: string;
  year: number;
  type: "GASAL" | "GENAP";
  isActive: boolean;
}

export const DAYS = ["SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU"] as const;

export function termLabel(term: Term): string {
  return `${periodLabel(term.year, term.type)}${term.isActive ? " (aktif)" : ""}`;
}

export function formatTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}
