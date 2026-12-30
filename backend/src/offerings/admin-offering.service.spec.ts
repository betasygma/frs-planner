import { ConflictException, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AdminOfferingController } from "./admin-offering.controller";
import { AdminOfferingService } from "./admin-offering.service";
import { ImportService } from "./import.service";

const current = {
  id: "o1", className: "A", day: "SENIN", startMin: 420, endMin: 570, room: "IF-101", language: "ID",
  course: { code: "EF1" },
  lecturers: [{ lecturer: { code: "AA" } }],
};
const dto = {
  termId: "t1", courseCode: "EF1", className: "A", day: "SENIN" as const,
  startTime: "07:00", endTime: "09:30", room: "IF-101", language: "ID", lecturerCodes: ["AA"],
};

function setup() {
  const prisma = {
    term: { findUnique: jest.fn().mockResolvedValue({ id: "t1" }), findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    course: { findUnique: jest.fn().mockResolvedValue({ id: "c1", code: "EF1", sks: 3 }) },
    lecturer: { findMany: jest.fn().mockResolvedValue([{ id: "l1", code: "AA" }]) },
    classOffering: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(current),
      create: jest.fn().mockResolvedValue({ id: "o1" }),
      update: jest.fn().mockResolvedValue({ id: "o1" }),
    },
  };
  return { prisma, service: new AdminOfferingService(prisma as never) };
}

describe("AdminOfferingService", () => {
  it("lists terms", async () => {
    await expect(setup().service.findTerms()).resolves.toEqual({
      data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
  });

  it("creates a class with a CREATED change", async () => {
    const { prisma, service } = setup();
    await service.create(dto);
    expect(prisma.classOffering.create.mock.calls[0][0].data.changes.create.type).toBe("CREATED");
  });

  it("revives a deleted class in the same slot", async () => {
    const { prisma, service } = setup();
    prisma.classOffering.findUnique.mockResolvedValue({ id: "o1", deletedAt: new Date() });
    await service.create(dto);
    expect(prisma.classOffering.update.mock.calls[0][0].data.deletedAt).toBeNull();
    expect(prisma.classOffering.create).not.toHaveBeenCalled();
  });

  it("rejects duplicates, unknown data and bad time ranges", async () => {
    const { prisma, service } = setup();
    await expect(service.create({ ...dto, endTime: "06:00" })).rejects.toThrow(UnprocessableEntityException);
    await expect(service.create({ ...dto, lecturerCodes: ["ZZ"] })).rejects.toThrow(UnprocessableEntityException);
    prisma.classOffering.findUnique.mockResolvedValue({ id: "o1", deletedAt: null });
    await expect(service.create(dto)).rejects.toThrow(ConflictException);
    prisma.course.findUnique.mockResolvedValue(null);
    await expect(service.create(dto)).rejects.toThrow(NotFoundException);
    prisma.term.findUnique.mockResolvedValue(null);
    await expect(service.create(dto)).rejects.toThrow(NotFoundException);
  });

  it("does not write when nothing changes", async () => {
    const { prisma, service } = setup();
    await service.update("o1", { room: "IF-101", lecturerCodes: ["AA"] });
    expect(prisma.classOffering.update).not.toHaveBeenCalled();
  });

  it("records an UPDATED change for every edited field", async () => {
    const { prisma, service } = setup();
    prisma.lecturer.findMany.mockResolvedValue([]);
    await service.update("o1", {
      className: "B", day: "SELASA", startTime: "10:00", endTime: "12:00",
      room: "IF-102", language: "EN", lecturerCodes: [],
    });
    const { data } = prisma.classOffering.update.mock.calls[0][0];
    expect(data.changes.create.type).toBe("UPDATED");
    expect(data.changes.create.summary).toContain("jadwal SELASA 10:00-12:00");
    expect(data.lecturerKey).toBe("");
  });

  it("maps a slot collision to 409 and rethrows other errors", async () => {
    const { prisma, service } = setup();
    prisma.classOffering.update.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "6" }),
    );
    await expect(service.update("o1", { room: "X" })).rejects.toThrow(ConflictException);
    prisma.classOffering.update.mockRejectedValueOnce(new Error("db down"));
    await expect(service.update("o1", { room: "X" })).rejects.toThrow("db down");
  });

  it("soft deletes and rejects a missing class", async () => {
    const { prisma, service } = setup();
    await service.remove("o1");
    expect(prisma.classOffering.update.mock.calls[0][0].data.changes.create.type).toBe("DELETED");
    prisma.classOffering.findFirst.mockResolvedValue(null);
    await expect(service.remove("o1")).rejects.toThrow(NotFoundException);
  });
});

describe("AdminOfferingController", () => {
  it("delegates to the service", () => {
    const service = { findTerms: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() };
    const controller = new AdminOfferingController(service as never);
    controller.findTerms({ page: 1, limit: 20 });
    controller.create(dto);
    controller.update("o1", { room: "X" });
    controller.remove("o1");
    expect(service.findTerms).toHaveBeenCalled();
    expect(service.create).toHaveBeenCalledWith(dto);
    expect(service.update).toHaveBeenCalledWith("o1", { room: "X" });
    expect(service.remove).toHaveBeenCalledWith("o1");
  });
});

describe("Import of a deleted class", () => {
  it("reports an issue instead of updating it silently", async () => {
    const prisma = {
      term: { findFirst: jest.fn().mockResolvedValue({ id: "t1" }) },
      courseAlias: { findUnique: jest.fn().mockResolvedValue({ courseId: "c1", course: { code: "EF1" } }) },
      classOffering: { findUnique: jest.fn().mockResolvedValue({ deletedAt: new Date() }), update: jest.fn() },
    };
    const csv = "day,start_time,end_time,course_alias,program,class_name,language,lecturer_codes,room\n"
      + "SENIN,07:00,09:30,X,IF,A,ID,AA,IF-101";
    const result = await new ImportService(prisma as never).importFile(
      { originalname: "a.csv", buffer: Buffer.from(csv) } as never,
      false,
    );
    expect(result.issues).toHaveLength(1);
    expect(prisma.classOffering.update).not.toHaveBeenCalled();
  });
});
