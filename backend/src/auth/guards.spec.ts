import { ExecutionContext, ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { RolesGuard } from "./roles.guard";

function createContext(headers: Record<string, string> = {}): ExecutionContext {
  const request: { headers: Record<string, string> } = { headers };
  return {
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe("authentication guards", () => {
  it("allows public routes without validating tokens", async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(true) } as unknown as Reflector;
    const jwt = { verifyAsync: jest.fn() } as unknown as JwtService;
    const guard = new JwtAuthGuard(jwt, reflector);
    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it.each([undefined, "Basic token"])("rejects requests without a bearer token (%s)", async (authorization) => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
    const jwt = { verifyAsync: jest.fn() } as unknown as JwtService;
    const guard = new JwtAuthGuard(jwt, reflector);
    await expect(guard.canActivate(createContext(authorization ? { authorization } : {})))
      .rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("attaches a verified user and rejects an invalid token", async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
    const user = { sub: "user-1", email: "student@example.com", role: "STUDENT" as const };
    const jwt = { verifyAsync: jest.fn().mockResolvedValue(user) } as unknown as JwtService;
    const guard = new JwtAuthGuard(jwt, reflector);
    const context = createContext({ authorization: "Bearer token" });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(jwt.verifyAsync).toHaveBeenCalledWith("token", expect.objectContaining({ secret: expect.any(String) }));

    (jwt.verifyAsync as jest.Mock).mockRejectedValueOnce(new Error("invalid"));
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("allows unannotated routes and validates required roles", () => {
    const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const context = createContext();
    reflector.getAllAndOverride = jest.fn().mockReturnValue(undefined);
    expect(guard.canActivate(context)).toBe(true);

    reflector.getAllAndOverride = jest.fn().mockReturnValue(["ADMIN"]);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    const adminContext = {
      ...context,
      switchToHttp: () => ({ getRequest: () => ({ headers: {}, user: { role: "ADMIN" } }) }),
    } as ExecutionContext;
    expect(guard.canActivate(adminContext)).toBe(true);
  });
});
