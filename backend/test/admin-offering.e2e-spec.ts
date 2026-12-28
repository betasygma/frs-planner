import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcrypt";
import * as cookieParser from "cookie-parser";
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Admin offering CRUD", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let termId: string;
  const email = "admin.e2e@student.its.ac.id";
  const code = "E2E001";

  const cleanUp = async () => {
    await prisma.classOffering.deleteMany({ where: { course: { code } } });
    await prisma.course.deleteMany({ where: { code } });
    await prisma.term.deleteMany({ where: { year: 2099 } });
    await prisma.user.deleteMany({ where: { email } });
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
    await cleanUp();
    await prisma.user.create({
      data: {
        email, name: "Admin", role: "ADMIN", emailVerifiedAt: new Date(),
        passwordHash: await bcrypt.hash("Password123", 4),
      },
    });
    await prisma.course.create({ data: { code, name: "E2E", sks: 3, semester: 1, type: "CORE" } });
    termId = (await prisma.term.create({ data: { year: 2099, type: "GASAL" } })).id;
    const login = await request(app.getHttpServer())
      .post("/api/auth/login").send({ email, password: "Password123" }).expect(201);
    token = login.body.accessToken;
  });

  afterAll(async () => {
    await cleanUp();
    await app.close();
  });

  it("creates, updates, deletes and recreates a class", async () => {
    const http = app.getHttpServer();
    const auth = { Authorization: `Bearer ${token}` };
    const body = {
      termId, courseCode: code, className: "A", day: "SENIN",
      startTime: "07:00", endTime: "09:30", room: "IF-101", language: "ID", lecturerCodes: [],
    };
    const created = await request(http).post("/api/admin/offerings").set(auth).send(body).expect(201);
    await request(http).post("/api/admin/offerings").set(auth).send(body).expect(409);
    await request(http).patch(`/api/admin/offerings/${created.body.id}`).set(auth).send({ room: null }).expect(400);
    const updated = await request(http)
      .patch(`/api/admin/offerings/${created.body.id}`).set(auth).send({ room: "IF-102" }).expect(200);
    expect(updated.body.meetings).toEqual([expect.objectContaining({ room: "IF-102" })]);
    await request(http).delete(`/api/admin/offerings/${created.body.id}`).set(auth).expect(200);
    await request(http).delete(`/api/admin/offerings/${created.body.id}`).set(auth).expect(404);
    const revived = await request(http).post("/api/admin/offerings").set(auth).send(body).expect(201);
    expect(revived.body.id).toBe(created.body.id);
    await request(http).get("/api/admin/terms").set(auth).expect(200);
    await request(http).get("/api/admin/terms").expect(401);
  });
});
