import { OfferingService } from "./offering.service";

describe("OfferingService", () => {
  it("returns paginated offerings", async () => {
    const prisma = {
      term: { findFirst: jest.fn().mockResolvedValue({ id: "term-1" }) },
      classOffering: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([
          {
            id: "offering-1",
            course: { id: "course-1", code: "IF1", name: "Course", sks: 3 },
            term: { id: "term-1", year: 2026, type: "GASAL" },
            className: "A",
            program: "IF",
            language: "ID",
            room: "IF-101",
            day: "SENIN",
            startMin: 420,
            endMin: 570,
            meetings: [],
            lecturers: [{ lecturer: { id: "lecturer-1", code: "AB", name: "Lecturer" } }],
          },
        ]),
      },
    };
    const academic = { getStudyMap: jest.fn() };
    const service = new OfferingService(prisma as never, academic as never);
    const result = await service.findAll("student-1", {
      page: 1,
      limit: 20,
      sort: "day",
    } as never);

    expect(result.data).toHaveLength(1);
    expect(result.meta.totalPages).toBe(1);
  });

  it("returns one offering or rejects an unknown offering", async () => {
    const prisma = {
      classOffering: {
        findFirst: jest.fn()
          .mockResolvedValueOnce({
            id: "offering-1",
            course: { id: "course-1", code: "IF1", name: "Course" },
            lecturers: [],
            meetings: [],
            term: { id: "term-1" },
          })
          .mockResolvedValueOnce(null),
      },
    };
    const service = new OfferingService(prisma as never, {} as never);

    await expect(service.findOne("offering-1")).resolves.toMatchObject({
      id: "offering-1",
    });
    await expect(service.findOne("missing")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("combines eligibility, curriculum filters, and alias search", async () => {
    const count = jest.fn().mockResolvedValue(0);
    const prisma = {
      term: { findFirst: jest.fn().mockResolvedValue({ id: "term-1" }) },
      classOffering: {
        count,
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const academic = {
      getStudyMap: jest.fn().mockResolvedValue({
        data: [{ id: "course-1", status: "ELIGIBLE", eligible: true }],
      }),
    };
    const service = new OfferingService(prisma as never, academic as never);
    await service.findAll("student-1", {
      page: 1,
      limit: 20,
      onlyEligible: true,
      semester: 5,
      type: "ELECTIVE",
      search: "PBKK",
    } as never);

    expect(count.mock.calls[0][0].where.courseId.in).toEqual(["course-1"]);
    expect(count.mock.calls[0][0].where.course).toEqual({
      semester: 5,
      type: "ELECTIVE",
    });
    expect(count.mock.calls[0][0].where.OR[2].course.aliases.some.alias.contains).toBe("PBKK");
  });

  it("returns no classes when the requested term does not exist", async () => {
    const prisma = {
      term: { findFirst: jest.fn().mockResolvedValue(null) },
      classOffering: { count: jest.fn(), findMany: jest.fn() },
    };
    const service = new OfferingService(prisma as never, {} as never);

    const result = await service.findAll("student-1", { page: 1, limit: 20, term: "unknown" } as never);

    expect(result).toEqual({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } });
    expect(prisma.classOffering.findMany).not.toHaveBeenCalled();
    expect(prisma.term.findFirst).toHaveBeenCalledWith({ where: { deletedAt: null, id: "unknown" } });
  });

  it("builds unique, sorted filter options from the classes of a term", async () => {
    const lecturer = { id: "l1", code: "AB", name: "Budi" };
    const offering = (id: string, code: string, language: string) => ({
      program: "IF",
      language,
      course: { id, code, name: code },
      lecturers: [{ lecturer }],
    });
    const findMany = jest.fn().mockResolvedValue([
      offering("c2", "IF2", "ID"),
      offering("c1", "IF1", "EN"),
      offering("c1", "IF1", "ID"),
    ]);
    const prisma = {
      term: {
        findMany: jest.fn().mockResolvedValue([{ id: "t1" }]),
        findFirst: jest.fn().mockResolvedValueOnce({ id: "t1" }).mockResolvedValueOnce(null),
      },
      classOffering: { findMany },
    };
    const service = new OfferingService(prisma as never, {} as never);

    const result = await service.findFilterOptions();
    expect(result.courses.map((course) => course.code)).toEqual(["IF1", "IF2"]);
    expect(result.languages).toEqual(["EN", "ID"]);
    expect(result.programs).toEqual(["IF"]);
    expect(result.lecturers).toEqual([lecturer]);

    await expect(service.findFilterOptions("gone")).resolves.toMatchObject({ courses: [], lecturers: [] });
    expect(findMany).toHaveBeenCalledTimes(1);
  });
});
