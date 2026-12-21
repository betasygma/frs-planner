import { Injectable, Logger } from "@nestjs/common";
import * as nodemailer from "nodemailer";

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async sendVerification(email: string, token: string): Promise<void> {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "localhost",
      port: Number(process.env.SMTP_PORT ?? "1025"),
      secure: false,
    });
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
}
