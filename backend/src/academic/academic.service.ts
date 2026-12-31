import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { Grade, TermType } from "@prisma/client";
import { PageQueryDto, pageArgs, paginated } from "../common/pagination";
import { PrismaService } from "../prisma/prisma.service";
import { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { AttemptInput, AcademicSummary, LockedReason } from "./academic.types";
import {
  calculateCurrentSemester,
  calculateSksLimit,
  calculateWeightedAverage,
  compareTerm,
  departmentSks,
  earnedSks,
  getEligibilityReasons,
  isFailed,
  isMastered,
  isPassed,
  isWeak,
  latestAttempts,
  Period,
  periodIssue,
} from "./academic.rules";
import { CreateGradeDto, UpdateGradeDto } from "./dto";

export interface StudyCourse {
  id: string;
  code: string;
  name: string;
  sks: number;
  semester: number;
  type: "CORE" | "ELECTIVE";
  prerequisites: string[];
  unlocks: string[];
  offeredThisTerm: boolean;
  status: "PASSED" | "WEAK" | "FAILED" | "NOT_TAKEN" | "ELIGIBLE" | "LOCKED";
  grade: Grade | null;
  reasons: LockedReason[];
  /** Boleh diambil pada term aktif; terpisah dari status nilai. */
  eligible: boolean;
  /** Diarsipkan admin; dikirim untuk input riwayat bila sudah pernah dinilai. */
  archived: boolean;
  warning: string | null;
}

@Injectable()
export class AcademicService {
  constructor(private readonly prisma: PrismaService) {}

  private async getActiveTerm() {
    return this.prisma.term.findFirst({
      where: { isActive: true },
      orderBy: [{ year: "desc" }, { type: "desc" }],
    });
  }

  private async getEntryPeriod(userId: string): Promise<Period | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { entryYear: true, entryTerm: true },
    });
    return user?.entryYear && user.entryTerm ? { year: user.entryYear, type: user.entryTerm } : null;
  }

  private async assertGradePeriod(userId: string, year: number, term: TermType): Promise<void> {
    const [entry, active] = await Promise.all([this.getEntryPeriod(userId), this.getActiveTerm()]);
    const issue = periodIssue(year, term, entry, active);
    if (issue === "BEFORE_ENTRY") {
      throw new UnprocessableEntityException("Grade period is before the entry period");
    }
    if (issue === "AFTER_ACTIVE") {
      throw new UnprocessableEntityException("Grade period is after the active period");
    }
  }

  private async getAttempts(userId: string): Promise<AttemptInput[]> {
    const grades = await this.prisma.gradeRecord.findMany({
      where: { userId },
      include: { course: true },
    });
    return grades.map((grade) => ({
      courseId: grade.courseId,
      courseSks: grade.course.sks,
      grade: grade.grade,
      year: grade.year,
      term: grade.term,
      isDepartmental: grade.course.isDepartmental,
      courseName: grade.course.name,
      courseCode: grade.course.code,
      courseSemester: grade.course.semester,
      minSemester: grade.course.minSemester,
      maxSemester: grade.course.maxSemester,
      minSks: grade.course.minSks,
      minDeptSks: grade.course.minDeptSks,
      religion: grade.course.religion,
    }));
  }

  async getGrades(userId: string, query: PageQueryDto = new PageQueryDto()) {
    const where = { userId };
    const [rows, total, entry, active] = await Promise.all([
      this.prisma.gradeRecord.findMany({
        where,
        include: { course: { select: { id: true, code: true, name: true, sks: true } } },
        orderBy: [{ year: "desc" }, { term: "desc" }, { course: { code: "asc" } }, { id: "asc" }],
        ...pageArgs(query),
      }),
      this.prisma.gradeRecord.count({ where }),
      this.getEntryPeriod(userId),
      this.getActiveTerm(),
    ]);
    const data = rows.map((row) => ({ ...row, periodIssue: periodIssue(row.year, row.term, entry, active) }));
    return paginated(data, total, query);
  }

  async createGrade(userId: string, dto: CreateGradeDto) {
    const course = await this.prisma.course.findUnique({ where: { id: dto.courseId } });
    if (!course) throw new NotFoundException("Course not found");
    // Arsip tanpa riwayat nilai dianggap sudah dihapus.
    if (course.deletedAt && !(await this.prisma.gradeRecord.findFirst({ where: { courseId: course.id } }))) {
      throw new NotFoundException("Course not found");
    }

    const existing = await this.prisma.gradeRecord.findUnique({
      where: {
        userId_courseId_year_term: {
          userId,
          courseId: dto.courseId,
          year: dto.year,
          term: dto.term,
        },
      },
    });
    if (existing) throw new ConflictException("One attempt is allowed per course per term");

    await this.assertGradePeriod(userId, dto.year, dto.term);

    return this.prisma.gradeRecord.create({
      data: { userId, ...dto },
      include: { course: { select: { id: true, code: true, name: true, sks: true } } },
    });
  }

  async updateGrade(userId: string, gradeId: string, dto: UpdateGradeDto) {
    const grade = await this.prisma.gradeRecord.findFirst({
      where: { id: gradeId, userId },
      include: { course: { select: { id: true, code: true, name: true, sks: true } } },
    });
    if (!grade) throw new NotFoundException("Grade not found");

    const courseId = dto.courseId ?? grade.courseId;
    if (dto.courseId) {
      const course = await this.prisma.course.findUnique({ where: { id: dto.courseId } });
      if (!course) throw new NotFoundException("Course not found");
    }

    const existing = await this.prisma.gradeRecord.findFirst({
      where: {
        userId,
        courseId,
        year: dto.year,
        term: dto.term,
        id: { not: gradeId },
      },
    });
    if (existing) throw new ConflictException("One attempt is allowed per course per term");

    await this.assertGradePeriod(userId, dto.year, dto.term);

    return this.prisma.gradeRecord.update({
      where: { id: gradeId },
      data: {
        courseId,
        grade: dto.grade,
        year: dto.year,
        term: dto.term,
      },
      include: { course: { select: { id: true, code: true, name: true, sks: true } } },
    });
  }

  async deleteGrade(userId: string, gradeId: string): Promise<{ id: string }> {
    const grade = await this.prisma.gradeRecord.findFirst({ where: { id: gradeId, userId } });
    if (!grade) throw new NotFoundException("Grade not found");
    await this.prisma.gradeRecord.delete({ where: { id: gradeId } });
    return { id: gradeId };
  }

  async getSummary(userId: string): Promise<AcademicSummary> {
    const [user, activeTerm, attempts] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { entryYear: true, entryTerm: true, religion: true },
      }),
      this.getActiveTerm(),
      this.getAttempts(userId),
    ]);

    const entryPeriod = user?.entryYear && user.entryTerm
      ? { year: user.entryYear, type: user.entryTerm }
      : null;
    const invalidPeriodCount = attempts.filter(
      (attempt) => periodIssue(attempt.year, attempt.term, entryPeriod, activeTerm) !== null,
    ).length;

    if (!activeTerm) {
      return {
        entryPeriod,
        invalidPeriodCount,
        ips: 0,
        ipk: calculateWeightedAverage(latestAttempts(attempts)),
        earnedSks: earnedSks(attempts),
        currentSemester: 1,
        sksLimit: 20,
        activeTerm: null,
      };
    }

    const previousAttempts = attempts.filter(
      (attempt) => compareTerm(attempt.year, attempt.term, activeTerm.year, activeTerm.type) < 0,
    );
    const latestPreviousTerm = previousAttempts.reduce<{
      year: number;
      term: TermType;
    } | null>((latest, attempt) => {
      if (!latest || compareTerm(attempt.year, attempt.term, latest.year, latest.term) > 0) {
        return { year: attempt.year, term: attempt.term };
      }
      return latest;
    }, null);
    const latestPreviousAttempts = latestPreviousTerm
      ? previousAttempts.filter(
          (attempt) => attempt.year === latestPreviousTerm.year && attempt.term === latestPreviousTerm.term,
        )
      : [];
    const ips = latestPreviousAttempts.length > 0 ? calculateWeightedAverage(latestPreviousAttempts) : 0;

    let currentSemester = 1;
    if (user?.entryYear && user.entryTerm) {
      currentSemester = calculateCurrentSemester(
        user.entryYear,
        user.entryTerm,
        activeTerm.year,
        activeTerm.type,
      );
    }

    return {
      entryPeriod,
      invalidPeriodCount,
      ips,
      ipk: calculateWeightedAverage(latestAttempts(attempts)),
      earnedSks: earnedSks(attempts),
      currentSemester,
      sksLimit: calculateSksLimit(currentSemester, latestPreviousAttempts.length > 0 ? ips : null),
      activeTerm: { id: activeTerm.id, year: activeTerm.year, type: activeTerm.type },
    };
  }

  async getStudyMap(userId: string): Promise<{ data: StudyCourse[] }> {
    const [user, activeTerm, attempts] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { entryYear: true, entryTerm: true, religion: true },
      }),
      this.getActiveTerm(),
      this.getAttempts(userId),
    ]);
    const courses = await this.prisma.course.findMany({
      include: {
        _count: { select: { grades: true } },
        prerequisites: { select: { prereqId: true } },
        prerequisiteFor: { select: { courseId: true } },
        offerings: {
          where: { deletedAt: null },
          select: { id: true, termId: true },
        },
      },
      orderBy: [{ semester: "asc" }, { code: "asc" }],
    });

    const activeYear = activeTerm?.year ?? 2026;
    const activeType = activeTerm?.type ?? "GASAL";
    const currentSemester = user?.entryYear && user.entryTerm
      ? calculateCurrentSemester(user.entryYear, user.entryTerm, activeYear, activeType)
      : 1;
    const earned = earnedSks(attempts);
    const departmental = departmentSks(attempts);
    const courseNames = new Map(courses.map((course) => [course.id, course.name]));

    // Arsip yang punya riwayat nilai (siapa pun) tetap bisa dipilih saat mengisi nilai.
    const visible = courses.filter((course) => !course.deletedAt || (course._count?.grades ?? 0) > 0);

    const data = visible.map((course): StudyCourse => {
      const latest = latestAttempts(attempts).find((attempt) => attempt.courseId === course.id);
      const prerequisiteIds = course.prerequisites.map((prerequisite) => prerequisite.prereqId);
      const courseAttempt: AttemptInput = {
        courseId: course.id,
        courseSks: course.sks,
        grade: latest?.grade ?? "E",
        year: 0,
        term: activeType,
        isDepartmental: course.isDepartmental,
        courseName: course.name,
        courseCode: course.code,
        courseSemester: course.semester,
        minSemester: course.minSemester,
        maxSemester: course.maxSemester,
        minSks: course.minSks,
        minDeptSks: course.minDeptSks,
        religion: course.religion,
      };
      const reasons = getEligibilityReasons(
        courseAttempt,
        attempts,
        prerequisiteIds,
        user?.religion ?? null,
        activeYear,
        activeType,
        currentSemester,
        earned,
        departmental,
        courseNames,
      );

      let status: StudyCourse["status"] = "NOT_TAKEN";
      if (latest) {
        if (isMastered(latest.grade)) status = "PASSED";
        else if (isWeak(latest.grade)) status = "WEAK";
        else if (isFailed(latest.grade)) status = "FAILED";
      }
      if (status === "NOT_TAKEN") {
        status = reasons.length === 0 ? "ELIGIBLE" : "LOCKED";
      }

      return {
        id: course.id,
        code: course.code,
        name: course.name,
        sks: course.sks,
        semester: course.semester,
        type: course.type,
        prerequisites: prerequisiteIds.map((id) => courses.find((item) => item.id === id)?.code ?? id),
        unlocks: course.prerequisiteFor.map((item) => courses.find((candidate) => candidate.id === item.courseId)?.code ?? item.courseId),
        offeredThisTerm: activeTerm
          ? course.offerings.some((offering) => offering.termId === activeTerm.id)
          : false,
        status,
        grade: latest?.grade ?? null,
        reasons,
        eligible: !course.deletedAt && status !== "PASSED" && reasons.length === 0,
        archived: Boolean(course.deletedAt),
        warning: course.name === "Proposal Tugas Akhir" && currentSemester === 6
          ? "Jika Proposal TA diambil semester 6, Tugas Akhir harus diambil semester 7."
          : null,
      };
    });

    return { data };
  }
}
