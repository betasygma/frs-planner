import { Injectable, Logger } from "@nestjs/common";
import * as nodemailer from "nodemailer";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private createTransporter() {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "localhost",
      port: Number(process.env.SMTP_PORT ?? "1025"),
      secure: false,
    });
  }

  async sendVerification(email: string, token: string): Promise<void> {
    const transporter = this.createTransporter();
    const verificationUrl = `${process.env.FRONTEND_URL ?? "http://localhost:5173"}/verify?token=${encodeURIComponent(token)}`;

    try {
      await transporter.sendMail({
        from: process.env.MAIL_FROM ?? "FRS Planner <no-reply@localhost>",
        to: email,
        subject: "Verify your FRS Planner account",
        text: `Verify your account: ${verificationUrl}`,
        html: `<p>Verify your account: <a href="${verificationUrl}">${verificationUrl}</a></p>`,
      });
    } catch (error) {
      this.logger.error(`Verification email could not be sent: ${String(error)}`);
    }
  }

  async sendSchedulePublication(
    email: string,
    message: string,
    changes: string[],
  ): Promise<void> {
    const transporter = this.createTransporter();
    const scheduleUrl = `${process.env.FRONTEND_URL ?? "http://localhost:5173"}/schedule`;
    const text = `${message}\n\nPerubahan jadwal:\n${changes.map((change) => `- ${change}`).join("\n")}\n\nLihat jadwal: ${scheduleUrl}`;
    const safeMessage = escapeHtml(message);
    const safeChanges = changes.map(escapeHtml);

    try {
      await transporter.sendMail({
        from: process.env.MAIL_FROM ?? "FRS Planner <no-reply@localhost>",
        to: email,
        subject: "Perubahan jadwal FRS Planner",
        text,
        html: `<p>${safeMessage}</p><h3>Perubahan jadwal</h3><ul>${safeChanges.map((change) => `<li>${change}</li>`).join("")}</ul><p><a href="${scheduleUrl}">Lihat jadwal</a></p>`,
      });
    } catch (error) {
      this.logger.error(`Schedule publication email could not be sent to ${email}: ${String(error)}`);
    }
  }
}
