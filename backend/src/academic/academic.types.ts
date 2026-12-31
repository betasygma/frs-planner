import { Grade, Religion, TermType } from "@prisma/client";

export interface AttemptInput {
  courseId: string;
  courseSks: number;
  grade: Grade;
  year: number;
  term: TermType;
  isDepartmental: boolean;
  courseName: string;
  courseCode: string;
  courseSemester: number;
  minSemester: number;
  maxSemester: number | null;
  minSks: number;
  minDeptSks: number;
  religion: Religion | null;
}

export interface AcademicSummary {
  ips: number;
  ipk: number;
  earnedSks: number;
  currentSemester: number;
  sksLimit: number;
  activeTerm: { id: string; year: number; type: TermType } | null;
  entryPeriod: { year: number; type: TermType } | null;
  /** Jumlah nilai di luar periode masuk sampai periode aktif. */
  invalidPeriodCount: number;
}

export interface LockedReason {
  code: string;
  message: string;
  /** Diisi untuk alasan PREREQUISITE. */
  courseId?: string;
}
