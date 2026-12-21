jest.mock("nodemailer", () => ({
  createTransport: jest.fn(() => ({
    sendMail: jest.fn().mockResolvedValue({ messageId: "test" }),
  })),
}));

import { MailService } from "./mail.service";

describe("MailService", () => {
  it("sends verification and schedule emails", async () => {
    const service = new MailService();

    await expect(
      service.sendVerification("student@example.com", "verification-token"),
    ).resolves.toBeUndefined();
    await expect(
      service.sendSchedulePublication(
        "student@example.com",
        "Jadwal diperbarui",
        ["Kelas IF1 diperbarui"],
      ),
    ).resolves.toBeUndefined();
  });
});
