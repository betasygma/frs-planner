import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { ChangeType, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { LecturerDto } from "./dto";

@Injectable()
export class LecturerService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(search: string, page: number, limit: number) {
    const safeLimit = Math.min(Math.max(limit || 20, 1), 100);
    const safePage = Math.max(page || 1, 1);
    const where: Prisma.LecturerWhereInput = {
      deletedAt: null,
      ...(search
        ? { OR: [
            { code: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } },
          ] }
        : {}),
    };
    const [total, data] = await Promise.all([
      this.prisma.lecturer.count({ where }),
      this.prisma.lecturer.findMany({ where, orderBy: { code: "asc" }, skip: (safePage - 1) * safeLimit, take: safeLimit }),
    ]);
    return { data, meta: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) } };
  }

  /** Kode dosen arsip diaktifkan kembali. */
  async create(dto: LecturerDto) {
    const existing = await this.prisma.lecturer.findUnique({ where: { code: dto.code } });
    if (existing && !existing.deletedAt) throw new ConflictException("Lecturer code already exists");
    return existing
      ? this.prisma.lecturer.update({ where: { id: existing.id }, data: { ...dto, deletedAt: null } })
      : this.prisma.lecturer.create({ data: dto });
  }

  async update(id: string, dto: LecturerDto) {
    await this.findActive(id);
    const duplicate = await this.prisma.lecturer.findUnique({ where: { code: dto.code } });
    if (duplicate && duplicate.id !== id) throw new ConflictException("Lecturer code already exists");
    return this.prisma.lecturer.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const lecturer = await this.findActive(id);
    const [classes, threads] = await Promise.all([
      this.prisma.classOffering.findMany({
        where: { lecturers: { some: { lecturerId: id } } },
        include: { course: true, term: true, lecturers: true },
      }),
      this.prisma.thread.count({ where: { lecturerKey: { contains: id } } }),
    ]);
    if (classes.length === 0 && threads === 0) {
      await this.prisma.lecturer.delete({ where: { id } });
      return { id, result: "DELETED" as const };
    }

    // Kelas term lain adalah riwayat, jadi tidak diubah.
    const current = classes.filter((item) => item.term.isActive && !item.deletedAt);
    await this.prisma.$transaction([
      ...current.map((item) =>
        this.prisma.classOffering.update({
          where: { id: item.id },
          data: {
            lecturerKey: item.lecturers.map((link) => link.lecturerId).filter((other) => other !== id).sort().join("+"),
            lecturers: { deleteMany: { lecturerId: id } },
            changes: {
              create: {
                type: ChangeType.UPDATED,
                summary: `Kelas ${item.course.code} ${item.className}: dosen ${lecturer.code} dilepas.`,
              },
            },
          },
        }),
      ),
      this.prisma.lecturer.update({ where: { id }, data: { deletedAt: new Date() } }),
    ]);
    return { id, result: "REMOVED" as const };
  }

  private async findActive(id: string) {
    const lecturer = await this.prisma.lecturer.findFirst({ where: { id, deletedAt: null } });
    if (!lecturer) throw new NotFoundException("Lecturer not found");
    return lecturer;
  }
}
