import { BadRequestException } from "@nestjs/common";
import { ImportService, parseImportCsv } from "./import.service";

describe("Schedule CSV import", () => {
  it("parses schedule rows and semicolon lecturer codes", () => {
    const csv = [
      "day,start_time,end_time,course_alias,program,class_name,language,lecturer_codes,room",
      "Senin,07:00,09:30,KKA,IF,B,ID,CF;DA,IF-101",
    ].join("\n");

    const rows = parseImportCsv(Buffer.from(csv));

    expect(rows).toHaveLength(1);
    expect(rows[0].lecturerCodes).toEqual(["CF", "DA"]);
    expect(rows[0].line).toBe(2);
  });

  it("requires the documented CSV header", () => {
    expect(() =>
      parseImportCsv(Buffer.from("day,start_time\nSenin,07:00")),
    ).toThrow(BadRequestException);
  });

  it("supports quoted CSV fields", () => {
    const csv = [
      "day,start_time,end_time,course_alias,program,class_name,language,lecturer_codes,room",
      'Selasa,09:40,12:10,PS,IF,"IF, RPL, RKA",ID,,TW1 Lt.',
    ].join("\n");

    const rows = parseImportCsv(Buffer.from(csv));

    expect(rows[0].className).toBe("IF, RPL, RKA");
  });

  it("returns dry-run counts without applying rows", async () => {
    const csv = [
      "day,start_time,end_time,course_alias,program,class_name,language,lecturer_codes,room",
      "Senin,07:00,09:30,KKA,IF,B,ID,CF,IF-101",
    ].join("\n");
    const prisma = {
      term: { findFirst: jest.fn().mockResolvedValue({ id: "term-1" }) },
      courseAlias: {
        findUnique: jest.fn()
          .mockResolvedValueOnce({ courseId: "course-1", course: { sks: 3 } }),
      },
      classOffering: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    };
    const service = new ImportService(prisma as never);
    const result = await service.importFile({
      originalname: "schedule.csv",
      buffer: Buffer.from(csv),
    } as never, true);

    expect(result.created).toBe(1);
    expect(result.updated).toBe(0);
  });

  it("creates a new offering outside dry-run mode", async () => {
    const csv = [
      "day,start_time,end_time,course_alias,program,class_name,language,lecturer_codes,room",
      "Senin,07:00,09:30,KKA,IF,B,ID,CF,IF-101",
    ].join("\n");
    const offering = { id: "offering-1" };
    const lecturer = { id: "lecturer-1", code: "CF", name: "Lecturer" };
    const prisma = {
      term: { findFirst: jest.fn().mockResolvedValue({ id: "term-1" }) },
      courseAlias: {
        findUnique: jest.fn().mockResolvedValue({ courseId: "course-1", course: { sks: 3 } }),
      },
      classOffering: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(offering),
      },
      lecturer: { upsert: jest.fn().mockResolvedValue(lecturer) },
      meeting: { create: jest.fn().mockResolvedValue({ id: "meeting-1" }) },
      offeringLecturer: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
      scheduleChange: { create: jest.fn().mockResolvedValue({ id: "change-1" }) },
    };
    const service = new ImportService(prisma as never);
    const result = await service.importFile({
      originalname: "schedule.csv",
      buffer: Buffer.from(csv),
    } as never, false);

    expect(result.created).toBe(1);
  });

  it("updates an existing offering and creates a publication change", async () => {
    const csv = [
      "day,start_time,end_time,course_alias,program,class_name,language,lecturer_codes,room",
      "Senin,07:00,09:30,KKA,IF,B,EN,CF,IF-102",
    ].join("\n");
    const lecturer = { id: "lecturer-1", code: "CF", name: "Lecturer" };
    const prisma = {
      term: { findFirst: jest.fn().mockResolvedValue({ id: "term-1" }) },
      courseAlias: {
        findUnique: jest.fn().mockResolvedValue({
          courseId: "course-1",
          course: { code: "IF1", sks: 3 },
        }),
      },
      classOffering: {
        findUnique: jest.fn().mockResolvedValue({
          id: "offering-1",
          endMin: 570,
          room: "IF-101",
          language: "ID",
          lecturers: [],
          meetings: [],
        }),
        update: jest.fn().mockResolvedValue({ id: "offering-1" }),
      },
      lecturer: { upsert: jest.fn().mockResolvedValue(lecturer) },
      meeting: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: "meeting-1" }),
      },
      offeringLecturer: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      scheduleChange: { create: jest.fn().mockResolvedValue({ id: "change-1" }) },
    };
    const service = new ImportService(prisma as never);
    const result = await service.importFile({
      originalname: "schedule.csv",
      buffer: Buffer.from(csv),
    } as never, false);

    expect(result.updated).toBe(1);
  });

  it("reports non-IF rows and unknown aliases as issues", async () => {
    const csv = [
      "day,start_time,end_time,course_alias,program,class_name,language,lecturer_codes,room",
      "Senin,07:00,09:30,UNKNOWN,RKA,B,ID,CF,IF-101",
      "Senin,07:00,09:30,UNKNOWN,IF,B,ID,CF,IF-101",
    ].join("\n");
    const prisma = {
      term: { findFirst: jest.fn().mockResolvedValue({ id: "term-1" }) },
      courseAlias: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const service = new ImportService(prisma as never);
    const result = await service.importFile({
      originalname: "schedule.csv",
      buffer: Buffer.from(csv),
    } as never, true);

    expect(result.issues).toHaveLength(2);
  });

  it("does not apply time changes through CSV imports", async () => {
    const csv = [
      "day,start_time,end_time,course_alias,program,class_name,language,lecturer_codes,room",
      "Senin,07:00,10:00,KKA,IF,B,ID,CF,IF-101",
    ].join("\n");
    const prisma = {
      term: { findFirst: jest.fn().mockResolvedValue({ id: "term-1" }) },
      courseAlias: {
        findUnique: jest.fn().mockResolvedValue({ courseId: "course-1", course: { sks: 3 } }),
      },
      classOffering: {
        findUnique: jest.fn().mockResolvedValue({
          id: "offering-1",
          endMin: 570,
          room: "IF-101",
          language: "ID",
        }),
        update: jest.fn(),
      },
    };
    const service = new ImportService(prisma as never);
    const result = await service.importFile({
      originalname: "schedule.csv",
      buffer: Buffer.from(csv),
    } as never, false);

    expect(result.issues[0].message).toContain("Change class times");
    expect(prisma.classOffering.update).not.toHaveBeenCalled();
  });
});
