import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnauthorizedException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { Express } from "express";
import { PrismaService } from "../prisma/prisma.service";
import { CreateCommentDto, CreateThreadDto, EditCommentDto, HideCommentDto } from "./dto";

interface AttachmentFile extends Express.Multer.File {}

export function hasMatchingSignature(mimeType: string, buffer: Buffer): boolean {
  const hex = buffer.subarray(0, 12).toString("hex");
  if (mimeType === "image/jpeg") return hex.startsWith("ffd8ff");
  if (mimeType === "image/png") return hex.startsWith("89504e47");
  if (mimeType === "image/gif") return hex.startsWith("47494638");
  if (mimeType === "image/webp") {
    return hex.startsWith("52494646") && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  }
  if (mimeType === "application/pdf") return hex.startsWith("25504446");
  return false;
}

@Injectable()
export class DiscussionService {
  constructor(private readonly prisma: PrismaService) {}

  private uploadDirectory(): string {
    return path.resolve(process.env.UPLOAD_DIR ?? "uploads");
  }

  private validateFiles(files: AttachmentFile[]): void {
    if (files.length > 3) throw new BadRequestException("Maximum 3 files per comment");
    for (const file of files) {
      const image = file.mimetype.startsWith("image/");
      if (image) {
        if (file.size > 2 * 1024 * 1024) throw new PayloadTooLargeException();
        if (!["image/jpeg", "image/png", "image/gif", "image/webp"].includes(file.mimetype)) {
          throw new BadRequestException("Invalid image type");
        }
      } else if (file.mimetype === "application/pdf") {
        if (file.size > 5 * 1024 * 1024) throw new PayloadTooLargeException();
      } else {
        throw new BadRequestException("Invalid attachment type");
      }

      if (!hasMatchingSignature(file.mimetype, file.buffer)) {
        throw new BadRequestException("File signature does not match its type");
      }
    }
  }

  async findThreads(search: string | undefined, page: number, limit: number) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const safePage = Math.max(page, 1);
    const where = search ? {
      OR: [
        { course: { name: { contains: search, mode: "insensitive" as const } } },
        { course: { code: { contains: search, mode: "insensitive" as const } } },
      ],
    } : {};
    const matchedLecturers = search
      ? await this.prisma.lecturer.findMany({
          where: {
            OR: [
              { code: { contains: search, mode: "insensitive" } },
              { name: { contains: search, mode: "insensitive" } },
            ],
          },
          select: { id: true },
        })
      : [];
    const lecturerIds = new Set(matchedLecturers.map((lecturer) => lecturer.id));
    const allThreads = await this.prisma.thread.findMany({
      where: search ? undefined : where,
      include: {
        course: true,
        comments: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    const normalizedSearch = search?.toLowerCase();
    const threadsFiltered = normalizedSearch
      ? allThreads.filter((thread) =>
          thread.course.name.toLowerCase().includes(normalizedSearch) ||
          thread.course.code.toLowerCase().includes(normalizedSearch) ||
          thread.lecturerKey.split("+").some((lecturerId) => lecturerIds.has(lecturerId)),
        )
      : allThreads;
    const total = threadsFiltered.length;
    const threads = threadsFiltered.slice((safePage - 1) * safeLimit, safePage * safeLimit);

    const pageLecturerIds = [...new Set(threads.flatMap((thread) => thread.lecturerKey.split("+")))];
    const lecturers = pageLecturerIds.length > 0
      ? await this.prisma.lecturer.findMany({
          where: { id: { in: pageLecturerIds } },
          select: { id: true, code: true, name: true },
          orderBy: { code: "asc" },
        })
      : [];

    return {
      data: threads.map((thread) => ({
        lecturers: lecturers.filter((lecturer) => thread.lecturerKey.split("+").includes(lecturer.id)),
        id: thread.id,
        course: thread.course,
        lecturerKey: thread.lecturerKey,
        latestActivity: thread.comments[0]?.createdAt ?? thread.createdAt,
      })),
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  /** Cek tanpa membuat, agar UI bisa meminta konfirmasi dulu. */
  async findThreadId(courseId: string, lecturerIds: string[]): Promise<{ id: string | null }> {
    const lecturerKey = [...lecturerIds].sort().join("+");
    const thread = await this.prisma.thread.findUnique({
      where: { courseId_lecturerKey: { courseId, lecturerKey } },
      select: { id: true },
    });
    return { id: thread?.id ?? null };
  }

  async createThread(userId: string, dto: CreateThreadDto) {
    if (dto.lecturerIds.length === 0) throw new BadRequestException("Unknown lecturer sets cannot create threads");
    const lecturers = await this.prisma.lecturer.findMany({
      where: { id: { in: dto.lecturerIds } },
    });
    if (lecturers.length !== dto.lecturerIds.length) throw new BadRequestException("Unknown lecturer");

    const course = await this.prisma.course.findUnique({ where: { id: dto.courseId } });
    if (!course) throw new NotFoundException("Course not found");

    const lecturerKey = [...lecturers.map((lecturer) => lecturer.id)].sort().join("+");
    if (!lecturerKey) throw new BadRequestException("Unknown lecturer set");

    const existing = await this.prisma.thread.findUnique({
      where: { courseId_lecturerKey: { courseId: course.id, lecturerKey } },
    });
    if (existing) return existing;

    try {
      return await this.prisma.thread.create({
        data: { courseId: course.id, lecturerKey, createdById: userId },
      });
    } catch (error) {
      const duplicate = await this.prisma.thread.findUnique({
        where: { courseId_lecturerKey: { courseId: course.id, lecturerKey } },
      });
      if (duplicate) return duplicate;
      throw error;
    }
  }

  async getThread(threadId: string, viewer: { sub: string; role: "STUDENT" | "ADMIN" }) {
    const thread = await this.prisma.thread.findUnique({
      where: { id: threadId },
      include: {
        course: true,
        comments: {
          include: {
            author: { select: { id: true, name: true } },
            attachments: true,
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!thread) throw new NotFoundException("Thread not found");

    const lecturers = thread.lecturerKey
      ? await this.prisma.lecturer.findMany({
          where: { id: { in: thread.lecturerKey.split("+") } },
        })
      : [];

    const serialized = thread.comments.map((comment) => {
      if (comment.hiddenAt) {
        const canSeeReason = viewer.role === "ADMIN" || viewer.sub === comment.authorId || viewer.sub === comment.author?.id;
        return { ...comment, body: "disembunyikan oleh admin", author: comment.author, attachments: [], hiddenReason: canSeeReason ? comment.hiddenReason : null };
      }
      if (comment.deletedAt) {
        return { ...comment, body: "Komentar telah dihapus", attachments: [], hiddenReason: null };
      }
      return comment;
    });

    return {
      id: thread.id,
      course: thread.course,
      lecturers,
      guideline: "Pembahasan boleh membahas tugas, metode pengajaran, dan penilaian. Serangan pribadi dilarang.",
      comments: serialized,
    };
  }

  async createComment(
    userId: string,
    threadId: string,
    dto: CreateCommentDto,
    files: AttachmentFile[],
  ) {
    const thread = await this.prisma.thread.findUnique({ where: { id: threadId } });
    if (!thread) throw new NotFoundException("Thread not found");
    this.validateFiles(files);

    let rootId: string | null = null;
    if (dto.replyToId) {
      const target = await this.prisma.comment.findFirst({
        where: { id: dto.replyToId, threadId, deletedAt: null },
      });
      if (!target) throw new NotFoundException("Reply target not found");
      rootId = target.rootId ?? target.id;
    }

    await fs.mkdir(this.uploadDirectory(), { recursive: true });
    const comment = await this.prisma.comment.create({
      data: {
        threadId,
        authorId: userId,
        body: dto.body,
        rootId,
        replyToId: dto.replyToId ?? null,
      },
    });

    for (const file of files) {
      const storedName = `${randomUUID()}-${path.extname(file.originalname || "")}`;
      await fs.writeFile(path.join(this.uploadDirectory(), storedName), file.buffer);
      await this.prisma.attachment.create({
        data: {
          commentId: comment.id,
          storedName,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
        },
      });
    }
    return comment;
  }

  async editComment(userId: string, commentId: string, dto: EditCommentDto) {
    const comment = await this.prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment) throw new NotFoundException("Comment not found");
    if (comment.authorId !== userId) throw new ForbiddenException();
    if (comment.deletedAt || comment.hiddenAt) throw new ConflictException("Comment cannot be edited");
    return this.prisma.comment.update({
      where: { id: commentId },
      data: { body: dto.body, editedAt: new Date() },
    });
  }

  async deleteComment(userId: string, commentId: string): Promise<{ id: string }> {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      include: { replies: { select: { id: true } }, attachments: true },
    });
    if (!comment) throw new NotFoundException("Comment not found");
    if (comment.authorId !== userId) throw new ForbiddenException();

    if (comment.replies.length === 0) {
      for (const attachment of comment.attachments) {
        await fs.rm(path.join(this.uploadDirectory(), attachment.storedName), { force: true });
      }
      await this.prisma.comment.delete({ where: { id: commentId } });
    } else {
      await this.prisma.comment.update({
        where: { id: commentId },
        data: { deletedAt: new Date(), body: "" },
      });
      for (const attachment of comment.attachments) {
        await fs.rm(path.join(this.uploadDirectory(), attachment.storedName), { force: true });
      }
      await this.prisma.attachment.deleteMany({ where: { commentId } });
    }
    return { id: commentId };
  }

  async hideComment(commentId: string, dto: HideCommentDto) {
    const comment = await this.prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment) throw new NotFoundException("Comment not found");
    return this.prisma.comment.update({
      where: { id: commentId },
      data: { hiddenAt: new Date(), hiddenReason: dto.reason },
    });
  }

  async downloadAttachment(userId: string, attachmentId: string) {
    if (!userId) throw new UnauthorizedException();
    const attachment = await this.prisma.attachment.findUnique({
      where: { id: attachmentId },
      include: { comment: { select: { hiddenAt: true, hiddenReason: true } } },
    });
    if (!attachment || attachment.comment?.hiddenAt) throw new NotFoundException("Attachment not found");    return {
      filePath: path.join(this.uploadDirectory(), attachment.storedName),
      originalName: attachment.originalName,
      mimeType: attachment.mimeType,
    };
  }
}
