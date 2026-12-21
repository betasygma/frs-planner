import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { Request } from "express";
import { PUBLIC_KEY } from "./decorators";

export interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
    email: string;
    role: "STUDENT" | "ADMIN";
  };
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith("Bearer ")) {
      throw new UnauthorizedException();
    }

    try {
      const payload = await this.jwtService.verifyAsync<AuthenticatedRequest["user"]>(
        authorization.slice(7),
        { secret: process.env.JWT_ACCESS_SECRET ?? "development-access-secret" },
      );
      request.user = payload;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
