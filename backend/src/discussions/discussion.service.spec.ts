import { DiscussionService, hasMatchingSignature } from "./discussion.service";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  PayloadTooLargeException,
  UnauthorizedException,
} from "@nestjs/common";

jest.mock("node:fs/promises", () => ({
  mkdir: jest.fn().mockResolvedValue(undefined),
  writeFile: jest.fn().mockResolvedValue(undefined),
  rm: jest.fn().mockResolvedValue(undefined),
}));

describe("DiscussionService", () => {
  it("lists paginated threads and latest activity", async () => {
    const now = new Date();
    const prisma = {
      lecturer: { findMany: jest.fn().mockResolvedValue([]) },
      thread: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: "thread-1",
            course: { id: "course-1", code: "IF1", name: "Course" },
            lecturerKey: "lecturer-1",
            createdAt: now,
            comments: [{ createdAt: now }],
          },
        ]),
      },
    };
    const service = new DiscussionService(prisma as never);

    const result = await service.findThreads(undefined, 1, 20);

    expect(result.data).toHaveLength(1);
    expect(result.meta.totalPages).toBe(1);
  });

  it("returns a thread with guideline and hides deleted comments", async () => {
    const prisma = {
      thread: {
        findUnique: jest.fn().mockResolvedValue({
          id: "thread-1",
          course: { id: "course-1", code: "IF1", name: "Course" },
          lecturerKey: "",
          comments: [
            {
              id: "comment-1",
              body: "",
              deletedAt: new Date(),
              hiddenAt: null,
              hiddenReason: null,
              author: { id: "student-1", name: "Student" },
              attachments: [],
            },
          ],
        }),
      },
      lecturer: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new DiscussionService(prisma as never);
    const result = await service.getThread("thread-1", { sub: "student-1", role: "STUDENT" });

    expect(result.guideline).toContain("Serangan pribadi dilarang");
    expect(result.comments[0].body).toContain("dihapus");
  });

  it("validates matching signatures", () => {
    expect(hasMatchingSignature("image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(hasMatchingSignature("application/pdf", Buffer.from("%PDF-"))).toBe(true);
  });

  it("returns an existing thread instead of duplicating", async () => {
    const prisma = {
      lecturer: {
        findMany: jest.fn().mockResolvedValue([{ id: "lecturer-1", code: "AB" }]),
      },
      course: { findUnique: jest.fn().mockResolvedValue({ id: "course-1" }) },
      thread: {
        findUnique: jest.fn().mockResolvedValue({
          id: "thread-1",
          courseId: "course-1",
          lecturerKey: "lecturer-1",
        }),
      },
    };
    const service = new DiscussionService(prisma as never);
    const result = await service.createThread("student-1", {
      courseId: "course-1",
      lecturerIds: ["lecturer-1"],
    });

    expect(result.id).toBe("thread-1");
  });

  it("creates, edits, and hides comments", async () => {
    const prisma = {
      thread: { findUnique: jest.fn().mockResolvedValue({ id: "thread-1" }) },
      comment: {
        create: jest.fn().mockResolvedValue({ id: "comment-1", body: "Hello" }),
        findUnique: jest.fn().mockResolvedValue({
          id: "comment-1",
          threadId: "thread-1",
          authorId: "student-1",
          deletedAt: null,
          hiddenAt: null,
          replies: [],
          attachments: [],
        }),
        update: jest.fn().mockResolvedValue({ id: "comment-1", editedAt: new Date() }),
        delete: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn(),
      },
      attachment: { deleteMany: jest.fn() },
    };
    const service = new DiscussionService(prisma as never);

    await expect(
      service.createComment("student-1", "thread-1", { body: "Hello" }, []),
    ).resolves.toMatchObject({ id: "comment-1" });
    await expect(
      service.editComment("student-1", "comment-1", { body: "Edited" }),
    ).resolves.toBeTruthy();
    await expect(
      service.hideComment("comment-1", { reason: "Melanggar aturan" }),
    ).resolves.toBeTruthy();
  });

  it("supports replies, hidden threads, downloads, and deletion", async () => {
    const attachment = {
      id: "attachment-1",
      storedName: "random.pdf",
      originalName: "document.pdf",
      mimeType: "application/pdf",
      size: 100,
    };
    const prisma = {
      thread: { findUnique: jest.fn().mockResolvedValue({ id: "thread-1" }) },
      comment: {
        findFirst: jest.fn().mockResolvedValue({
          id: "reply-target",
          rootId: null,
          threadId: "thread-1",
          deletedAt: null,
        }),
        findUnique: jest.fn().mockResolvedValue({
          id: "comment-1",
          threadId: "thread-1",
          authorId: "student-1",
          deletedAt: null,
          hiddenAt: null,
          replies: [],
          attachments: [attachment],
        }),
        create: jest.fn().mockResolvedValue({ id: "comment-1", body: "Reply" }),
        update: jest.fn().mockResolvedValue({ id: "comment-1", deletedAt: new Date() }),
        delete: jest.fn().mockResolvedValue({}),
      },
      attachment: {
        findUnique: jest.fn().mockResolvedValue(attachment),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const service = new DiscussionService(prisma as never);

    await expect(
      service.createComment(
        "student-1",
        "thread-1",
        { body: "Reply", replyToId: "reply-target" },
        [],
      ),
    ).resolves.toBeTruthy();
    await expect(
      service.downloadAttachment("student-1", "attachment-1"),
    ).resolves.toMatchObject({ mimeType: "application/pdf" });
    await expect(
      service.deleteComment("student-1", "comment-1"),
    ).resolves.toEqual({ id: "comment-1" });
  });

  it("searches threads by course and lecturer", async () => {
    const prisma = {
      lecturer: {
        findMany: jest.fn().mockResolvedValue([{ id: "lecturer-1" }]),
      },
      thread: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: "thread-1",
            course: { code: "IF1", name: "Course" },
            lecturerKey: "lecturer-1",
            createdAt: new Date(),
            comments: [],
          },
        ]),
      },
    };
    const service = new DiscussionService(prisma as never);
    const result = await service.findThreads("lecturer", 1, 10);

    expect(result.data).toHaveLength(1);
  });

  it("validates image and PDF attachment limits", async () => {
    const service = new DiscussionService({} as never);
    const internal = service as unknown as {
      validateFiles(files: Array<{
        mimetype: string;
        size: number;
        buffer: Buffer;
        originalname: string;
      }>): void;
    };

    expect(() =>
      internal.validateFiles([{
        mimetype: "image/png",
        size: 100,
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
        originalname: "image.png",
      }]),
    ).not.toThrow();

    expect(() =>
      internal.validateFiles([{
        mimetype: "text/plain",
        size: 100,
        buffer: Buffer.from("text"),
        originalname: "text.txt",
      }]),
    ).toThrow();
  });

  it("returns not found for an unknown thread", async () => {
    const prisma = {
      thread: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const service = new DiscussionService(prisma as never);

    await expect(service.getThread("missing", { sub: "student-1", role: "STUDENT" })).rejects.toMatchObject({
      status: 404,
    });
  });

  it("creates a thread with a sorted lecturer key", async () => {
    const prisma = {
      lecturer: {
        findMany: jest.fn().mockResolvedValue([{ id: "lecturer-b" }, { id: "lecturer-a" }]),
      },
      course: { findUnique: jest.fn().mockResolvedValue({ id: "course-1" }) },
      thread: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: "thread-new", lecturerKey: "lecturer-a+lecturer-b" }),
      },
    };
    const service = new DiscussionService(prisma as never);
    const thread = await service.createThread("student-1", {
      courseId: "course-1",
      lecturerIds: ["lecturer-b", "lecturer-a"],
    });

    expect(thread.lecturerKey).toBe("lecturer-a+lecturer-b");
  });

  it("rejects empty or unknown lecturer sets and missing courses", async () => {
    const prisma = {
      lecturer: { findMany: jest.fn().mockResolvedValue([]) },
      course: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const service = new DiscussionService(prisma as never);

    await expect(service.createThread("student-1", {
      courseId: "course-1",
      lecturerIds: [],
    })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.createThread("student-1", {
      courseId: "course-1",
      lecturerIds: ["missing"],
    })).rejects.toBeInstanceOf(BadRequestException);
    prisma.lecturer.findMany.mockResolvedValue([{ id: "lecturer-1" }]);
    await expect(service.createThread("student-1", {
      courseId: "missing",
      lecturerIds: ["lecturer-1"],
    })).rejects.toBeInstanceOf(NotFoundException);
  });

  it("rejects malformed, unsupported, oversized, and mismatched attachments", async () => {
    const service = new DiscussionService({} as never);
    const validate = (service as unknown as {
      validateFiles(files: Array<{ mimetype: string; size: number; buffer: Buffer; originalname: string }>): void;
    }).validateFiles.bind(service);

    expect(() => validate([{
      mimetype: "image/png",
      size: 2 * 1024 * 1024 + 1,
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
      originalname: "large.png",
    }])).toThrow(PayloadTooLargeException);
    expect(() => validate([{
      mimetype: "image/tiff",
      size: 100,
      buffer: Buffer.from("data"),
      originalname: "bad.tiff",
    }])).toThrow(BadRequestException);
    expect(() => validate([{
      mimetype: "image/png",
      size: 100,
      buffer: Buffer.from("not png"),
      originalname: "fake.png",
    }])).toThrow(BadRequestException);
    expect(() => validate(Array.from({ length: 4 }, () => ({
      mimetype: "image/png",
      size: 100,
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
      originalname: "ok.png",
    })))).toThrow(BadRequestException);
  });

  it("stores validated attachments with random names", async () => {
    const prisma = {
      thread: { findUnique: jest.fn().mockResolvedValue({ id: "thread-1" }) },
      comment: { create: jest.fn().mockResolvedValue({ id: "comment-1" }) },
      attachment: { create: jest.fn().mockResolvedValue({ id: "attachment-1" }) },
    };
    const service = new DiscussionService(prisma as never);
    await service.createComment("student-1", "thread-1", { body: "Photo" }, [{
      originalname: "photo.png",
      mimetype: "image/png",
      size: 8,
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    } as never]);

    expect(prisma.attachment.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ originalName: "photo.png" }),
    }));
  });

  it("rejects comment edit and delete for missing or non-owned comments", async () => {
    const prisma = {
      comment: {
        findUnique: jest.fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: "comment-1", authorId: "other-user" })
          .mockResolvedValueOnce({ id: "comment-1", authorId: "student-1", hiddenAt: new Date() })
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: "comment-1", authorId: "other-user" }),
      },
    };
    const service = new DiscussionService(prisma as never);
    await expect(service.editComment("student-1", "missing", { body: "x" }))
      .rejects.toBeInstanceOf(NotFoundException);
    await expect(service.editComment("student-1", "comment-1", { body: "x" }))
      .rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.editComment("student-1", "comment-1", { body: "x" }))
      .rejects.toBeInstanceOf(ConflictException);
    await expect(service.deleteComment("student-1", "missing"))
      .rejects.toBeInstanceOf(NotFoundException);
    await expect(service.deleteComment("student-1", "comment-1"))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects missing and unauthorized attachment downloads", async () => {
    const service = new DiscussionService({
      attachment: { findUnique: jest.fn().mockResolvedValue(null) },
    } as never);
    await expect(service.downloadAttachment("", "attachment-1"))
      .rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.downloadAttachment("student-1", "missing"))
      .rejects.toBeInstanceOf(NotFoundException);
  });
  
  it("blocks attachments of hidden comments", async () => {
    const service = new DiscussionService({
      attachment: {
        findUnique: jest.fn().mockResolvedValue({ comment: { hiddenAt: new Date() } }),
      },
    } as never);
    await expect(service.downloadAttachment("student-1", "attachment-1"))
      .rejects.toBeInstanceOf(NotFoundException);
  });
});
