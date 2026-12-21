jest.mock("nodemailer", () => ({
  createTransport: jest.fn(() => ({
    sendMail: jest.fn().mockResolvedValue({ messageId: "test" }),
  })),
}));

import { MailService } from "./mail.service";
import * as nodemailer from "nodemailer";

describe("MailService", () => {
  it("sends verification and schedule emails", async () => {
    const service = new MailService();

    await expect(
      service.sendVerification("student@example.com", "verification-token"),
    ).resolves.toBeUndefined();
    await expect(
      service.sendSchedulePublication(
        "student@example.com",
        "<script>alert(1)</script>",
        ["<img src=x onerror=alert(1)>"],
      ),
    ).resolves.toBeUndefined();

    const transport = (nodemailer.createTransport as jest.Mock).mock.results.at(-1)?.value;
    const options = transport.sendMail.mock.calls[0][0] as { html: string };
    expect(options.html).not.toContain("<script>");
    expect(options.html).toContain("&lt;script&gt;");
  });

  it("logs and swallows SMTP failures", async () => {
    const createTransport = nodemailer.createTransport as jest.Mock;
    createTransport.mockReturnValueOnce({
      sendMail: jest.fn().mockRejectedValue(new Error("SMTP unavailable")),
    });
    const service = new MailService();

    await expect(service.sendSchedulePublication("student@example.com", "Update", []))
      .resolves.toBeUndefined();
  });
});
