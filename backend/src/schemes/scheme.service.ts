import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ChangeType, Prisma } from "@prisma/client";
import { AcademicService, StudyCourse } from "../academic/academic.service";
import { PageQueryDto, pageArgs, paginated } from "../common/pagination";
import { PrismaService } from "../prisma/prisma.service";
import { CreateSchemeDto, RenameSchemeDto } from "./dto";
import { itemIssue, onlyPrerequisitesMissing, prerequisitesNotCovered } from "./scheme.eligibility";
import { findClash, findClashWith, MeetingTime } from "./scheme.rules";

const schemeInclude = {
  term: true,
  items: {
    include: {
      offering: {
        include: {
          course: { include: { aliases: true } },
          meetings: true,
          changes: { where: { type: ChangeType.UPDATED }, orderBy: { createdAt: "desc" } },
        },
      },
    },
  },
} satisfies Prisma.SchemeInclude;

/** Singkatan untuk program kelas tersebut; tanpa singkatan, pakai nama mata kuliah. */
function shortNameOf(
  course: { name: string; aliases?: { alias: string; program: string }[] },
  program: string,
): string {
  const aliases = course.aliases ?? [];
  const matching = [program, "ALL"]
    .map((wanted) => aliases.filter((entry) => entry.program === wanted).map((entry) => entry.alias).sort())
    .find((found) => found.length > 0);
  return matching?.[0] ?? course.name;
}

/** Data kelayakan mahasiswa, dihitung sekali per permintaan. */
interface Eligibility {
  studyMap: Map<string, StudyCourse>;
  sksLimit: number;
}

type OwnedScheme = Prisma.SchemeGetPayload<{ include: typeof schemeInclude }>;

@Injectable()
export class SchemeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly academicService: AcademicService,
  ) {}

  private async findOwnedScheme(userId: string, schemeId: string) {
    const scheme = await this.prisma.scheme.findUnique({
      where: { id: schemeId },
      include: schemeInclude,
    });
    if (!scheme) throw new NotFoundException("Scheme not found");
    if (scheme.userId !== userId) throw new ForbiddenException();
    return scheme;
  }

  private getMeetingTimes(scheme: OwnedScheme): MeetingTime[] {
    return scheme.items.flatMap((item) => {
      const offering = item.offering;
      const meetings = offering.meetings.length > 0
        ? offering.meetings
        : [{
            id: offering.id,
            day: offering.day,
            startMin: offering.startMin,
            endMin: offering.endMin,
          }];
      return meetings.map((meeting) => ({
        id: offering.id,
        className: offering.className,
        day: meeting.day,
        startMin: meeting.startMin,
        endMin: meeting.endMin,
        courseId: offering.courseId,
        courseName: offering.course.name,
        deleted: Boolean(offering.deletedAt),
      }));
    });
  }

  private assertWritable(term: { isActive: boolean }): void {
    if (!term.isActive) {
      throw new UnprocessableEntityException("Schemes of an inactive period are read only");
    }
  }

  private async getEligibility(userId: string): Promise<Eligibility> {
    const [studyMap, summary] = await Promise.all([
      this.academicService.getStudyMap(userId),
      this.academicService.getSummary(userId),
    ]);
    return { studyMap: new Map(studyMap.data.map((course) => [course.id, course])), sksLimit: summary.sksLimit };
  }

  /** Kelayakan hanya berlaku untuk periode aktif; skema lama tidak dinilai dengan data sekarang. */
  private eligibilityFor(userId: string, schemes: OwnedScheme[]): Promise<Eligibility> | null {
    return schemes.some((scheme) => scheme.term.isActive && scheme.items.length > 0)
      ? this.getEligibility(userId)
      : null;
  }

  private serialize(scheme: OwnedScheme, eligibility: Eligibility | null) {
    const current = scheme.term.isActive ? eligibility : null;
    const courseIds = new Set(scheme.items.map((item) => item.offering.courseId));
    const items = scheme.items.map((item) => ({
      id: item.offering.id,
      deleted: Boolean(item.offering.deletedAt),
      course: item.offering.course,
      shortName: shortNameOf(item.offering.course, item.offering.program),
      sks: item.offering.sks,
      className: item.offering.className,
      day: item.offering.day,
      startMin: item.offering.startMin,
      endMin: item.offering.endMin,
      meetings: item.offering.meetings,
      room: item.offering.room,
      advisorApproved: item.advisorApproved,
      issue: current && !item.offering.deletedAt
        ? itemIssue(item.offering.courseId, item.advisorApproved, current.studyMap, courseIds)
        : null,
    }));

    const reasons: string[] = [];
    if (items.some((item) => item.deleted)) reasons.push("Kelas yang tersimpan telah dihapus.");
    const clash = findClash(this.getMeetingTimes(scheme));
    if (clash) reasons.push(`Bentrok dengan ${clash.courseName} (${clash.className}).`);
    for (const item of items) {
      if (item.issue) reasons.push(item.issue);
    }
    const totalSks = scheme.items.reduce((sum, item) => sum + item.offering.sks, 0);
    if (current && totalSks > current.sksLimit) {
      reasons.push(`Total ${totalSks} SKS melebihi batas ${current.sksLimit} SKS.`);
    }
    for (const item of scheme.items) {
      const change = (item.offering.changes ?? []).find((entry) => entry.createdAt > item.addedAt);
      if (change) {
        reasons.push(`Kelas berubah sejak ditambahkan: ${change.summary} Hapus lalu tambahkan lagi untuk mengonfirmasi.`);
      }
    }

    return {
      id: scheme.id,
      name: scheme.name,
      term: scheme.term,
      createdAt: scheme.createdAt,
      items,
      status: clash ? ("CONFLICT" as const) : reasons.length > 0 ? ("OUTDATED" as const) : ("OK" as const),
      reason: reasons.length > 0 ? reasons.join(" ") : null,
    };
  }

  private async present(userId: string, scheme: OwnedScheme) {
    return this.serialize(scheme, await this.eligibilityFor(userId, [scheme]));
  }

  async findAll(userId: string, query: PageQueryDto = new PageQueryDto()) {
    const where = { userId };
    const [schemes, total] = await Promise.all([
      this.prisma.scheme.findMany({
        where,
        include: schemeInclude,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        ...pageArgs(query),
      }),
      this.prisma.scheme.count({ where }),
    ]);
    const eligibility = await this.eligibilityFor(userId, schemes);
    return paginated(schemes.map((scheme) => this.serialize(scheme, eligibility)), total, query);
  }

  async findOne(userId: string, schemeId: string) {
    return this.present(userId, await this.findOwnedScheme(userId, schemeId));
  }

  async create(userId: string, dto: CreateSchemeDto) {
    const term = dto.termId
      ? await this.prisma.term.findUnique({ where: { id: dto.termId } })
      : await this.prisma.term.findFirst({ where: { isActive: true } });
    if (!term || term.deletedAt) throw new NotFoundException("Term not found");
    this.assertWritable(term);
    try {
      const scheme = await this.prisma.scheme.create({
        data: { userId, termId: term.id, name: dto.name },
        include: schemeInclude,
      });
      return this.present(userId, scheme);
    } catch {
      throw new ConflictException("Scheme name already exists for this term");
    }
  }

  async rename(userId: string, schemeId: string, dto: RenameSchemeDto) {
    const owned = await this.findOwnedScheme(userId, schemeId);
    this.assertWritable(owned.term);
    try {
      await this.prisma.scheme.update({
        where: { id: schemeId },
        data: { name: dto.name },
      });
      return this.findOne(userId, schemeId);
    } catch {
      throw new ConflictException("Scheme name already exists for this term");
    }
  }

  async duplicate(userId: string, schemeId: string) {
    const owned = await this.findOwnedScheme(userId, schemeId);
    this.assertWritable(owned.term);
    let suffix = 1;
    let name = `${owned.name} (copy)`;
    while (await this.prisma.scheme.findUnique({
      where: { userId_termId_name: { userId, termId: owned.termId, name } },
    })) {
      suffix += 1;
      name = `${owned.name} (copy ${suffix})`;
    }
    const copy = await this.prisma.scheme.create({
      data: {
        userId,
        termId: owned.termId,
        name,
        items: {
          // addedAt disalin agar salinan tidak menghapus status OUTDATED.
          create: owned.items.map((item) => ({
            offeringId: item.offeringId,
            addedAt: item.addedAt,
            advisorApproved: item.advisorApproved,
          })),
        },
      },
      include: schemeInclude,
    });
    return this.present(userId, copy);
  }

  async delete(userId: string, schemeId: string): Promise<{ id: string }> {
    await this.findOwnedScheme(userId, schemeId);
    await this.prisma.scheme.delete({ where: { id: schemeId } });
    return { id: schemeId };
  }

  async addItem(userId: string, schemeId: string, offeringId: string, advisorApproved = false) {
    const scheme = await this.findOwnedScheme(userId, schemeId);
    this.assertWritable(scheme.term);
    const offering = await this.prisma.classOffering.findFirst({
      where: { id: offeringId, deletedAt: null },
      include: { course: true, meetings: true },
    });
    if (!offering) throw new NotFoundException("Offering not found");
    if (offering.termId !== scheme.termId) throw new UnprocessableEntityException("Offering belongs to another term");

    const existingItem = scheme.items.find((item) => item.offering.courseId === offering.courseId);
    if (existingItem) throw new ConflictException(`Two classes of ${offering.course.name} are not allowed`);

    const { studyMap, sksLimit } = await this.getEligibility(userId);
    const course = studyMap.get(offering.courseId);
    if (course?.status === "PASSED") {
      throw new UnprocessableEntityException("Course is already mastered");
    }
    let usesPermission = false;
    if (!course?.eligible) {
      if (advisorApproved && course && onlyPrerequisitesMissing(course)) {
        const schemeCourseIds = new Set(scheme.items.map((item) => item.offering.courseId));
        const missing = prerequisitesNotCovered(course, studyMap, schemeCourseIds);
        if (missing.length > 0) {
          throw new UnprocessableEntityException(`Add the prerequisite to this scheme first: ${missing.join(", ")}`);
        }
        usesPermission = true;
      } else {
        const reasons = course?.reasons?.map((reason) => reason.message).join(" ");
        throw new UnprocessableEntityException(reasons ? `Course is not eligible: ${reasons}` : "Course is not eligible");
      }
    }

    const currentSks = scheme.items.reduce((sum, item) => sum + item.offering.sks, 0);
    if (currentSks + offering.sks > sksLimit) {
      throw new UnprocessableEntityException(`Total SKS exceeds the ${sksLimit} SKS limit`);
    }

    const existingTimes = this.getMeetingTimes(scheme);
    const newTimes: MeetingTime[] = (offering.meetings.length > 0 ? offering.meetings : [{
      id: offering.id,
      day: offering.day,
      startMin: offering.startMin,
      endMin: offering.endMin,
    }]).map((meeting) => ({
      id: offering.id,
      className: offering.className,
      day: meeting.day,
      startMin: meeting.startMin,
      endMin: meeting.endMin,
      courseId: offering.courseId,
      courseName: offering.course.name,
    }));
    const clash = findClashWith(existingTimes, newTimes);
    if (clash) throw new ConflictException(`Clashes with ${clash.courseName} (${clash.className})`);

    await this.prisma.schemeItem.create({
      data: { schemeId, offeringId, advisorApproved: usesPermission },
    });
    return this.findOne(userId, schemeId);
  }

  async removeItem(userId: string, schemeId: string, offeringId: string): Promise<{ id: string }> {
    const scheme = await this.findOwnedScheme(userId, schemeId);
    this.assertWritable(scheme.term);
    const item = await this.prisma.schemeItem.findUnique({
      where: { schemeId_offeringId: { schemeId, offeringId } },
    });
    if (!item) throw new NotFoundException("Scheme item not found");
    await this.prisma.schemeItem.delete({
      where: { schemeId_offeringId: { schemeId, offeringId } },
    });
    return { id: offeringId };
  }
}