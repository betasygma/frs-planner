import { AttemptInput } from "./academic.types";
import {
  calculateSksLimit,
  getEligibilityReasons,
  prerequisiteAttempts,
} from "./academic.rules";

function attempt(overrides: Partial<AttemptInput>): AttemptInput {
  return {
    courseId: "course-1",
    courseSks: 3,
    grade: "C",
    year: 2025,
    term: "GASAL",
    isDepartmental: true,
    courseName: "Matakuliah",
    courseCode: "IF0001",
    courseSemester: 3,
    minSemester: 0,
    maxSemester: null,
    minSks: 0,
    minDeptSks: 0,
    religion: null,
    ...overrides,
  };
}

describe("Academic rules", () => {
  it("uses exact SKS limit boundaries", () => {
    expect(calculateSksLimit(3, 2.49)).toBe(18);
    expect(calculateSksLimit(3, 2.5)).toBe(20);
    expect(calculateSksLimit(3, 3)).toBe(22);
    expect(calculateSksLimit(3, 3.5)).toBe(24);
  });

  it("rejects prerequisites taken in the active term", () => {
    const reasons = prerequisiteAttempts(
      [attempt({ courseId: "prereq", year: 2026, term: "GASAL", grade: "A" })],
      ["prereq"],
      2026,
      "GASAL",
    );

    expect(reasons).toEqual(["prereq"]);
  });

  it("passes a prerequisite completed in an earlier term", () => {
    const reasons = prerequisiteAttempts(
      [attempt({ courseId: "prereq", year: 2025, term: "GENAP", grade: "C" })],
      ["prereq"],
      2026,
      "GASAL",
    );

    expect(reasons).toEqual([]);
  });

  it("applies internship and earned-SKS gates", () => {
    const reasons = getEligibilityReasons(
      attempt({ courseName: "Kerja Praktik", courseSks: 4 }),
      [],
      [],
      "ISLAM",
      2026,
      "GASAL",
      5,
      89,
      89,
    );

    expect(reasons.map((reason) => reason.code)).toEqual(
      expect.arrayContaining(["SEMESTER_GATE", "SKS_GATE"]),
    );
  });

  it("applies proposal departmental-SKS and religion gates", () => {
    const proposalReasons = getEligibilityReasons(
      attempt({ courseName: "Proposal Tugas Akhir" }),
      [],
      [],
      "ISLAM",
      2026,
      "GASAL",
      6,
      100,
      99,
    );
    const religionReasons = getEligibilityReasons(
      attempt({ courseName: "Agama Kristen", religion: "KRISTEN" }),
      [],
      [],
      "ISLAM",
      2026,
      "GASAL",
      6,
      100,
      100,
    );

    expect(proposalReasons.map((reason) => reason.code)).toContain("DEPARTMENTAL_SKS_GATE");
    expect(religionReasons.map((reason) => reason.code)).toContain("RELIGION");
  });
});
