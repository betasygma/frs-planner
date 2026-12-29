import { LecturerService } from "./lecturer.service";
import { TermService } from "./term.service";

const id = "l1";
const dto = { code: "AB", name: "Dosen" };

function lecturerPrisma(classes: object[] = [], threads = 0) {
  return {
    lecturer: {
      findFirst: jest.fn().mockResolvedValue({ id, code: "AB" }), findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0),
      create: jest.fn(), update: jest.fn(), delete: jest.fn(),
    },
    classOffering: { findMany: jest.fn().mockResolvedValue(classes), update: jest.fn() },
    thread: { count: jest.fn().mockResolvedValue(threads) },
    $transaction: jest.fn().mockResolvedValue([]),
  };
}

function termPrisma(term: object, used = 0) {
  return {
    term: {
      findFirst: jest.fn().mockResolvedValue(term), findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(), update: jest.fn(), updateMany: jest.fn(), delete: jest.fn(),
    },
    classOffering: { count: jest.fn().mockResolvedValue(0) },
    scheme: { count: jest.fn().mockResolvedValue(used) },
    publication: { count: jest.fn().mockResolvedValue(0) },
    $transaction: jest.fn().mockResolvedValue([]),
  };
}

describe("LecturerService", () => {
  const make = (prisma: object) => new LecturerService(prisma as never);
  const item = (isActive: boolean, offeringId: string) => ({
    id: offeringId, className: "A", deletedAt: null, course: { code: "EF1" }, term: { isActive },
    lecturers: [{ lecturerId: id }, { lecturerId: "l2" }],
  });

  it("deletes an unused lecturer", async () => {
    await expect(make(lecturerPrisma()).remove(id)).resolves.toMatchObject({ result: "DELETED" });
  });

  it("detaches only active-term classes and keeps the row", async () => {
    const prisma = lecturerPrisma([item(true, "now"), item(false, "old")]);
    await expect(make(prisma).remove(id)).resolves.toMatchObject({ result: "REMOVED" });
    expect(prisma.classOffering.update).toHaveBeenCalledTimes(1);
    expect(prisma.classOffering.update.mock.calls[0][0].data.lecturerKey).toBe("l2");
    expect(prisma.lecturer.delete).not.toHaveBeenCalled();
  });

  it("creates, revives, updates, lists and rejects duplicates", async () => {
    const prisma = lecturerPrisma();
    await make(prisma).create(dto);
    await make(prisma).update(id, dto);
    await make(prisma).findAll("a", 1, 20);
    prisma.lecturer.findUnique.mockResolvedValue({ id: "x", deletedAt: new Date() });
    await make(prisma).create(dto);
    expect(prisma.lecturer.update).toHaveBeenLastCalledWith({ where: { id: "x" }, data: { ...dto, deletedAt: null } });
    prisma.lecturer.findUnique.mockResolvedValue({ id: "x", deletedAt: null });
    await expect(make(prisma).create(dto)).rejects.toMatchObject({ status: 409 });
    await expect(make(prisma).update(id, dto)).rejects.toMatchObject({ status: 409 });
  });
});

describe("TermService", () => {
  const make = (prisma: object) => new TermService(prisma as never);
  const term = { year: 2027, type: "GASAL" as const };

  it("refuses to delete the active term", async () => {
    await expect(make(termPrisma({ isActive: true })).remove("t")).rejects.toMatchObject({ status: 409 });
  });

  it("deletes an unused term and archives a used one", async () => {
    await expect(make(termPrisma({ isActive: false })).remove("t")).resolves.toMatchObject({ result: "DELETED" });
    await expect(make(termPrisma({ isActive: false }, 1)).remove("t")).resolves.toMatchObject({ result: "ARCHIVED" });
  });

  it("creates, updates, activates and rejects duplicates", async () => {
    const prisma = termPrisma({ isActive: false });
    await make(prisma).create(term);
    await make(prisma).update("t", term);
    await make(prisma).activate("t");
    expect(prisma.term.updateMany).toHaveBeenCalledWith({ where: { id: { not: "t" } }, data: { isActive: false } });
    prisma.term.findUnique.mockResolvedValue({ id: "x", deletedAt: new Date() });
    await make(prisma).create(term);
    prisma.term.findUnique.mockResolvedValue({ id: "x", deletedAt: null });
    await expect(make(prisma).create(term)).rejects.toMatchObject({ status: 409 });
    await expect(make(prisma).update("t", term)).rejects.toMatchObject({ status: 409 });
  });
});
