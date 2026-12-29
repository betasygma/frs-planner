import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { ChangeType, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { CourseDto } from "./dto";

// Aturan kelayakan mengenali mata kuliah ini lewat namanya (academic.rules.ts).
const GATED_NAMES = ["Kerja Praktik", "Magang", "Proyek Puncak", "Proposal Tugas Akhir", "Tugas Akhir"];

const include = {
  aliases: { select: { alias: true, program: true } },
  prerequisites: { select: { prereq: { select: { code: true } } } },
  _count: { select: { grades: true } },
} satisfies Prisma.CourseInclude;

@Injectable()
export class CourseService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(search: string, page: number, limit: number) {
    const safeLimit = Math.min(Math.max(limit || 20, 1), 100);
    const safePage = Math.max(page || 1, 1);
    const where: Prisma.CourseWhereInput = {
      // Arsip hanya ditampilkan bila masih dipegang riwayat nilai.
      AND: [
        { OR: [{ deletedAt: null }, { grades: { some: {} } }] },
        ...(search
          ? [{ OR: [
              { code: { contains: search, mode: "insensitive" as const } },
              { name: { contains: search, mode: "insensitive" as const } },
            ] }]
          : []),
      ],
    };
    const [total, courses] = await Promise.all([
      this.prisma.course.count({ where }),
      this.prisma.course.findMany({
        where,
        include,
        orderBy: [{ semester: "asc" }, { code: "asc" }],
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
    ]);
    return {
      data: courses.map(({ _count, prerequisites, deletedAt, ...course }) => ({
        ...course,
        archived: Boolean(deletedAt),
        hasGrades: _count.grades > 0,
        prerequisiteCodes: prerequisites.map((item) => item.prereq.code),
      })),
      meta: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
    };
  }

  /** Membuat dengan kode mata kuliah arsip akan mengaktifkannya kembali. */
  async create(dto: CourseDto) {
    const existing = await this.prisma.course.findUnique({ where: { code: dto.code } });
    if (existing && !existing.deletedAt) throw new ConflictException("Course code already exists");
    return this.save(existing?.id ?? null, dto);
  }

  async update(id: string, dto: CourseDto) {
    const current = await this.findActive(id);
    if (dto.name !== current.name && GATED_NAMES.includes(current.name)) {
      throw new UnprocessableEntityException("This course name is used by eligibility rules");
    }
    const duplicate = await this.prisma.course.findUnique({ where: { code: dto.code } });
    if (duplicate && duplicate.id !== id) throw new ConflictException("Course code already exists");
    return this.save(id, dto);
  }

  async remove(id: string) {
    const course = await this.findActive(id);
    const dependents = await this.prisma.prerequisite.findMany({
      where: { prereqId: id, course: { deletedAt: null } },
      include: { course: { select: { code: true } } },
    });
    // Tanpa ini, mata kuliah turunannya terkunci selamanya.
    if (dependents.length > 0) {
      throw new ConflictException(`Course is a prerequisite of: ${dependents.map((item) => item.course.code).join(", ")}`);
    }

    const [grades, offerings, threads] = await Promise.all([
      this.prisma.gradeRecord.count({ where: { courseId: id } }),
      this.prisma.classOffering.findMany({ where: { courseId: id }, select: { id: true, className: true, deletedAt: true } }),
      this.prisma.thread.count({ where: { courseId: id } }),
    ]);

    if (grades + offerings.length + threads === 0) {
      await this.prisma.$transaction([
        this.prisma.courseAlias.deleteMany({ where: { courseId: id } }),
        this.prisma.course.delete({ where: { id } }),
      ]);
      return { id, result: "DELETED" as const };
    }

    const now = new Date();
    await this.prisma.$transaction([
      // Kelas dihapus lunak: skema yang memuatnya ditandai, dan perubahan ikut publikasi.
      ...offerings.filter((offering) => !offering.deletedAt).map((offering) =>
        this.prisma.classOffering.update({
          where: { id: offering.id },
          data: {
            deletedAt: now,
            changes: { create: { type: ChangeType.DELETED, summary: `Kelas ${course.code} ${offering.className} dihapus.` } },
          },
        }),
      ),
      this.prisma.courseAlias.deleteMany({ where: { courseId: id } }),
      this.prisma.prerequisite.deleteMany({ where: { courseId: id } }),
      this.prisma.course.update({ where: { id }, data: { deletedAt: now } }),
    ]);
    return { id, result: grades > 0 ? ("ARCHIVED_HAS_GRADES" as const) : ("REMOVED" as const) };
  }

  private async findActive(id: string) {
    const course = await this.prisma.course.findFirst({ where: { id, deletedAt: null } });
    if (!course) throw new NotFoundException("Course not found");
    return course;
  }

  private async prerequisiteIds(courseId: string | null, codes: string[]): Promise<string[]> {
    const unique = [...new Set(codes)];
    const found = await this.prisma.course.findMany({ where: { code: { in: unique }, deletedAt: null } });
    const missing = unique.filter((code) => !found.some((course) => course.code === code));
    if (missing.length > 0) throw new UnprocessableEntityException(`Unknown course code: ${missing.join(", ")}`);

    const ids = found.map((course) => course.id);
    if (courseId) {
      // Telusuri rantai prasyarat agar tidak membentuk lingkaran.
      const links = await this.prisma.prerequisite.findMany();
      const seen = new Set<string>();
      const queue = [...ids];
      while (queue.length > 0) {
        const next = queue.pop() as string;
        if (next === courseId) throw new UnprocessableEntityException("Prerequisites would form a cycle");
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(...links.filter((link) => link.courseId === next).map((link) => link.prereqId));
      }
    }
    return ids;
  }

  private async save(id: string | null, dto: CourseDto) {
    const { prerequisiteCodes, aliases, religion, ...fields } = dto;
    const prereqIds = await this.prerequisiteIds(id, prerequisiteCodes);
    const data = { ...fields, religion: religion ?? null, deletedAt: null };
    const prerequisites = prereqIds.map((prereqId) => ({ prereqId }));

    try {
      if (!id) {
        const created = await this.prisma.course.create({
          data: { ...data, aliases: { create: aliases }, prerequisites: { create: prerequisites } },
        });
        return { id: created.id };
      }
      await this.prisma.$transaction([
        this.prisma.course.update({
          where: { id },
          data: {
            ...data,
            aliases: { deleteMany: {}, create: aliases },
            prerequisites: { deleteMany: {}, create: prerequisites },
          },
        }),
        // Batas SKS skema dihitung dari SKS kelas.
        this.prisma.classOffering.updateMany({ where: { courseId: id, deletedAt: null }, data: { sks: dto.sks } }),
      ]);
      return { id };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictException("Course code or alias already exists");
      }
      throw error;
    }
  }
}
