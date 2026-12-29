import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AcademicService } from "../academic/academic.service";
import { PrismaService } from "../prisma/prisma.service";
import { OfferingQueryDto } from "./dto";

@Injectable()
export class OfferingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly academicService: AcademicService,
  ) {}

  /** Term yang diminta, atau term aktif. Term arsip tidak dipakai. */
  private findTerm(termId?: string) {
    return this.prisma.term.findFirst({
      where: { deletedAt: null, ...(termId ? { id: termId } : { isActive: true }) },
    });
  }

  /** Pilihan filter jadwal: hanya nilai yang benar-benar ada pada kelas term tersebut. */
  async findFilterOptions(termId?: string) {
    const [terms, term] = await Promise.all([
      this.prisma.term.findMany({
        where: { deletedAt: null },
        select: { id: true, year: true, type: true, isActive: true },
        orderBy: [{ year: "desc" }, { type: "desc" }],
      }),
      this.findTerm(termId),
    ]);
    const offerings = term
      ? await this.prisma.classOffering.findMany({
          where: { deletedAt: null, termId: term.id },
          select: {
            program: true,
            language: true,
            course: { select: { id: true, code: true, name: true } },
            lecturers: { select: { lecturer: { select: { id: true, code: true, name: true } } } },
          },
        })
      : [];

    const courses = new Map(offerings.map(({ course }) => [course.id, course]));
    const lecturers = new Map(
      offerings.flatMap((offering) => offering.lecturers.map(({ lecturer }) => [lecturer.id, lecturer] as const)),
    );
    return {
      terms,
      programs: [...new Set(offerings.map((offering) => offering.program))].sort(),
      languages: [...new Set(offerings.map((offering) => offering.language))].sort(),
      courses: [...courses.values()].sort((a, b) => a.code.localeCompare(b.code)),
      lecturers: [...lecturers.values()].sort((a, b) => a.name.localeCompare(b.name)),
    };
  }

  async findAll(userId: string, query: OfferingQueryDto) {
    const term = await this.findTerm(query.term);
    // Tanpa term yang cocok, jangan jatuh ke kelas dari semua term.
    if (!term) {
      return { data: [], meta: { page: query.page, limit: query.limit, total: 0, totalPages: 0 } };
    }

    const eligibleIds = query.onlyEligible
      ? new Set(
          (await this.academicService.getStudyMap(userId)).data
            .filter((course) => course.eligible)
            .map((course) => course.id),
        )
      : null;

    const where: Prisma.ClassOfferingWhereInput = {
      deletedAt: null,
      termId: term.id,
      ...(query.day ? { day: query.day } : {}),
      ...(query.program ? { program: query.program } : {}),
      ...(query.language ? { language: query.language } : {}),
      ...(query.semester || query.type
        ? {
            course: {
              ...(query.semester ? { semester: query.semester } : {}),
              ...(query.type ? { type: query.type } : {}),
            },
          }
        : {}),
      ...(query.course ? { courseId: query.course } : {}),
      ...(eligibleIds || query.course
        ? {
            courseId: {
              ...(query.course ? { equals: query.course } : {}),
              ...(eligibleIds ? { in: [...eligibleIds] } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { course: { name: { contains: query.search, mode: "insensitive" } } },
              { course: { code: { contains: query.search, mode: "insensitive" } } },
              { course: { aliases: { some: { alias: { contains: query.search, mode: "insensitive" } } } } },
              { lecturers: { some: { lecturer: { name: { contains: query.search, mode: "insensitive" } } } } },
              { lecturers: { some: { lecturer: { code: { contains: query.search, mode: "insensitive" } } } } },
            ],
          }
        : {}),
      ...(query.lecturer
        ? {
            lecturers: {
              some: {
                lecturer: {
                  OR: [
                    // Dropdown mengirim id agar kode pendek tidak cocok ke nama dosen lain.
                    { id: query.lecturer },
                    { code: { contains: query.lecturer, mode: "insensitive" } },
                    { name: { contains: query.lecturer, mode: "insensitive" } },
                  ],
                },
              },
            },
          }
        : {}),
    };

    const [total, offerings] = await Promise.all([
      this.prisma.classOffering.count({ where }),
      this.prisma.classOffering.findMany({
        where,
        include: {
          course: true,
          term: true,
          lecturers: { include: { lecturer: true } },
          meetings: true,
        },
        orderBy: [
          { day: "asc" },
          { startMin: "asc" },
          { course: { code: "asc" } },
          { className: "asc" },
        ],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      data: offerings.map((offering) => ({
        id: offering.id,
        course: offering.course,
        term: offering.term,
        className: offering.className,
        program: offering.program,
        language: offering.language,
        room: offering.room,
        day: offering.day,
        startMin: offering.startMin,
        endMin: offering.endMin,
        meetings: offering.meetings.length > 0 ? offering.meetings : [{
          day: offering.day,
          startMin: offering.startMin,
          endMin: offering.endMin,
          room: offering.room,
        }],
        lecturers: offering.lecturers.map((item) => item.lecturer),
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async findOne(offeringId: string) {
    const offering = await this.prisma.classOffering.findFirst({
      where: { id: offeringId, deletedAt: null },
      include: {
        course: true,
        term: true,
        lecturers: { include: { lecturer: true } },
        meetings: true,
      },
    });
    if (!offering) throw new NotFoundException("Offering not found");
    return offering;
  }
}
