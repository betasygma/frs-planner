import { BadRequestException } from "@nestjs/common";
import { PublicationService } from "./publication.service";

describe("PublicationService", () => {
  it("rejects publication when no unpublished changes exist", async () => {
    const prisma = {
      term: { findUnique: jest.fn().mockResolvedValue({ id: "term-1" }) },
      scheduleChange: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const mailService = { sendSchedulePublication: jest.fn() };
    const service = new PublicationService(prisma as never, mailService as never);

    await expect(
      service.publish("admin-1", { termId: "term-1", message: "Jadwal diperbarui" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
