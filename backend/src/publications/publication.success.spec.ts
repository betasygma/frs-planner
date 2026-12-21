import { PublicationService } from "./publication.service";

describe("PublicationService success flow", () => {
  it("creates a publication and combines affected and subscribed recipients", async () => {
    const publication = {
      id: "publication-1",
      termId: "term-1",
      message: "Updated",
      createdAt: new Date(),
    };
    const prisma = {
      term: { findUnique: jest.fn().mockResolvedValue({ id: "term-1" }) },
      scheduleChange: {
        findMany: jest.fn().mockResolvedValue([
          { id: "change-1", offeringId: "offering-1", summary: "Class updated" },
        ]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      publication: { create: jest.fn().mockResolvedValue(publication) },
      scheme: {
        findMany: jest.fn().mockResolvedValue([{ userId: "student-1" }]),
      },
      user: {
        findMany: jest.fn().mockResolvedValue([
          { id: "student-2", email: "student2@example.com" },
        ]),
        findUnique: jest.fn().mockResolvedValue({
          id: "student-1",
          email: "student1@example.com",
        }),
      },
    };
    const mail = { sendSchedulePublication: jest.fn().mockResolvedValue(undefined) };
    const service = new PublicationService(prisma as never, mail as never);

    const result = await service.publish("admin-1", {
      termId: "term-1",
      message: "Updated",
    });

    expect(result.changeCount).toBe(1);
    expect(result.recipientCount).toBe(2);
    expect(mail.sendSchedulePublication).toHaveBeenCalledTimes(2);
  });
});
