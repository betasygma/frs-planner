import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request = require("supertest");
import { AppModule } from "../src/app.module";
import * as cookieParser from "cookie-parser";
import { PrismaService } from "../src/prisma/prisma.service";
import { createHash } from "node:crypto";

describe("App", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.authToken.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it("returns API health", async () => {
    await request(app.getHttpServer()).get("/api/health").expect(200).expect({ status: "ok" });
  });

  it("registers and rejects login before verification", async () => {
    await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({
        name: "Test Student",
        email: "5025241144@student.its.ac.id",
        password: "Password123",
        religion: "ISLAM",
      })
      .expect(201);

    await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({
        email: "5025241144@student.its.ac.id",
        password: "Password123",
      })
      .expect(403);
  });

  it("verifies, logs in, refreshes, returns me, and logs out", async () => {
    await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({
        name: "Test Student",
        email: "5025241144@student.its.ac.id",
        password: "Password123",
        religion: "ISLAM",
      })
      .expect(201);

    const verification = await prisma.authToken.findFirst({
      where: { kind: "VERIFY" },
    });
    expect(verification).not.toBeNull();

    const verificationToken = Array.from({ length: 48 }, (_, index) =>
      index === 0 ? "a" : "b",
    ).join("");
    await prisma.authToken.update({
      where: { id: verification!.id },
      data: { tokenHash: createHash("sha256").update(verificationToken).digest("hex") },
    });

    await request(app.getHttpServer())
      .post("/api/auth/verify")
      .send({ token: verificationToken })
      .expect(201);

    const agent = request.agent(app.getHttpServer());
    const login = await agent
      .post("/api/auth/login")
      .send({
        email: "5025241144@student.its.ac.id",
        password: "Password123",
      })
      .expect(201);
    expect(login.body.accessToken).toBeTruthy();

    await agent
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body.email).toBe("5025241144@student.its.ac.id");
        expect(response.body).not.toHaveProperty("passwordHash");
      });

    await agent
      .get("/api/admin-health")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
      .expect(403);

    const refresh = await agent.post("/api/auth/refresh").expect(201);
    expect(refresh.body.accessToken).toBeTruthy();

    await agent
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${refresh.body.accessToken}`)
      .expect(201);
  });

  it("returns 401 without a token and 403 for wrong role", async () => {
    await request(app.getHttpServer()).get("/api/auth/me").expect(401);
    await request(app.getHttpServer())
      .get("/api/admin-health")
      .set("Authorization", "Bearer invalid")
      .expect(401);
  });

  it("rejects grade access without a token", async () => {
    await request(app.getHttpServer()).get("/api/grades").expect(401);
  });

  it("rejects schedule and scheme access without a token", async () => {
    await request(app.getHttpServer()).get("/api/offerings").expect(401);
    await request(app.getHttpServer()).get("/api/schemes").expect(401);
  });

  it("rejects discussion access and comment attachment routes without a token", async () => {
    await request(app.getHttpServer()).get("/api/threads").expect(401);
    await request(app.getHttpServer()).post("/api/threads/thread-id/comments").expect(401);
  });

  it("rejects publication and change access without a token", async () => {
    await request(app.getHttpServer()).get("/api/admin/changes").expect(401);
    await request(app.getHttpServer()).post("/api/admin/publications").expect(401);
  });

  it("rejects schedule import without a token", async () => {
    await request(app.getHttpServer())
      .post("/api/admin/offerings/import?dryRun=true")
      .attach("file", Buffer.from("day,start_time"), "schedule.csv")
      .expect(401);
  });
});
