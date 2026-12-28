import * as bcrypt from "bcrypt";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  CourseType,
  Day,
  PrismaClient,
  Program,
  Religion,
  TermType,
} from "@prisma/client";

const prisma = new PrismaClient();

function parseCsv(filePath: string): string[][] {
  const text = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === "\"") {
      if (quoted && text[index + 1] === "\"") {
        field += "\"";
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") {
        index += 1;
      }
      row.push(field);
      if (row.some((value) => value.trim() !== "")) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function toMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function toDay(value: string): Day {
  const normalized = value.trim().toUpperCase();
  if (normalized in Day) {
    return normalized as Day;
  }
  throw new Error(`Unknown day: ${value}`);
}

async function seed(): Promise<void> {
  const dataDirectory = path.resolve(__dirname, "../../data");
  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@study-path.local";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "AdminPassword123";

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: "Administrator",
      role: "ADMIN",
      passwordHash: await bcrypt.hash(adminPassword, 12),
      emailVerifiedAt: new Date(),
    },
    create: {
      email: adminEmail,
      name: "Administrator",
      role: "ADMIN",
      passwordHash: await bcrypt.hash(adminPassword, 12),
      emailVerifiedAt: new Date(),
    },
  });

  const term = await prisma.term.upsert({
    where: { year_type: { year: 2026, type: TermType.GASAL } },
    update: { isActive: true },
    create: { year: 2026, type: TermType.GASAL, isActive: true },
  });

  const courseRows = parseCsv(path.join(dataDirectory, "courses.csv"));
  const courseNameMap = new Map<string, string>();

  for (const [code, name, credits, semester, type, minSemester, minCredits] of courseRows.slice(1)) {
    if (!code) continue;
    const courseName = name.trim();
    const normalizedCode = code.startsWith("EF") || code.startsWith("ER") || code.startsWith("EK");
    const religionByCode: Partial<Record<string, Religion>> = {
      UG234901: Religion.ISLAM,
      UG234902: Religion.KRISTEN,
      UG234903: Religion.KATOLIK,
      UG234904: Religion.HINDU,
      UG234905: Religion.BUDDHA,
      UG234906: Religion.KHONGHUCU,
    };
    const isGateCourse = ["Kerja Praktik", "Magang", "Proyek Puncak", "Proposal Tugas Akhir", "Tugas Akhir"].includes(courseName);

    const course = await prisma.course.upsert({
      where: { code },
      update: {
        name: courseName,
        sks: Number.parseInt(credits, 10),
        semester: Number.parseInt(semester, 10),
        type: type.toLowerCase() === "elective" ? CourseType.ELECTIVE : CourseType.CORE,
        minSemester: isGateCourse ? (courseName === "Kerja Praktik" || courseName === "Magang" ? 6 : 0) : Number.parseInt(minSemester || "0", 10),
        maxSemester: courseName === "Proyek Puncak" ? 7 : null,
        minSks: isGateCourse && (courseName === "Kerja Praktik" || courseName === "Magang") ? 90 : 0,
        minDeptSks: courseName === "Proposal Tugas Akhir" ? 100 : 0,
        isDepartmental: normalizedCode,
        religion: religionByCode[code] ?? null,
      },
      create: {
        code,
        name: courseName,
        sks: Number.parseInt(credits, 10),
        semester: Number.parseInt(semester, 10),
        type: type.toLowerCase() === "elective" ? CourseType.ELECTIVE : CourseType.CORE,
        minSemester: isGateCourse ? (courseName === "Kerja Praktik" || courseName === "Magang" ? 6 : 0) : Number.parseInt(minSemester || "0", 10),
        maxSemester: courseName === "Proyek Puncak" ? 7 : null,
        minSks: isGateCourse && (courseName === "Kerja Praktik" || courseName === "Magang") ? 90 : 0,
        minDeptSks: courseName === "Proposal Tugas Akhir" ? 100 : 0,
        isDepartmental: normalizedCode,
        religion: religionByCode[code] ?? null,
      },
    });
    courseNameMap.set(normalizeName(courseName), course.id);
  }

  const prerequisiteRows = parseCsv(path.join(dataDirectory, "prerequisites.csv"));
  for (const [prereqCode, courseCode] of prerequisiteRows.slice(1)) {
    if (!prereqCode || !courseCode) continue;
    const prereq = await prisma.course.findUnique({ where: { code: prereqCode } });
    const course = await prisma.course.findUnique({ where: { code: courseCode } });
    if (!prereq || !course) continue;
    await prisma.prerequisite.upsert({
      where: { courseId_prereqId: { courseId: course.id, prereqId: prereq.id } },
      update: {},
      create: { courseId: course.id, prereqId: prereq.id },
    });
  }

  const aliasRows = parseCsv(path.join(dataDirectory, "course-aliases.csv"));
  for (const [alias, program, courseName, sks, semester] of aliasRows.slice(1)) {
    if (!alias || !courseName) continue;
    let courseId = courseNameMap.get(normalizeName(courseName));
    if (!courseId) {
      const corrections: Record<string, string> = {
        "Pemelajaran Mesin": "Pembelajaran Mesin",
        "Antarjaringan": "Teknologi Antar Jaringan",
        "Topik Khusus": "T.K.",
      };
      const correctedName = Object.entries(corrections).find(([key]) =>
        normalizeName(courseName).includes(normalizeName(key)),
      )?.[1];
      if (correctedName) {
        courseId = courseNameMap.get(normalizeName(correctedName));
      }
    }
    if (!courseId) continue;
    await prisma.courseAlias.upsert({
      where: { alias_program: { alias, program: program as Program } },
      update: { courseId },
      create: { alias, program: program as Program, courseId },
    });
  }

  const lecturerRows = parseCsv(path.join(dataDirectory, "lecturers.csv"));
  for (const [code, name] of lecturerRows.slice(1)) {
    if (!code) continue;
    await prisma.lecturer.upsert({
      where: { code },
      update: { name },
      create: { code, name },
    });
  }

  const scheduleRows = parseCsv(path.join(dataDirectory, "schedule-gasal-2026.csv"));
  for (const [day, startTime, endTime, alias, program, className, language, lecturerCodes, room] of scheduleRows.slice(1)) {
    if (!alias || program !== "IF") continue;

    let courseAlias = await prisma.courseAlias.findUnique({
      where: { alias_program: { alias, program: Program.IF } },
    });
    if (!courseAlias) {
      courseAlias = await prisma.courseAlias.findUnique({
        where: { alias_program: { alias, program: Program.ALL } },
      });
    }
    if (!courseAlias) continue;

    const lecturerCodeList = lecturerCodes
      .split(";")
      .map((code) => code.trim())
      .filter((code) => code !== "");
    const lecturers = [];
    for (const code of lecturerCodeList) {
      const lecturer = await prisma.lecturer.upsert({
        where: { code },
        update: {},
        create: { code, name: code },
      });
      lecturers.push(lecturer);
    }
    lecturers.sort((first, second) => first.id.localeCompare(second.id));

    const course = await prisma.course.findUnique({ where: { id: courseAlias.courseId } });
    if (!course) continue;

    const startMin = toMinutes(startTime);
    const endMin = toMinutes(endTime);
    const offering = await prisma.classOffering.upsert({
      where: {
        termId_courseId_className_day_startMin: {
          termId: term.id,
          courseId: course.id,
          className,
          day: toDay(day),
          startMin,
        },
      },
      update: {
        endMin,
        room,
        language,
        program: Program.IF,
        sks: course.sks,
        lecturerKey: lecturers.map((lecturer) => lecturer.id).sort().join("+"),
      },
      create: {
        termId: term.id,
        courseId: course.id,
        program: Program.IF,
        className,
        language,
        sks: course.sks,
        day: toDay(day),
        startMin,
        endMin,
        room,
        lecturerKey: lecturers.map((lecturer) => lecturer.id).sort().join("+"),
      },
    });

    const meeting = await prisma.meeting.findFirst({
      where: { offeringId: offering.id, day: toDay(day), startMin, endMin, room },
    });
    if (!meeting) {
      await prisma.meeting.create({
        data: { offeringId: offering.id, day: toDay(day), startMin, endMin, room },
      });
    }

    await prisma.offeringLecturer.deleteMany({ where: { offeringId: offering.id } });
    for (const lecturer of lecturers) {
      await prisma.offeringLecturer.create({
        data: { offeringId: offering.id, lecturerId: lecturer.id },
      });
    }
  }

  console.log(`Seeded admin ${admin.email} and term ${term.year} ${term.type}.`);
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
