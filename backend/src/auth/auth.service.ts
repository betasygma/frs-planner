import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { createHash, randomBytes } from "node:crypto";
import * as bcrypt from "bcrypt";
import { Response } from "express";
import { PrismaService } from "../prisma/prisma.service";
import { MailService } from "../mail/mail.service";
import { LoginDto, RegisterDto } from "./dto";

const REFRESH_COOKIE = "refresh_token";

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
  ) {}

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private setRefreshCookie(response: Response, token: string): void {
    response.cookie(REFRESH_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/api/auth",
    });
  }

  private clearRefreshCookie(response: Response): void {
    response.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api/auth",
    });
  }

  private async issueRefreshToken(userId: string): Promise<string> {
    const token = randomBytes(48).toString("hex");
    await this.prisma.authToken.create({
      data: {
        userId,
        kind: "REFRESH",
        tokenHash: this.hashToken(token),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    return token;
  }

  private async issueAccessToken(user: { id: string; email: string; role: "STUDENT" | "ADMIN" }): Promise<string> {
    return this.jwtService.signAsync(
      { sub: user.id, email: user.email, role: user.role },
      {
        expiresIn: "15m",
        secret: process.env.JWT_ACCESS_SECRET ?? "development-access-secret",
      },
    );
  }

  async register(dto: RegisterDto): Promise<{ message: string }> {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException("Email already registered");

    const nrp = dto.email.slice(0, 10);
    const entryYear = 2000 + Number(nrp.slice(4, 6));
    const entryTerm = nrp[6] === "1" ? "GASAL" : "GENAP";
    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        nrp,
        passwordHash,
        role: "STUDENT",
        religion: dto.religion,
        entryYear,
        entryTerm,
      },
    });

    const verificationToken = randomBytes(48).toString("hex");
    await this.prisma.authToken.create({
      data: {
        userId: user.id,
        kind: "VERIFY",
        tokenHash: this.hashToken(verificationToken),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    await this.mailService.sendVerification(user.email, verificationToken);

    return { message: "Registration successful. Check Mailpit to verify the account." };
  }

  async verify(token: string): Promise<{ message: string }> {
    const tokenHash = this.hashToken(token);
    const record = await this.prisma.authToken.findFirst({
      where: {
        kind: "VERIFY",
        tokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (!record) throw new UnauthorizedException("Invalid or expired verification token");

    await this.prisma.$transaction([
      this.prisma.authToken.update({
        where: { id: record.id },
        data: { revokedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      }),
    ]);

    return { message: "Email verified" };
  }

  async login(dto: LoginDto, response: Response): Promise<{ accessToken: string }> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException("Invalid email or password");
    }
    if (!user.emailVerifiedAt) {
      throw new ForbiddenException("Email has not been verified");
    }

    const accessToken = await this.issueAccessToken(user);
    const refreshToken = await this.issueRefreshToken(user.id);
    this.setRefreshCookie(response, refreshToken);
    return { accessToken };
  }

  async refresh(refreshToken: string | undefined, response: Response): Promise<{ accessToken: string }> {
    if (!refreshToken) throw new UnauthorizedException();

    const record = await this.prisma.authToken.findFirst({
      where: {
        kind: "REFRESH",
        tokenHash: this.hashToken(refreshToken),
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });
    if (!record) throw new UnauthorizedException();

    await this.prisma.authToken.update({
      where: { id: record.id },
      data: { revokedAt: new Date() },
    });

    const newRefreshToken = await this.issueRefreshToken(record.user.id);
    this.setRefreshCookie(response, newRefreshToken);
    const accessToken = await this.issueAccessToken(record.user);
    return { accessToken };
  }

  async logout(refreshToken: string | undefined, response: Response): Promise<{ message: string }> {
    if (refreshToken) {
      await this.prisma.authToken.updateMany({
        where: { kind: "REFRESH", tokenHash: this.hashToken(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    this.clearRefreshCookie(response);
    return { message: "Logged out" };
  }

  async me(userId: string): Promise<{ id: string; name: string; email: string; role: "STUDENT" | "ADMIN"; religion: string | null; subscribed: boolean }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true, religion: true, subscribed: true },
    });
    if (!user) throw new UnauthorizedException();
    return user;
  }
}
