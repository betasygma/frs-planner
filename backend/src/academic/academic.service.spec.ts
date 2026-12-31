import { AcademicService } from "./academic.service";

describe("AcademicService", () => {
  it("returns summary metrics for an active term", async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          entryYear: 2024,
          entryTerm: "GASAL",
          religion: "ISLAM",
        }),
      },
      term: {
        findFirst: jest.fn().mockResolvedValue({
          id: "term-1",
          year: 2026,
          type: "GASAL",
        }),
      },
      gradeRecord: {
        findMany: jest.fn().mockResolvedValue([
          {
            courseId: "course-1",
            grade: "A",
            year: 2024,
            term: "GENAP",
            course: {
              sks: 3,
              isDepartmental: true,
              name: "Course",
              code: "IF1",
              semester: 3,
              minSemester: 0,
              maxSemester: null,
              minSks: 0,
              minDeptSks: 0,
              religion: null,
            },
          },
        ]),
      },
    };
    const service = new AcademicService(prisma as never);
    const summary = await service.getSummary("student-1");

    expect(summary.earnedSks).toBe(3);
    expect(summary.ipk).toBe(4);
    expect(summary.currentSemester).toBe(5);
  });

  it("uses the latest recorded term before the active term for IPS", async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          entryYear: 2024,
          entryTerm: "GASAL",
          religion: "ISLAM",
        }),
      },
      term: {
        findFirst: jest.fn().mockResolvedValue({
          id: "term-active",
          year: 2026,
          type: "GASAL",
        }),
      },
      gradeRecord: {
        findMany: jest.fn().mockResolvedValue([
          {
            courseId: "course-old",
            grade: "E",
            year: 2024,
            term: "GENAP",
            course: { sks: 3, isDepartmental: true, name: "Old", code: "OLD", semester: 2, minSemester: 0, maxSemester: null, minSks: 0, minDeptSks: 0, religion: null },
          },
          {
            courseId: "course-recent",
            grade: "A",
            year: 2025,
            term: "GASAL",
            course: { sks: 3, isDepartmental: true, name: "Recent", code: "NEW", semester: 2, minSemester: 0, maxSemester: null, minSks: 0, minDeptSks: 0, religion: null },
          },
        ]),
      },
    };
    const service = new AcademicService(prisma as never);

    const summary = await service.getSummary("student-1");

    expect(summary.ips).toBe(4);
  });

  it("returns a study-map row for seeded courses", async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          entryYear: 2024,
          entryTerm: "GASAL",
          religion: "ISLAM",
        }),
      },
      term: {
        findFirst: jest.fn().mockResolvedValue({
          id: "term-1",
          year: 2026,
          type: "GASAL",
        }),
      },
      gradeRecord: { findMany: jest.fn().mockResolvedValue([]) },
      course: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: "course-1",
            code: "IF1",
            name: "Course",
            sks: 3,
            semester: 3,
            type: "CORE",
            isDepartmental: true,
            minSemester: 0,
            maxSemester: null,
            minSks: 0,
            minDeptSks: 0,
            religion: null,
            prerequisites: [],
            prerequisiteFor: [],
            offerings: [{ id: "offering-1", termId: "term-1" }],
          },
        ]),
      },
    };
    const service = new AcademicService(prisma as never);
    const map = await service.getStudyMap("student-1");

    expect(map.data).toHaveLength(1);
    expect(map.data[0].offeredThisTerm).toBe(true);
  });

  it("creates and deletes a grade record", async () => {
    const grade = {
      id: "grade-1",
      courseId: "course-1",
      grade: "A",
      year: 2026,
      term: "GASAL",
      course: { id: "course-1", code: "IF1", name: "Course", sks: 3 },
    };
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ entryYear: 2024, entryTerm: "GASAL" }) },
      term: { findFirst: jest.fn().mockResolvedValue({ year: 2026, type: "GASAL" }) },
      course: { findUnique: jest.fn().mockResolvedValue({ id: "course-1" }) },
      gradeRecord: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(grade),
        findFirst: jest.fn().mockResolvedValue(grade),
        delete: jest.fn().mockResolvedValue(grade),
      },
    };
    const service = new AcademicService(prisma as never);
    const created = await service.createGrade("student-1", {
      courseId: "course-1",
      grade: "A",
      year: 2026,
      term: "GASAL",
    });
    const deleted = await service.deleteGrade("student-1", "grade-1");

    expect(created.id).toBe("grade-1");
    expect(deleted.id).toBe("grade-1");
  });

  it("lists grades and updates an existing grade", async () => {
    const existing = {
      id: "grade-1",
      courseId: "course-1",
      grade: "C",
      year: 2025,
      term: "GASAL",
      course: { id: "course-1", code: "IF1", name: "Course", sks: 3 },
    };
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ entryYear: 2024, entryTerm: "GASAL" }) },
      term: { findFirst: jest.fn().mockResolvedValue({ year: 2026, type: "GASAL" }) },
      gradeRecord: {
        findMany: jest.fn().mockResolvedValue([existing]),
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest.fn()
          .mockResolvedValueOnce(existing)
          .mockResolvedValueOnce(null),
        update: jest.fn().mockResolvedValue({
          ...existing,
          grade: "A",
        }),
      },
      course: {
        findUnique: jest.fn().mockResolvedValue({ id: "course-1" }),
      },
    };
    const service = new AcademicService(prisma as never);
    const grades = await service.getGrades("student-1");
    const updated = await service.updateGrade("student-1", "grade-1", {
      courseId: "course-1",
      grade: "A",
      year: 2025,
      term: "GASAL",
    });

    expect(grades.data).toHaveLength(1);
    expect(updated.grade).toBe("A");
  });

  const periodPrisma = (entryYear: number) => ({
    user: { findUnique: jest.fn().mockResolvedValue({ entryYear, entryTerm: "GASAL", religion: "ISLAM" }) },
    term: { findFirst: jest.fn().mockResolvedValue({ id: "term-1", year: 2026, type: "GASAL" }) },
    course: { findUnique: jest.fn().mockResolvedValue({ id: "course-1" }) },
    gradeRecord: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValueOnce({ id: "grade-1", courseId: "course-1" }).mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([
        { courseId: "course-1", grade: "A", year: 2026, term: "GENAP", course: { sks: 3 } },
      ]),
      count: jest.fn().mockResolvedValue(1),
      create: jest.fn(),
      update: jest.fn(),
    },
  });

  it.each([
    [2023, "GENAP", "Grade period is before the entry period"],
    [2026, "GENAP", "Grade period is after the active period"],
  ] as const)("rejects creating or updating a grade in %i %s", async (year, term, message) => {
    const prisma = periodPrisma(2024);
    const service = new AcademicService(prisma as never);
    const dto = { courseId: "course-1", grade: "A" as const, year, term };

    await expect(service.createGrade("student-1", dto)).rejects.toThrow(message);
    await expect(service.updateGrade("student-1", "grade-1", dto)).rejects.toThrow(message);
    expect(prisma.gradeRecord.create).not.toHaveBeenCalled();
    expect(prisma.gradeRecord.update).not.toHaveBeenCalled();
  });

  it("flags stored grades outside the allowed periods without changing them", async () => {
    const prisma = periodPrisma(2024);
    const service = new AcademicService(prisma as never);

    const grades = await service.getGrades("student-1");
    const summary = await service.getSummary("student-1");

    expect(grades.data[0].periodIssue).toBe("AFTER_ACTIVE");
    expect(summary.invalidPeriodCount).toBe(1);
    expect(prisma.gradeRecord.update).not.toHaveBeenCalled();
  });

  it("reports semester 0 before the entry period starts", async () => {
    const service = new AcademicService(periodPrisma(2028) as never);

    const summary = await service.getSummary("student-1");

    expect(summary.currentSemester).toBe(0);
    expect(summary.sksLimit).toBe(20);
  });
});
