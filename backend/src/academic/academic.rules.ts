import { Grade, Religion, TermType } from "@prisma/client";
import { AttemptInput, LockedReason } from "./academic.types";

export const GRADE_POINTS: Record<Grade, number> = {
  A: 4,
  AB: 3.5,
  B: 3,
  BC: 2.5,
  C: 2,
  D: 1,
  E: 0,
};

export function isPassed(grade: Grade): boolean {
  return grade === "A" || grade === "AB" || grade === "B" || grade === "BC" || grade === "C";
}

export function isMastered(grade: Grade): boolean {
  return grade === "A" || grade === "AB" || grade === "B";
}

export function isWeak(grade: Grade): boolean {
  return grade === "C" || grade === "BC";
}

export function isFailed(grade: Grade): boolean {
  return grade === "D" || grade === "E";
}

export function compareTerm(firstYear: number, firstTerm: TermType, secondYear: number, secondTerm: TermType): number {
  if (firstYear !== secondYear) return firstYear - secondYear;
  return (firstTerm === "GASAL" ? 1 : 2) - (secondTerm === "GASAL" ? 1 : 2);
}

export function calculateWeightedAverage(attempts: AttemptInput[]): number {
  const totalSks = attempts.reduce((sum, attempt) => sum + attempt.courseSks, 0);
  if (totalSks === 0) return 0;
  return attempts.reduce((sum, attempt) => sum + attempt.courseSks * GRADE_POINTS[attempt.grade], 0) / totalSks;
}

export function calculateCurrentSemester(
  entryYear: number,
  entryTerm: TermType,
  activeYear: number,
  activeTerm: TermType,
): number {
  const entryIndex = (entryTerm === "GASAL" ? 1 : 2);
  const activeIndex = (activeTerm === "GASAL" ? 1 : 2);
  // 0 berarti periode masuk belum dimulai.
  return Math.max(0, (activeYear - entryYear) * 2 + (activeIndex - entryIndex) + 1);
}

export interface Period {
  year: number;
  type: TermType;
}

export type PeriodIssue = "BEFORE_ENTRY" | "AFTER_ACTIVE";

/** Nilai sah hanya dari periode masuk sampai periode aktif. Batas yang tidak diketahui dilewati. */
export function periodIssue(
  year: number,
  term: TermType,
  entry: Period | null,
  active: Period | null,
): PeriodIssue | null {
  if (entry && compareTerm(year, term, entry.year, entry.type) < 0) return "BEFORE_ENTRY";
  if (active && compareTerm(year, term, active.year, active.type) > 0) return "AFTER_ACTIVE";
  return null;
}

export function calculateSksLimit(currentSemester: number, latestIps: number | null): number {
  if (currentSemester <= 2) return 20;
  if (latestIps === null) return 20;
  if (latestIps < 2.5) return 18;
  if (latestIps < 3) return 20;
  if (latestIps < 3.5) return 22;
  return 24;
}

export function latestAttempts(attempts: AttemptInput[]): AttemptInput[] {
  const latest = new Map<string, AttemptInput>();
  for (const attempt of attempts) {
    const existing = latest.get(attempt.courseId);
    if (!existing || compareTerm(attempt.year, attempt.term, existing.year, existing.term) > 0) {
      latest.set(attempt.courseId, attempt);
    }
  }
  return [...latest.values()];
}

export function earnedSks(attempts: AttemptInput[]): number {
  return latestAttempts(attempts)
    .filter((attempt) => isPassed(attempt.grade))
    .reduce((sum, attempt) => sum + attempt.courseSks, 0);
}

export function departmentSks(attempts: AttemptInput[]): number {
  return latestAttempts(attempts)
    .filter((attempt) => attempt.isDepartmental && isPassed(attempt.grade))
    .reduce((sum, attempt) => sum + attempt.courseSks, 0);
}

export function prerequisiteAttempts(
  attempts: AttemptInput[],
  prerequisiteIds: string[],
  activeYear: number,
  activeTerm: TermType,
): string[] {
  return prerequisiteIds.filter((prerequisiteId) => {
    const passed = attempts.filter(
      (attempt) =>
        attempt.courseId === prerequisiteId &&
        isPassed(attempt.grade) &&
        compareTerm(attempt.year, attempt.term, activeYear, activeTerm) <= 0,
    );
    return passed.length === 0;
  });
}

export function getEligibilityReasons(
  course: AttemptInput,
  attempts: AttemptInput[],
  prerequisiteIds: string[],
  religion: Religion | null,
  activeYear: number,
  activeTerm: TermType,
  currentSemester: number,
  earned: number,
  departmental: number,
  courseNames?: Map<string, string>,
): LockedReason[] {
  const reasons: LockedReason[] = [];
  const latest = latestAttempts(attempts).find((attempt) => attempt.courseId === course.courseId);
  if (latest && isMastered(latest.grade)) {
    reasons.push({ code: "ALREADY_MASTERED", message: "Mata kuliah sudah dikuasai dengan nilai B atau lebih tinggi." });
  }

  for (const prereqId of prerequisiteAttempts(attempts, prerequisiteIds, activeYear, activeTerm)) {
    const prerequisite = attempts.find((attempt) => attempt.courseId === prereqId);
    const name = courseNames?.get(prereqId) ?? prerequisite?.courseName ?? "Mata kuliah prasyarat";
    reasons.push({ code: "PREREQUISITE", message: `${name} belum lulus sampai periode aktif.`, courseId: prereqId });
  }

  if (course.courseName === "Kerja Praktik" || course.courseName === "Magang") {
    if (currentSemester < 6) reasons.push({ code: "SEMESTER_GATE", message: "Minimal semester 6." });
    if (earned < 90) reasons.push({ code: "SKS_GATE", message: "Minimal 90 SKS lulus." });
  }
  if (course.courseName === "Proyek Puncak") {
    if (currentSemester !== 6 && currentSemester !== 7) {
      reasons.push({ code: "SEMESTER_GATE", message: "Hanya tersedia pada semester 6 atau 7." });
    }
  }
  if (course.courseName === "Proposal Tugas Akhir") {
    if (currentSemester < 6) reasons.push({ code: "SEMESTER_GATE", message: "Minimal semester 6." });
    if (departmental < 100) reasons.push({ code: "DEPARTMENTAL_SKS_GATE", message: "Minimal 100 SKS keminatan." });
  }
  if (course.courseName === "Tugas Akhir") {
    const proposalPassed = attempts.some(
      (attempt) =>
        attempt.courseName === "Proposal Tugas Akhir" &&
        isPassed(attempt.grade) &&
        compareTerm(attempt.year, attempt.term, activeYear, activeTerm) < 0,
    );
    if (!proposalPassed) reasons.push({ code: "PROPOSAL_GATE", message: "Proposal Tugas Akhir harus lulus pada periode sebelumnya." });
  }
  if (course.religion && course.religion !== religion) {
    reasons.push({ code: "RELIGION", message: "Mata kuliah agama tidak sesuai agama mahasiswa." });
  }

  return reasons;
}
