import { SchemeService } from "./scheme.service";

const offering = (id: string, name: string, startMin: number) => ({
  id, termId: "t", courseId: id, className: "A", day: "SENIN", startMin, endMin: startMin + 150,
  sks: 3, deletedAt: null, course: { name }, meetings: [], changes: [],
});

describe("SchemeService clash message", () => {
  it("names the class already in the scheme, not the one being added", async () => {
    const existing = offering("basis", "Basis Data", 420);
    const prisma = {
      scheme: { findUnique: jest.fn().mockResolvedValue({ id: "s", userId: "u", termId: "t", term: { isActive: true }, items: [{ offering: existing }] }) },
      classOffering: { findFirst: jest.fn().mockResolvedValue(offering("algo", "Algoritma", 480)) },
    };
    const academic = {
      getStudyMap: jest.fn().mockResolvedValue({ data: [{ id: "algo", status: "NOT_TAKEN", eligible: true }] }),
      getSummary: jest.fn().mockResolvedValue({ sksLimit: 24 }),
    };
    const service = new SchemeService(prisma as never, academic as never);

    await expect(service.addItem("u", "s", "algo")).rejects.toThrow("Clashes with Basis Data (A)");
  });
});
