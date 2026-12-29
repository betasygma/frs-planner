import { BadRequestException, Injectable } from "@nestjs/common";
import { ChangeType, Day, Program } from "@prisma/client";
import { Express } from "express";
import { PrismaService } from "../prisma/prisma.service";

export interface ScheduleImportRow {
  day: string;
  startTime: string;
  endTime: string;
  courseAlias: string;
  program: string;
  className: string;
  language: string;
  lecturerCodes: string[];
  room: string;
  line: number;
}

export interface ScheduleImportIssue {
  line: number;
  message: string;
}

export interface ScheduleImportResult {
  dryRun: boolean;
  created: number;
  updated: number;
  unchanged: number;
  issues: ScheduleImportIssue[];
}

export function parseImportCsv(buffer: Buffer): ScheduleImportRow[] {
  const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (lines.length < 2) throw new BadRequestException("CSV must include a header and at least one row");

  const parseLine = (line: string): string[] => {
    const fields: string[] = [];
    let field = "";
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const character = line[index];
      if (character === "\"") {
        if (quoted && line[index + 1] === "\"") {
          field += "\"";
          index += 1;
        } else {
          quoted = !quoted;
        }
      } else if (character === "," && !quoted) {
        fields.push(field);
        field = "";
      } else {
        field += character;
      }
    }
    fields.push(field);
    return fields;
  };

  const headers = parseLine(lines[0]).map((header) => header.trim());
  const required = [
    "day",
    "start_time",
    "end_time",
    "course_alias",
    "program",
    "class_name",
    "language",
    "lecturer_codes",
    "room",
  ];
  for (const header of required) {
    if (!headers.includes(header)) throw new BadRequestException(`CSV missing required column: ${header}`);
  }

  return lines.slice(1).map((line, index) => {
    const values = parseLine(line);
    const row = Object.fromEntries(headers.map((header, columnIndex) => [header, values[columnIndex]?.trim() ?? ""]));
    return {
      day: row.day,
      startTime: row.start_time,
      endTime: row.end_time,
      courseAlias: row.course_alias,
      program: row.program,
      className: row.class_name,
      language: row.language,
      lecturerCodes: row.lecturer_codes
        ? row.lecturer_codes.split(";").map((code: string) => code.trim()).filter((code: string) => code !== "")
        : [],
      room: row.room,
      line: index + 2,
    };
  });
}

@Injectable()
export class ImportService {
  constructor(private readonly prisma: PrismaService) {}

  private toMinutes(value: string): number | null {
    const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value);
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  }

  private toDay(value: string): Day | null {
    const normalized = value.trim().toUpperCase();
    return Object.values(Day).includes(normalized as Day) ? normalized as Day : null;
  }

  async importFile(file: Express.Multer.File | undefined, dryRun: boolean): Promise<ScheduleImportResult> {
    if (!file) throw new BadRequestException("CSV file is required");
    if (!file.originalname.toLowerCase().endsWith(".csv")) {
      throw new BadRequestException("Only CSV files are accepted");
    }

    const rows = parseImportCsv(file.buffer);
    const term = await this.prisma.term.findFirst({
      where: { isActive: true },
      orderBy: [{ year: "desc" }, { type: "desc" }],
    });
    if (!term) throw new BadRequestException("No active term");

    let created = 0;
    let updated = 0;
    let unchanged = 0;
    const issues: ScheduleImportIssue[] = [];

    for (const row of rows) {
      if (row.program !== "IF") {
        issues.push({ line: row.line, message: "Only program IF is accepted" });
        continue;
      }
      const day = this.toDay(row.day);
      const startMin = this.toMinutes(row.startTime);
      const endMin = this.toMinutes(row.endTime);
      if (!day || startMin === null || endMin === null || endMin <= startMin) {
        issues.push({ line: row.line, message: "Invalid day or time range" });
        continue;
      }

      let alias = await this.prisma.courseAlias.findUnique({
        where: { alias_program: { alias: row.courseAlias, program: Program.IF } },
        include: { course: true },
      });
      if (!alias) {
        alias = await this.prisma.courseAlias.findUnique({
          where: { alias_program: { alias: row.courseAlias, program: Program.ALL } },
          include: { course: true },
        });
      }
      if (!alias) {
        issues.push({ line: row.line, message: `Unknown course alias: ${row.courseAlias}` });
        continue;
      }

      const existing = await this.prisma.classOffering.findUnique({
        where: {
          termId_courseId_className_day_startMin: {
            termId: term.id,
            courseId: alias.courseId,
            className: row.className,
            day,
            startMin,
          },
        },
        include: { lecturers: { include: { lecturer: true } }, meetings: true },
      });

      if (existing?.deletedAt) {
        issues.push({ line: row.line, message: "Class was deleted; recreate it through offering CRUD" });
        continue;
      }

      if (existing && existing.endMin !== endMin) {
        issues.push({
          line: row.line,
          message: "Change class times through offering CRUD, not CSV import",
        });
        continue;
      }

      const codes = [...new Set(row.lecturerCodes)].sort();

      // Dry run dan commit memakai daftar perubahan yang sama.
      const diffs: string[] = [];
      if (existing) {
        const roomChanged = existing.room !== row.room || existing.meetings.some(
          (meeting) => meeting.day === day && meeting.startMin === startMin && meeting.room !== row.room,
        );
        const currentCodes = existing.lecturers.map((item) => item.lecturer.code).sort();
        if (roomChanged) diffs.push(`ruang ${row.room}`);
        if (existing.language !== row.language) diffs.push(`bahasa ${row.language}`);
        if (currentCodes.join(";") !== codes.join(";")) diffs.push(`dosen ${codes.join(", ") || "belum ditentukan"}`);
      }

      if (existing && diffs.length === 0) {
        unchanged += 1;
        continue;
      }
      if (dryRun) {
        if (existing) updated += 1;
        else created += 1;
        continue;
      }

      const lecturers = [];
      for (const code of codes) {
        lecturers.push(await this.prisma.lecturer.upsert({
          where: { code },
          update: { deletedAt: null },
          create: { code, name: code },
        }));
      }
      lecturers.sort((first, second) => first.id.localeCompare(second.id));

      if (!existing) {
        const offering = await this.prisma.classOffering.create({
          data: {
            termId: term.id,
            courseId: alias.courseId,
            program: Program.IF,
            className: row.className,
            language: row.language,
            sks: alias.course.sks,
            day,
            startMin,
            endMin,
            room: row.room,
            lecturerKey: lecturers.map((lecturer) => lecturer.id).sort().join("+"),
          },
        });
        await this.prisma.meeting.create({
          data: { offeringId: offering.id, day, startMin, endMin, room: row.room },
        });
        await this.prisma.offeringLecturer.createMany({
          data: lecturers.map((lecturer) => ({ offeringId: offering.id, lecturerId: lecturer.id })),
        });
        await this.prisma.scheduleChange.create({
          data: {
            offeringId: offering.id,
            type: ChangeType.CREATED,
            summary: `Kelas baru ${alias.course.code} ${row.className} pada ${row.day} ${row.startTime}-${row.endTime}.`,
          },
        });
        created += 1;
      } else {
        const lecturerIds = lecturers.map((lecturer) => lecturer.id).sort();
        await this.prisma.classOffering.update({
          where: { id: existing.id },
          data: {
            room: row.room,
            language: row.language,
            lecturerKey: lecturerIds.join("+"),
            meetings: { updateMany: { where: { day, startMin }, data: { room: row.room } } },
            lecturers: { deleteMany: {}, create: lecturerIds.map((lecturerId) => ({ lecturerId })) },
            changes: {
              create: {
                type: ChangeType.UPDATED,
                summary: `Kelas ${alias.course.code} ${row.className} (${row.day} ${row.startTime}-${row.endTime}) diperbarui: ${diffs.join("; ")}.`,
              },
            },
          },
        });
        updated += 1;
      }
    }

    return { dryRun, created, updated, unchanged, issues };
  }
}