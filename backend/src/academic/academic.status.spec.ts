import { AcademicService } from "./academic.service";

const course = (id: string, prerequisites: string[] = []) => ({
  id, code: id, name: id, sks: 3, semester: 1, type: "CORE", isDepartmental: true,
  minSemester: 0, maxSemester: null, minSks: 0, minDeptSks: 0, religion: null,
  prerequisites: prerequisites.map((prereqId) => ({ prereqId })), prerequisiteFor: [], offerings: [],
});
const attempt = (courseId: string, grade: string) => ({
  courseId, grade, year: 2025, term: "GASAL", course: course(courseId),
});

describe("AcademicService study map status", () => {
  it("keeps the latest attempt status and reports eligibility separately", async () => {
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ entryYear: 2025, entryTerm: "GASAL", religion: null }) },
      term: { findFirst: jest.fn().mockResolvedValue({ id: "t", year: 2026, type: "GASAL" }) },
      gradeRecord: { findMany: jest.fn().mockResolvedValue([attempt("weak", "C"), attempt("failed", "E"), attempt("done", "A")]) },
      course: {
        findMany: jest.fn().mockResolvedValue([
          course("weak"), course("failed", ["new"]), course("done"), course("new"), course("locked", ["new"]),
        ]),
      },
    };
    const { data } = await new AcademicService(prisma as never).getStudyMap("u");
    const result = Object.fromEntries(data.map((item) => [item.id, [item.status, item.eligible]]));

    expect(result).toEqual({
      weak: ["WEAK", true],
      failed: ["FAILED", false],
      done: ["PASSED", false],
      new: ["ELIGIBLE", true],
      locked: ["LOCKED", false],
    });
  });
});

describe("AcademicService retake and archived courses", () => {
  const run = async (courses: object[], grades: object[]) => {
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue(null) },
      term: { findFirst: jest.fn().mockResolvedValue({ id: "t", year: 2026, type: "GASAL" }) },
      gradeRecord: { findMany: jest.fn().mockResolvedValue(grades) },
      course: { findMany: jest.fn().mockResolvedValue(courses) },
    };
    return (await new AcademicService(prisma as never).getStudyMap("u")).data;
  };

  it("lets a failed course be retaken when its prerequisite was passed", async () => {
    const data = await run([course("base"), course("next", ["base"])], [attempt("base", "B"), attempt("next", "E")]);
    expect(data[1]).toMatchObject({ status: "FAILED", eligible: true });
  });

  it("offers an archived course for grade history only when it has been graded", async () => {
    const archived = (grades: number) => [{ ...course("old"), deletedAt: new Date(), _count: { grades } }];
    expect(await run(archived(0), [])).toHaveLength(0);
    expect((await run(archived(3), []))[0]).toMatchObject({ archived: true, eligible: false });
  });
});
