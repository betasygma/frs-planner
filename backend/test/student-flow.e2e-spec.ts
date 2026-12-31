import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcrypt";
import * as cookieParser from "cookie-parser";
import request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Student flows after admin changes", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminAuth: { Authorization: string };
  let studentAuth: { Authorization: string };
  let studentId: string;
  let courseId: string;
  let termId: string;
  const adminEmail = "admin.flow.e2e@student.its.ac.id";
  const studentEmail = "student.flow.e2e@student.its.ac.id";
  const code = "E2E002";

  const cleanUp = async () => {
    await prisma.user.deleteMany({ where: { email: { in: [adminEmail, studentEmail] } } });
    await prisma.classOffering.deleteMany({ where: { course: { code } } });
    await prisma.course.deleteMany({ where: { code } });
    await prisma.term.deleteMany({ where: { year: 2098 } });
  };

  async function login(email: string) {
    const response = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email, password: "Password123" })
      .expect(201);
    return { Authorization: `Bearer ${response.body.accessToken}` };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
    await cleanUp();

    const passwordHash = await bcrypt.hash("Password123", 4);
    await prisma.user.create({
      data: { email: adminEmail, name: "Admin Flow", role: "ADMIN", emailVerifiedAt: new Date(), passwordHash },
    });
    studentId = (
      await prisma.user.create({
        data: { email: studentEmail, name: "Student Flow", role: "STUDENT", emailVerifiedAt: new Date(), passwordHash },
      })
    ).id;
    courseId = (await prisma.course.create({ data: { code, name: "E2E Flow", sks: 3, semester: 1, type: "CORE" } })).id;
    termId = (await prisma.term.create({ data: { year: 2098, type: "GASAL", isActive: true } })).id;
    adminAuth = await login(adminEmail);
    studentAuth = await login(studentEmail);
  });

  afterAll(async () => {
    await cleanUp();
    await app.close();
  });

  it("toggles the email subscription and reports it in /auth/me", async () => {
    const http = app.getHttpServer();
    await request(http).patch("/api/admin/subscription").send({ subscribed: true }).expect(401);
    await request(http).patch("/api/admin/subscription").set(studentAuth).send({ subscribed: "yes" }).expect(400);
    await request(http).patch("/api/admin/subscription").set(studentAuth).send({ subscribed: true }).expect(200);
    const on = await request(http).get("/api/auth/me").set(studentAuth).expect(200);
    expect(on.body.subscribed).toBe(true);
    await request(http).patch("/api/admin/subscription").set(studentAuth).send({ subscribed: false }).expect(200);
    const off = await request(http).get("/api/auth/me").set(studentAuth).expect(200);
    expect(off.body.subscribed).toBe(false);
  });

  it("marks a scheme OUTDATED after the admin changes a class, and keeps it on duplicates", async () => {
    const http = app.getHttpServer();
    const offering = await request(http)
      .post("/api/admin/offerings")
      .set(adminAuth)
      .send({
        termId, courseCode: code, className: "A", day: "SENIN",
        startTime: "07:00", endTime: "09:30", room: "IF-101", language: "ID", lecturerCodes: [],
      })
      .expect(201);

    const scheme = await request(http)
      .post("/api/schemes").set(studentAuth).send({ name: "Flow", termId }).expect(201);
    const added = await request(http)
      .post(`/api/schemes/${scheme.body.id}/items/${offering.body.id}`).set(studentAuth).expect(201);
    expect(added.body.status).toBe("OK");

    await request(http)
      .patch(`/api/admin/offerings/${offering.body.id}`).set(adminAuth).send({ room: "IF-202" }).expect(200);

    const outdated = await request(http).get(`/api/schemes/${scheme.body.id}`).set(studentAuth).expect(200);
    expect(outdated.body.status).toBe("OUTDATED");
    expect(outdated.body.reason).toContain("berubah");

    const copy = await request(http)
      .post(`/api/schemes/${scheme.body.id}/duplicate`).set(studentAuth).expect(201);
    expect(copy.body.status).toBe("OUTDATED");

    await request(http)
      .delete(`/api/schemes/${scheme.body.id}/items/${offering.body.id}`).set(studentAuth).expect(200);
    await request(http)
      .post(`/api/schemes/${scheme.body.id}/items/${offering.body.id}`).set(studentAuth).expect(201);
    const confirmed = await request(http).get(`/api/schemes/${scheme.body.id}`).set(studentAuth).expect(200);
    expect(confirmed.body.status).toBe("OK");
  });

  it("paginates grades, schemes, terms, and schedule changes", async () => {
    const http = app.getHttpServer();
    const meta = { page: 1, limit: 1, total: expect.any(Number), totalPages: expect.any(Number) };
    for (const [path, auth] of [
      ["/api/grades?", studentAuth],
      ["/api/schemes?", studentAuth],
      ["/api/admin/terms?", adminAuth],
      [`/api/admin/changes?termId=${termId}&`, adminAuth],
    ] as const) {
      const page = await request(http).get(`${path}limit=1`).set(auth).expect(200);
      expect(page.body.meta).toEqual(meta);
      expect(page.body.data.length).toBeLessThanOrEqual(1);
      await request(http).get(`${path}limit=101`).set(auth).expect(400);
      await request(http).get(`${path}page=0`).set(auth).expect(400);
    }
  });

  it("blocks download of attachments on hidden comments", async () => {
    const http = app.getHttpServer();
    const thread = await prisma.thread.create({
      data: { courseId, lecturerKey: "e2e-flow", createdById: studentId },
    });
    const comment = await prisma.comment.create({
      data: {
        threadId: thread.id,
        authorId: studentId,
        body: "komentar uji",
        attachments: {
          create: { storedName: "e2e-flow-hidden.png", originalName: "a.png", mimeType: "image/png", size: 1 },
        },
      },
      include: { attachments: true },
    });
    const attachmentId = comment.attachments[0].id;

    await request(http).patch(`/api/admin/comments/${comment.id}/hide`).set(studentAuth).send({ reason: "x" }).expect(403);
    await request(http).patch(`/api/admin/comments/${comment.id}/hide`).set(adminAuth).send({ reason: "" }).expect(400);
    await request(http).patch(`/api/admin/comments/${comment.id}/hide`).set(adminAuth).send({ reason: "Tidak pantas" }).expect(200);

    await request(http).get(`/api/attachments/${attachmentId}`).set(studentAuth).expect(404);
    const view = await request(http).get(`/api/threads/${thread.id}`).set(studentAuth).expect(200);
    const hidden = JSON.stringify(view.body);
    expect(hidden).toContain("Tidak pantas");
    expect(hidden).not.toContain("komentar uji");
  });
});