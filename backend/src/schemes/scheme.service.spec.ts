import { SchemeService } from "./scheme.service";

function scheme(overrides: Record<string, unknown> = {}) {
  return {
    id: "scheme-1",
    userId: "student-1",
    termId: "term-1",
    name: "Plan A",
    createdAt: new Date(),
    term: { id: "term-1", year: 2026, type: "GASAL", isActive: true },
    items: [],
    ...overrides,
  };
}

const eligibleAcademic = (...ids: string[]) => ({
  getStudyMap: jest.fn().mockResolvedValue({ data: ids.map((id) => ({ id, eligible: true })) }),
  getSummary: jest.fn().mockResolvedValue({ sksLimit: 24 }),
});

describe("SchemeService", () => {
  it("lists owned schemes and computes OK status", async () => {
    const prisma = {
      scheme: {
        findMany: jest.fn().mockResolvedValue([scheme()]),
        count: jest.fn().mockResolvedValue(21),
      },
    };
    const service = new SchemeService(prisma as never, {} as never);
    const result = await service.findAll("student-1", { page: 2, limit: 20 });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].status).toBe("OK");
    expect(result.meta).toEqual({ page: 2, limit: 20, total: 21, totalPages: 2 });
    expect(prisma.scheme.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 20 }));
  });

  it("returns 404 for an unknown scheme", async () => {
    const prisma = {
      scheme: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const service = new SchemeService(prisma as never, {} as never);

    await expect(service.findOne("student-1", "missing")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("creates a scheme for the active term", async () => {
    const prisma = {
      term: { findFirst: jest.fn().mockResolvedValue({ id: "term-1", isActive: true }) },
      scheme: {
        create: jest.fn().mockResolvedValue(scheme()),
      },
    };
    const service = new SchemeService(prisma as never, {} as never);
    const result = await service.create("student-1", { name: "Plan A" });

    expect(result.name).toBe("Plan A");
  });

  it("deletes a scheme owned by the student", async () => {
    const prisma = {
      scheme: {
        findUnique: jest.fn().mockResolvedValue(scheme()),
        delete: jest.fn().mockResolvedValue({}),
      },
    };
    const service = new SchemeService(prisma as never, {} as never);
    const result = await service.delete("student-1", "scheme-1");

    expect(result.id).toBe("scheme-1");
  });

  it("renames an owned scheme", async () => {
    const prisma = {
      scheme: {
        findUnique: jest.fn()
          .mockResolvedValueOnce(scheme())
          .mockResolvedValueOnce(scheme()),
        update: jest.fn().mockResolvedValue(scheme()),
      },
    };
    const service = new SchemeService(prisma as never, {} as never);
    const result = await service.rename("student-1", "scheme-1", { name: "Plan B" });

    expect(result.name).toBe("Plan A");
  });

  it("duplicates a scheme and all scheme items", async () => {
    const source = scheme({
      items: [{ offeringId: "offering-1", offering: { id: "offering-1" } }],
    });
    const prisma = {
      scheme: {
        findUnique: jest.fn()
          .mockResolvedValueOnce(source)
          .mockResolvedValueOnce(null),
        create: jest.fn().mockResolvedValue(scheme({ name: "Plan A (copy)" })),
      },
    };
    const service = new SchemeService(prisma as never, {} as never);
    const result = await service.duplicate("student-1", "scheme-1");

    expect(result.name).toBe("Plan A (copy)");
  });

  it("adds an eligible, clash-free offering", async () => {
    const source = scheme();
    const prisma = {
      scheme: {
        findUnique: jest.fn().mockResolvedValue(source),
      },
      classOffering: {
        findFirst: jest.fn().mockResolvedValue({
          id: "offering-1",
          termId: "term-1",
          courseId: "course-1",
          course: { id: "course-1", name: "Course" },
          sks: 3,
          className: "A",
          day: "SENIN",
          startMin: 420,
          endMin: 570,
          room: "IF-101",
          meetings: [],
        }),
      },
      schemeItem: { create: jest.fn().mockResolvedValue({}) },
    };
    const academic = {
      getStudyMap: jest.fn().mockResolvedValue({
        data: [{ id: "course-1", status: "ELIGIBLE", eligible: true }],
      }),
      getSummary: jest.fn().mockResolvedValue({ sksLimit: 20 }),
    };
    const service = new SchemeService(prisma as never, academic as never);
    const result = await service.addItem("student-1", "scheme-1", "offering-1");

    expect(result.status).toBe("OK");
  });

  it("removes an existing scheme item", async () => {
    const prisma = {
      scheme: { findUnique: jest.fn().mockResolvedValue(scheme()) },
      schemeItem: {
        findUnique: jest.fn().mockResolvedValue({
          schemeId: "scheme-1",
          offeringId: "offering-1",
        }),
        delete: jest.fn().mockResolvedValue({}),
      },
    };
    const service = new SchemeService(prisma as never, {} as never);
    const result = await service.removeItem(
      "student-1",
      "scheme-1",
      "offering-1",
    );

    expect(result.id).toBe("offering-1");
  });

  it("marks deleted offerings as outdated", async () => {
    const deletedScheme = scheme({
      items: [{
        offeringId: "offering-1",
        offering: {
          id: "offering-1",
          deletedAt: new Date(),
          courseId: "course-1",
          course: { id: "course-1", name: "Course" },
          className: "A",
          day: "SENIN",
          startMin: 420,
          endMin: 570,
          meetings: [],
          room: "IF-101",
        },
      }],
    });
    const prisma = {
      scheme: {
        findUnique: jest.fn().mockResolvedValue(deletedScheme),
      },
    };
    const service = new SchemeService(prisma as never, eligibleAcademic("course-1") as never);
    const result = await service.findOne("student-1", "scheme-1");

    expect(result.status).toBe("OUTDATED");
  });

  it("rejects duplicate courses and clashes", async () => {
    const source = scheme({
      items: [{
        offering: {
          courseId: "course-1",
          course: { id: "course-1", name: "Course" },
          sks: 3,
        },
      }],
    });
    const duplicatePrisma = {
      scheme: { findUnique: jest.fn().mockResolvedValue(source) },
      classOffering: {
        findFirst: jest.fn().mockResolvedValue({
          id: "offering-2",
          termId: "term-1",
          courseId: "course-1",
          course: { id: "course-1", name: "Course" },
          sks: 3,
        }),
      },
    };
    const duplicateService = new SchemeService(duplicatePrisma as never, {} as never);
    await expect(
      duplicateService.addItem("student-1", "scheme-1", "offering-2"),
    ).rejects.toMatchObject({ status: 409 });
  });

  it.each([
    ["marks a class changed after it was added as outdated", "2026-12-02", "OUTDATED"],
    ["ignores a change made before the class was added", "2026-11-30", "OK"],
  ])("%s", async (_title, changedAt, expected) => {
    const changed = scheme({
      items: [{
        offeringId: "offering-1",
        addedAt: new Date("2026-12-01"),
        offering: {
          id: "offering-1",
          deletedAt: null,
          courseId: "course-1",
          course: { id: "course-1", name: "Course" },
          className: "A",
          day: "SENIN",
          startMin: 420,
          endMin: 570,
          meetings: [],
          room: "IF-101",
          changes: [{ createdAt: new Date(changedAt), summary: "Ruang diganti." }],
        },
      }],
    });
    const prisma = { scheme: { findUnique: jest.fn().mockResolvedValue(changed) } };
    const result = await new SchemeService(prisma as never, eligibleAcademic("course-1") as never).findOne("student-1", "scheme-1");

    expect(result.status).toBe(expected);
  });
});