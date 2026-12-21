import { AuthService } from "./auth.service";

describe("AuthService", () => {
  function createService() {
    const prisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      authToken: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((operations: unknown[]) => Promise.resolve(operations)),
    };
    const jwt = {
      signAsync: jest.fn().mockResolvedValue("access-token"),
    };
    const mail = {
      sendVerification: jest.fn().mockResolvedValue(undefined),
    };
    return {
      prisma,
      service: new AuthService(prisma as never, jwt as never, mail as never),
      mail,
      jwt,
    };
  }

  it("registers a valid student and creates a verification token", async () => {
    const { prisma, service, mail } = createService();
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: "student-1",
      email: "5025241144@student.its.ac.id",
    });

    const result = await service.register({
      name: "Test Student",
      email: "5025241144@student.its.ac.id",
      password: "Password123",
      religion: "ISLAM",
    });

    expect(result.message).toContain("Registration successful");
    expect(prisma.authToken.create).toHaveBeenCalled();
    expect(mail.sendVerification).toHaveBeenCalled();
  });

  it("verifies a valid verification token", async () => {
    const { prisma, service } = createService();
    prisma.authToken.findFirst.mockResolvedValue({
      id: "verify-1",
      userId: "student-1",
    });
    prisma.authToken.update.mockResolvedValue({});
    prisma.user.update.mockResolvedValue({});

    const result = await service.verify("verification-token");

    expect(result.message).toBe("Email verified");
  });

  it("returns a profile without password data", async () => {
    const { prisma, service } = createService();
    prisma.user.findUnique.mockResolvedValue({
      id: "student-1",
      name: "Test Student",
      email: "5025241144@student.its.ac.id",
      role: "STUDENT",
      religion: "ISLAM",
    });

    const result = await service.me("student-1");

    expect(result).not.toHaveProperty("passwordHash");
  });

  it("logs in, refreshes, and logs out", async () => {
    const { prisma, service, jwt } = createService();
    const bcrypt = jest.requireActual("bcrypt") as typeof import("bcrypt");
    const passwordHash = await bcrypt.hash("Password123", 4);
    prisma.user.findUnique.mockResolvedValue({
      id: "student-1",
      name: "Test Student",
      email: "5025241144@student.its.ac.id",
      role: "STUDENT",
      religion: "ISLAM",
      passwordHash,
      emailVerifiedAt: new Date(),
    });
    prisma.authToken.create.mockResolvedValue({});
    prisma.authToken.findFirst.mockResolvedValue({
      id: "refresh-1",
      user: {
        id: "student-1",
        email: "5025241144@student.its.ac.id",
        role: "STUDENT",
      },
    });
    prisma.authToken.update.mockResolvedValue({});
    prisma.authToken.updateMany.mockResolvedValue({ count: 1 });

    const response = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };
    const login = await service.login(
      { email: "5025241144@student.its.ac.id", password: "Password123" },
      response as never,
    );
    expect(login.accessToken).toBe("access-token");
    expect(response.cookie).toHaveBeenCalled();

    const refresh = await service.refresh("refresh-token", response as never);
    expect(refresh.accessToken).toBe("access-token");

    const logout = await service.logout("refresh-token", response as never);
    expect(logout.message).toBe("Logged out");
    expect(response.clearCookie).toHaveBeenCalled();
    expect(jwt.signAsync).toHaveBeenCalled();
  });
});
