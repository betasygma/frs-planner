import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { ChangeType, Day, Prisma, Program } from "@prisma/client";
import { PageQueryDto, pageArgs, paginated } from "../common/pagination";
import { PrismaService } from "../prisma/prisma.service";
import { CreateOfferingDto, UpdateOfferingDto } from "./admin-offering.dto";

const include = {
  course: true,
  term: true,
  meetings: true,
  lecturers: { include: { lecturer: true } },
} satisfies Prisma.ClassOfferingInclude;

const toMinutes = (value: string): number => {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
};
const toTime = (value: number): string =>
  `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

@Injectable()
export class AdminOfferingService {
  constructor(private readonly prisma: PrismaService) {}

  async findTerms(query: PageQueryDto = new PageQueryDto()) {
    const where = { deletedAt: null };
    const [data, total] = await Promise.all([
      this.prisma.term.findMany({
        where,
        orderBy: [{ year: "desc" }, { type: "desc" }],
        ...pageArgs(query),
      }),
      this.prisma.term.count({ where }),
    ]);
    return paginated(data, total, query);
  }

  async create(dto: CreateOfferingDto) {
    const term = await this.prisma.term.findUnique({ where: { id: dto.termId } });
    if (!term || term.deletedAt) throw new NotFoundException("Term not found");
    const course = await this.prisma.course.findUnique({ where: { code: dto.courseCode } });
    if (!course || course.deletedAt) throw new NotFoundException("Course not found");

    const startMin = toMinutes(dto.startTime);
    const endMin = toMinutes(dto.endTime);
    this.assertTimeRange(startMin, endMin);
    const lecturerIds = await this.findLecturerIds(dto.lecturerCodes);

    const slot = { termId: term.id, courseId: course.id, className: dto.className, day: dto.day, startMin };
    const existing = await this.prisma.classOffering.findUnique({
      where: { termId_courseId_className_day_startMin: slot },
    });
    if (existing && !existing.deletedAt) throw new ConflictException("Class already exists");

    const data = {
      program: Program.IF,
      language: dto.language,
      sks: course.sks,
      endMin,
      room: dto.room,
      lecturerKey: lecturerIds.join("+"),
    };
    const meeting = { day: dto.day, startMin, endMin, room: dto.room };
    const lecturers = lecturerIds.map((lecturerId) => ({ lecturerId }));
    const label = `${course.code} ${dto.className} (${dto.day} ${dto.startTime}-${dto.endTime})`;

    // Baris yang pernah dihapus dipakai lagi karena slotnya unik.
    if (existing) {
      return this.prisma.classOffering.update({
        where: { id: existing.id },
        data: {
          ...data,
          deletedAt: null,
          meetings: { deleteMany: {}, create: meeting },
          lecturers: { deleteMany: {}, create: lecturers },
          changes: { create: { type: ChangeType.UPDATED, summary: `Kelas ${label} diaktifkan kembali.` } },
        },
        include,
      });
    }
    return this.save(() => this.prisma.classOffering.create({
      data: {
        ...slot,
        ...data,
        meetings: { create: meeting },
        lecturers: { create: lecturers },
        changes: { create: { type: ChangeType.CREATED, summary: `Kelas baru ${label}.` } },
      },
      include,
    }));
  }

  async update(id: string, dto: UpdateOfferingDto) {
    const current = await this.findActive(id);
    const className = dto.className ?? current.className;
    const day: Day = dto.day ?? current.day;
    const startMin = dto.startTime ? toMinutes(dto.startTime) : current.startMin;
    const endMin = dto.endTime ? toMinutes(dto.endTime) : current.endMin;
    const room = dto.room ?? current.room;
    const language = dto.language ?? current.language;
    this.assertTimeRange(startMin, endMin);

    const currentCodes = current.lecturers.map((item) => item.lecturer.code).sort();
    const codes = dto.lecturerCodes ? [...dto.lecturerCodes].sort() : currentCodes;

    const diffs: string[] = [];
    if (className !== current.className) diffs.push(`kelas ${className}`);
    if (day !== current.day || startMin !== current.startMin || endMin !== current.endMin) {
      diffs.push(`jadwal ${day} ${toTime(startMin)}-${toTime(endMin)}`);
    }
    if (room !== current.room) diffs.push(`ruang ${room}`);
    if (language !== current.language) diffs.push(`bahasa ${language}`);
    const lecturersChanged = codes.join(";") !== currentCodes.join(";");
    if (lecturersChanged) diffs.push(`dosen ${codes.join(", ") || "belum ditentukan"}`);
    // Tanpa perubahan: tidak ada write, sehingga skema tidak ikut ditandai.
    if (diffs.length === 0) return current;

    const lecturerIds = lecturersChanged ? await this.findLecturerIds(codes) : null;
    return this.save(() => this.prisma.classOffering.update({
      where: { id },
      data: {
        className,
        day,
        startMin,
        endMin,
        room,
        language,
        meetings: { deleteMany: {}, create: { day, startMin, endMin, room } },
        ...(lecturerIds
          ? {
              lecturerKey: lecturerIds.join("+"),
              lecturers: { deleteMany: {}, create: lecturerIds.map((lecturerId) => ({ lecturerId })) },
            }
          : {}),
        changes: {
          create: {
            type: ChangeType.UPDATED,
            summary: `Kelas ${current.course.code} ${current.className} diperbarui: ${diffs.join("; ")}.`,
          },
        },
      },
      include,
    }));
  }

  async remove(id: string): Promise<{ id: string }> {
    const current = await this.findActive(id);
    // Soft delete: skema yang memuat kelas ini tetap bisa menampilkannya sebagai terhapus.
    await this.prisma.classOffering.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        changes: {
          create: {
            type: ChangeType.DELETED,
            summary: `Kelas ${current.course.code} ${current.className} dihapus.`,
          },
        },
      },
    });
    return { id };
  }

  private async findActive(id: string) {
    const offering = await this.prisma.classOffering.findFirst({ where: { id, deletedAt: null }, include });
    if (!offering) throw new NotFoundException("Offering not found");
    return offering;
  }

  private assertTimeRange(startMin: number, endMin: number): void {
    if (endMin <= startMin) throw new UnprocessableEntityException("End time must be after start time");
  }

  private async findLecturerIds(codes: string[]): Promise<string[]> {
    const lecturers = await this.prisma.lecturer.findMany({ where: { code: { in: codes }, deletedAt: null } });
    const found = new Set(lecturers.map((lecturer) => lecturer.code));
    const unknown = codes.filter((code) => !found.has(code));
    if (unknown.length > 0) {
      throw new UnprocessableEntityException(`Unknown lecturer code: ${unknown.join(", ")}`);
    }
    return lecturers.map((lecturer) => lecturer.id).sort();
  }

  private async save<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictException("Another class (possibly a deleted one) already uses this slot");
      }
      throw error;
    }
  }
}
