import { CourseService } from "./course.service";

const course = { id: "c", code: "EF1", name: "Algoritma", deletedAt: null };
const dto = {
  code: "EF1", name: "Algoritma", sks: 3, semester: 1, type: "CORE" as const,
  isDepartmental: true, prerequisiteCodes: [], aliases: [],
};

function prismaWith(usage: { grades?: number; offerings?: object[]; dependents?: object[] }) {
  return {
    course: {
      findFirst: jest.fn().mockResolvedValue(course), findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({ id: "new" }), update: jest.fn(), delete: jest.fn(),
    },
    prerequisite: { findMany: jest.fn().mockResolvedValue(usage.dependents ?? []), deleteMany: jest.fn() },
    gradeRecord: { count: jest.fn().mockResolvedValue(usage.grades ?? 0) },
    classOffering: { findMany: jest.fn().mockResolvedValue(usage.offerings ?? []), update: jest.fn(), updateMany: jest.fn() },
    thread: { count: jest.fn().mockResolvedValue(0) },
    courseAlias: { deleteMany: jest.fn() },
    $transaction: jest.fn().mockResolvedValue([]),
  };
}
const make = (prisma: object) => new CourseService(prisma as never);

describe("CourseService.remove", () => {
  it("deletes a course that nothing uses", async () => {
    const prisma = prismaWith({});
    await expect(make(prisma).remove("c")).resolves.toMatchObject({ result: "DELETED" });
    expect(prisma.course.delete).toHaveBeenCalled();
  });

  it("archives a graded course and removes its classes", async () => {
    const prisma = prismaWith({ grades: 2, offerings: [{ id: "o", className: "A", deletedAt: null }] });
    await expect(make(prisma).remove("c")).resolves.toMatchObject({ result: "ARCHIVED_HAS_GRADES" });
    expect(prisma.course.delete).not.toHaveBeenCalled();
    expect(prisma.classOffering.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "o" } }));
  });

  it("removes a course used only by classes", async () => {
    const prisma = prismaWith({ offerings: [{ id: "o", className: "A", deletedAt: null }] });
    await expect(make(prisma).remove("c")).resolves.toMatchObject({ result: "REMOVED" });
  });

  it("refuses while another course requires it", async () => {
    const prisma = prismaWith({ dependents: [{ course: { code: "EF2" } }] });
    await expect(make(prisma).remove("c")).rejects.toThrow("EF2");
  });
});

describe("CourseService create, update and list", () => {
  it("creates a course and rejects a duplicate code", async () => {
    const prisma = prismaWith({});
    await expect(make(prisma).create(dto)).resolves.toEqual({ id: "new" });
    prisma.course.findUnique.mockResolvedValue(course);
    await expect(make(prisma).create(dto)).rejects.toMatchObject({ status: 409 });
  });

  it("updates, and protects names used by eligibility rules", async () => {
    const prisma = prismaWith({});
    await expect(make(prisma).update("c", dto)).resolves.toEqual({ id: "c" });
    prisma.course.findFirst.mockResolvedValue({ ...course, name: "Magang" });
    await expect(make(prisma).update("c", dto)).rejects.toMatchObject({ status: 422 });
  });

  it("rejects unknown prerequisites and cycles", async () => {
    const prisma = prismaWith({});
    await expect(make(prisma).update("c", { ...dto, prerequisiteCodes: ["X"] })).rejects.toMatchObject({ status: 422 });
    prisma.course.findMany.mockResolvedValue([{ id: "d", code: "X" }]);
    prisma.prerequisite.findMany.mockResolvedValue([{ courseId: "d", prereqId: "c" }]);
    await expect(make(prisma).update("c", { ...dto, prerequisiteCodes: ["X"] })).rejects.toThrow("cycle");
  });

  it("lists courses with their usage", async () => {
    const prisma = prismaWith({});
    prisma.course.findMany.mockResolvedValue([{ ...course, _count: { grades: 1 }, prerequisites: [], aliases: [] }]);
    const result = await make(prisma).findAll("alg", 1, 20);
    expect(result.data[0]).toMatchObject({ hasGrades: true, archived: false });
  });
});
