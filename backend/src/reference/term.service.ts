import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { TermDto } from "./dto";

@Injectable()
export class TermService {
  constructor(private readonly prisma: PrismaService) {}

  /** Term arsip dengan tahun dan jenis sama diaktifkan kembali. */
  async create(dto: TermDto) {
    const existing = await this.prisma.term.findUnique({ where: { year_type: dto } });
    if (existing && !existing.deletedAt) throw new ConflictException("Term already exists");
    return existing
      ? this.prisma.term.update({ where: { id: existing.id }, data: { deletedAt: null } })
      : this.prisma.term.create({ data: dto });
  }

  async update(id: string, dto: TermDto) {
    await this.findExisting(id);
    const duplicate = await this.prisma.term.findUnique({ where: { year_type: dto } });
    if (duplicate && duplicate.id !== id) throw new ConflictException("Term already exists");
    return this.prisma.term.update({ where: { id }, data: dto });
  }

  /** Tepat satu term aktif. */
  async activate(id: string) {
    await this.findExisting(id);
    await this.prisma.$transaction([
      this.prisma.term.updateMany({ where: { id: { not: id } }, data: { isActive: false } }),
      this.prisma.term.update({ where: { id }, data: { isActive: true } }),
    ]);
    return { id };
  }

  async remove(id: string) {
    const term = await this.findExisting(id);
    if (term.isActive) throw new ConflictException("Active term cannot be deleted");

    const counts = await Promise.all([
      this.prisma.classOffering.count({ where: { termId: id } }),
      this.prisma.scheme.count({ where: { termId: id } }),
      this.prisma.publication.count({ where: { termId: id } }),
    ]);
    if (counts.every((count) => count === 0)) {
      await this.prisma.term.delete({ where: { id } });
      return { id, result: "DELETED" as const };
    }
    // Kelas dan skema lama tetap utuh.
    await this.prisma.term.update({ where: { id }, data: { deletedAt: new Date() } });
    return { id, result: "ARCHIVED" as const };
  }

  private async findExisting(id: string) {
    const term = await this.prisma.term.findFirst({ where: { id, deletedAt: null } });
    if (!term) throw new NotFoundException("Term not found");
    return term;
  }
}
