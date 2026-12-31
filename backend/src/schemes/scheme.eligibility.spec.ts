import { SchemeService } from "./scheme.service";

const offering = (courseId: string, startMin: number, sks = 3) => ({
  id: `o-${courseId}`, termId: "t", courseId, className: "A", day: "SENIN", startMin, endMin: startMin + 100,
  sks, room: "IF-101", deletedAt: null, course: { name: courseId }, meetings: [], changes: [],
});

const item = (courseId: string, startMin: number, advisorApproved = false, sks = 3) => ({
  offeringId: `o-${courseId}`, addedAt: new Date(), advisorApproved, offering: offering(courseId, startMin, sks),
});

const course = (id: string, needs?: string) => ({
  id, name: id, status: needs ? "LOCKED" : "ELIGIBLE", eligible: !needs, archived: false,
  reasons: needs ? [{ code: "PREREQUISITE", message: `${needs} belum lulus.`, courseId: needs }] : [],
});

function setup(items: unknown[], isActive = true, sksLimit = 24) {
  const prisma = {
    scheme: {
      findUnique: jest.fn().mockResolvedValue({
        id: "s", userId: "u", termId: "t", name: "Plan", term: { id: "t", isActive }, items,
      }),
      update: jest.fn(),
    },
    classOffering: { findFirst: jest.fn().mockResolvedValue(offering("next", 900)) },
    schemeItem: { create: jest.fn(), delete: jest.fn(), findUnique: jest.fn() },
  };
  const academic = {
    getStudyMap: jest.fn().mockResolvedValue({ data: [course("base"), course("next", "base")] }),
    getSummary: jest.fn().mockResolvedValue({ sksLimit }),
  };
  return { prisma, service: new SchemeService(prisma as never, academic as never) };
}

describe("Taking a course with its prerequisite", () => {
  it("needs the advisor permission", async () => {
    const { service, prisma } = setup([item("base", 420)]);

    await expect(service.addItem("u", "s", "o-next")).rejects.toThrow("Course is not eligible");
    expect(prisma.schemeItem.create).not.toHaveBeenCalled();
  });

  it("needs the prerequisite in the same scheme", async () => {
    const { service } = setup([]);

    await expect(service.addItem("u", "s", "o-next", true)).rejects.toThrow("Add the prerequisite");
  });

  it("stores the permission when the prerequisite is in the scheme", async () => {
    const { service, prisma } = setup([item("base", 420)]);

    await service.addItem("u", "s", "o-next", true);

    expect(prisma.schemeItem.create).toHaveBeenCalledWith({
      data: { schemeId: "s", offeringId: "o-next", advisorApproved: true },
    });
  });

  it("flags the dependent class once the prerequisite is removed", async () => {
    const complete = await setup([item("base", 420), item("next", 900, true)]).service.findOne("u", "s");
    const broken = await setup([item("next", 900, true)]).service.findOne("u", "s");

    expect(complete.status).toBe("OK");
    expect(broken.status).toBe("OUTDATED");
    expect(broken.reason).toContain("prasyarat base");
  });
});

describe("Scheme revalidation", () => {
  it("flags a saved class that is no longer eligible", async () => {
    const result = await setup([item("next", 420)]).service.findOne("u", "s");

    expect(result.status).toBe("OUTDATED");
    expect(result.items[0].issue).toContain("base belum lulus");
  });

  it("flags a total above the SKS limit", async () => {
    const result = await setup([item("base", 420, false, 21)], true, 20).service.findOne("u", "s");

    expect(result.reason).toContain("melebihi batas 20 SKS");
  });

  it("does not judge a scheme of an inactive period with current data", async () => {
    const result = await setup([item("next", 420, false, 30)], false, 20).service.findOne("u", "s");

    expect(result.status).toBe("OK");
  });

  it("keeps schemes of an inactive period read only", async () => {
    const { service } = setup([item("base", 420)], false);

    await expect(service.addItem("u", "s", "o-next")).rejects.toThrow("read only");
    await expect(service.removeItem("u", "s", "o-base")).rejects.toThrow("read only");
    await expect(service.rename("u", "s", { name: "x" })).rejects.toThrow("read only");
    await expect(service.duplicate("u", "s")).rejects.toThrow("read only");
  });
});

describe("Short course name in schemes", () => {
  it.each([
    [[{ alias: "TG", program: "IF" }], "TG"],
    [[{ alias: "SE", program: "IF" }, { alias: "EPL", program: "IF" }], "EPL"],
    [[{ alias: "PLP", program: "ALL" }], "PLP"],
    [[{ alias: "XX", program: "RPL" }], "next"],
    [[], "next"],
  ])("picks the alias of the class program from %j", async (aliases, expected) => {
    const saved = item("next", 420);
    Object.assign(saved.offering, { program: "IF", course: { name: "next", aliases } });

    const result = await setup([saved], false).service.findOne("u", "s");

    expect(result.items[0].shortName).toBe(expected);
  });
});
