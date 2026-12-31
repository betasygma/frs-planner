import { AttemptInput } from "./academic.types";
import {
  calculateCurrentSemester,
  calculateSksLimit,
  calculateWeightedAverage,
  compareTerm,
  departmentSks,
  earnedSks,
  getEligibilityReasons,
  isFailed,
  isMastered,
  isPassed,
  isWeak,
  latestAttempts,
  prerequisiteAttempts,
  periodIssue,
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

  it("accepts a prerequisite passed in the active term", () => {
    const reasons = prerequisiteAttempts(
      [attempt({ courseId: "prereq", year: 2026, term: "GASAL", grade: "A" })],
      ["prereq"],
      2026,
      "GASAL",
    );

    expect(reasons).toEqual([]);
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

  it("classifies grades and calculates weighted averages", () => {
    expect(isPassed("C")).toBe(true);
    expect(isPassed("D")).toBe(false);
    expect(isMastered("B")).toBe(true);
    expect(isMastered("BC")).toBe(false);
    expect(isWeak("BC")).toBe(true);
    expect(isWeak("B")).toBe(false);
    expect(isFailed("E")).toBe(true);
    expect(isFailed("C")).toBe(false);
    expect(calculateWeightedAverage([])).toBe(0);
    expect(calculateWeightedAverage([
      attempt({ grade: "A", courseSks: 3 }),
      attempt({ grade: "B", courseSks: 1, courseId: "course-2" }),
    ])).toBe(3.75);
  });

  it("orders terms and calculates semester transitions", () => {
    expect(compareTerm(2025, "GASAL", 2025, "GENAP")).toBeLessThan(0);
    expect(compareTerm(2026, "GASAL", 2025, "GENAP")).toBeGreaterThan(0);
    expect(calculateCurrentSemester(2024, "GASAL", 2024, "GENAP")).toBe(2);
    expect(calculateCurrentSemester(2024, "GENAP", 2025, "GASAL")).toBe(2);
  });

  it("uses the first-two-semester and no-IPS limit defaults", () => {
    expect(calculateSksLimit(1, 1)).toBe(20);
    expect(calculateSksLimit(3, null)).toBe(20);
  });

  it("uses latest attempts for passed and departmental credits", () => {
    const attempts = [
      attempt({ courseId: "course-1", grade: "A", year: 2024, courseSks: 4 }),
      attempt({ courseId: "course-1", grade: "D", year: 2025, courseSks: 4 }),
      attempt({ courseId: "course-2", grade: "B", year: 2025, courseSks: 3, isDepartmental: false }),
    ];

    expect(latestAttempts(attempts)).toHaveLength(2);
    expect(earnedSks(attempts)).toBe(3);
    expect(departmentSks(attempts)).toBe(0);
  });

  it("returns eligibility reasons for mastered courses, capstone, and TA gates", () => {
    const mastered = attempt({ courseId: "mastered", grade: "B" });
    const reasons = getEligibilityReasons(
      attempt({ courseId: "mastered" }),
      [mastered],
      ["missing-prerequisite"],
      "ISLAM",
      2026,
      "GASAL",
      5,
      90,
      100,
    );
    const capstone = getEligibilityReasons(
      attempt({ courseName: "Proyek Puncak" }),
      [],
      [],
      "ISLAM",
      2026,
      "GASAL",
      5,
      90,
      100,
    );
    const thesis = getEligibilityReasons(
      attempt({ courseName: "Tugas Akhir" }),
      [],
      [],
      "ISLAM",
      2026,
      "GASAL",
      8,
      120,
      120,
    );

    expect(reasons.map((reason) => reason.code)).toEqual(
      expect.arrayContaining(["ALREADY_MASTERED", "PREREQUISITE"]),
    );
    expect(capstone.map((reason) => reason.code)).toContain("SEMESTER_GATE");
    expect(thesis.map((reason) => reason.code)).toContain("PROPOSAL_GATE");
  });

  it("does not block a matching religion or eligible gate course", () => {
    const reasons = getEligibilityReasons(
      attempt({ courseName: "Magang" }),
      [],
      [],
      "ISLAM",
      2026,
      "GASAL",
      6,
      90,
      90,
    );
    const religionReasons = getEligibilityReasons(
      attempt({ courseName: "Agama Islam", religion: "ISLAM" }),
      [],
      [],
      "ISLAM",
      2026,
      "GASAL",
      6,
      90,
      90,
    );

    expect(reasons).toEqual([]);
    expect(religionReasons).toEqual([]);
  });
});

describe("Grade period rules", () => {
  const entry = { year: 2024, type: "GENAP" as const };
  const active = { year: 2026, type: "GASAL" as const };

  it("allows the entry and active periods and rejects anything outside", () => {
    expect(periodIssue(2024, "GENAP", entry, active)).toBeNull();
    expect(periodIssue(2026, "GASAL", entry, active)).toBeNull();
    expect(periodIssue(2024, "GASAL", entry, active)).toBe("BEFORE_ENTRY");
    expect(periodIssue(2026, "GENAP", entry, active)).toBe("AFTER_ACTIVE");
    expect(periodIssue(2090, "GASAL", null, null)).toBeNull();
  });

  it("does not count a prerequisite from a later period or with grade D", () => {
    const attempt = (year: number, grade: "C" | "D") =>
      ({ courseId: "prereq", grade, year, term: "GASAL" }) as never;

    expect(prerequisiteAttempts([attempt(2027, "C")], ["prereq"], 2026, "GASAL")).toEqual(["prereq"]);
    expect(prerequisiteAttempts([attempt(2025, "D")], ["prereq"], 2026, "GASAL")).toEqual(["prereq"]);
  });

  it("never returns a negative semester", () => {
    expect(calculateCurrentSemester(2028, "GASAL", 2026, "GASAL")).toBe(0);
  });
});
