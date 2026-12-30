import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PageQueryDto, pageArgs, paginated } from "../common/pagination";
import { PrismaService } from "../prisma/prisma.service";
import { MailService } from "../mail/mail.service";
import { PublishDto } from "./dto";

@Injectable()
export class PublicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  async getChanges(termId: string, query: PageQueryDto = new PageQueryDto()) {
    const term = await this.prisma.term.findUnique({ where: { id: termId } });
    if (!term) throw new NotFoundException("Term not found");

    const where = { publicationId: null, offering: { termId } };
    const [data, total] = await Promise.all([
      this.prisma.scheduleChange.findMany({
        where,
        include: { offering: { include: { course: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        ...pageArgs(query),
      }),
      this.prisma.scheduleChange.count({ where }),
    ]);
    return paginated(data, total, query);
  }

  async publish(adminUserId: string, dto: PublishDto) {
    const term = await this.prisma.term.findUnique({ where: { id: dto.termId } });
    if (!term) throw new NotFoundException("Term not found");

    const changes = await this.prisma.scheduleChange.findMany({
      where: {
        publicationId: null,
        offering: { termId: dto.termId },
      },
      include: { offering: true },
      orderBy: { createdAt: "asc" },
    });
    if (changes.length === 0) {
      throw new BadRequestException("No unpublished schedule changes");
    }

    const publication = await this.prisma.publication.create({
      data: {
        termId: dto.termId,
        message: dto.message,
        createdBy: adminUserId,
      },
    });

    await this.prisma.scheduleChange.updateMany({
      where: { id: { in: changes.map((change) => change.id) } },
      data: { publicationId: publication.id },
    });

    const affectedSchemes = await this.prisma.scheme.findMany({
      where: {
        termId: dto.termId,
        items: {
          some: {
            offeringId: { in: changes.map((change) => change.offeringId) },
          },
        },
      },
      select: { userId: true },
    });
    const subscribers = await this.prisma.user.findMany({
      where: {
        role: "STUDENT",
        subscribed: true,
      },
      select: { id: true, email: true },
    });

    const recipients = new Map<string, string>();
    for (const scheme of affectedSchemes) {
      const student = await this.prisma.user.findUnique({
        where: { id: scheme.userId },
        select: { id: true, email: true },
      });
      if (student) recipients.set(student.id, student.email);
    }
    for (const subscriber of subscribers) {
      recipients.set(subscriber.id, subscriber.email);
    }

    const summaries = changes.map((change) => change.summary);
    for (const email of recipients.values()) {
      await this.mailService.sendSchedulePublication(email, dto.message, summaries);
    }

    return {
      id: publication.id,
      termId: publication.termId,
      message: publication.message,
      changeCount: changes.length,
      recipientCount: recipients.size,
      createdAt: publication.createdAt,
    };
  }

  async subscribe(userId: string, subscribed: boolean) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { subscribed },
      select: { id: true, subscribed: true },
    });
    return user;
  }
}
