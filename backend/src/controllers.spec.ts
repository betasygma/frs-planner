import { AcademicController } from "./academic/academic.controller";
import { AcademicService } from "./academic/academic.service";
import { AuthController } from "./auth/auth.controller";
import { AuthService } from "./auth/auth.service";
import {
  AdminCommentController,
  AttachmentController,
  CommentController,
  DiscussionController,
} from "./discussions/discussion.controller";
import { DiscussionService } from "./discussions/discussion.service";
import { AdminImportController, OfferingController } from "./offerings/offering.controller";
import { ImportService } from "./offerings/import.service";
import { OfferingService } from "./offerings/offering.service";
import { PublicationController } from "./publications/publication.controller";
import { PublicationService } from "./publications/publication.service";
import { SchemeController } from "./schemes/scheme.controller";
import { SchemeService } from "./schemes/scheme.service";

const request = { user: { sub: "user-1" }, cookies: { refresh_token: "refresh" } };

describe("controllers", () => {
  it("delegates academic grade and summary operations", () => {
    const service = Object.fromEntries([
      "getGrades", "createGrade", "updateGrade", "deleteGrade", "getSummary", "getStudyMap",
    ].map((method) => [method, jest.fn()])) as unknown as AcademicService;
    const controller = new AcademicController(service);
    const dto = { courseId: "course-1" };

    controller.getGrades(request as never, { page: 1, limit: 20 });
    controller.createGrade(request as never, dto as never);
    controller.updateGrade(request as never, "grade-1", dto as never);
    controller.deleteGrade(request as never, "grade-1");
    controller.getSummary(request as never);
    controller.getStudyMap(request as never);

    expect(service.getGrades).toHaveBeenCalledWith("user-1", { page: 1, limit: 20 });
    expect(service.createGrade).toHaveBeenCalledWith("user-1", dto);
    expect(service.updateGrade).toHaveBeenCalledWith("user-1", "grade-1", dto);
    expect(service.deleteGrade).toHaveBeenCalledWith("user-1", "grade-1");
    expect(service.getSummary).toHaveBeenCalledWith("user-1");
    expect(service.getStudyMap).toHaveBeenCalledWith("user-1");
  });

  it("delegates authentication operations and reads cookie values", () => {
    const service = Object.fromEntries([
      "register", "verify", "login", "refresh", "logout", "me",
    ].map((method) => [method, jest.fn()])) as unknown as AuthService;
    const controller = new AuthController(service);
    const dto = { token: "verify", email: "student@example.com", password: "password" };
    const response = {} as never;

    controller.register(dto as never);
    controller.verify(dto as never);
    controller.login(dto as never, response);
    controller.refresh(request as never, response);
    controller.logout(request as never, response);
    controller.me(request as never);

    expect(service.register).toHaveBeenCalledWith(dto);
    expect(service.verify).toHaveBeenCalledWith("verify");
    expect(service.login).toHaveBeenCalledWith(dto, response);
    expect(service.refresh).toHaveBeenCalledWith("refresh", response);
    expect(service.logout).toHaveBeenCalledWith("refresh", response);
    expect(service.me).toHaveBeenCalledWith("user-1");
  });

  it("delegates discussion, comment moderation, and attachment download", async () => {
    const service = Object.fromEntries([
      "findThreads", "findThreadId", "createThread", "getThread", "createComment", "editComment",
      "deleteComment", "hideComment", "downloadAttachment",
    ].map((method) => [method, jest.fn().mockResolvedValue({
      filePath: "file.pdf", originalName: "original.pdf", mimeType: "application/pdf",
    })])) as unknown as DiscussionService;
    const threads = new DiscussionController(service);
    const comments = new CommentController(service);
    const adminComments = new AdminCommentController(service);
    const attachments = new AttachmentController(service);
    const dto = { body: "comment" };

    threads.findThreads("search", "2", "5");
    threads.findThreads();
    threads.createThread(request as never, dto as never);
    threads.getThread(request as never, "thread-1");
    threads.lookupThread("course-1", "a,b");
    threads.lookupThread();
    threads.createComment(request as never, "thread-1", dto as never, []);
    comments.editComment(request as never, "comment-1", dto as never);
    comments.deleteComment(request as never, "comment-1");
    adminComments.hideComment("comment-1", { reason: "reason" } as never);
    const response = { attachment: jest.fn(), setHeader: jest.fn(), sendFile: jest.fn() };
    await attachments.download(request as never, "attachment-1", response as never);

    expect(service.findThreads).toHaveBeenNthCalledWith(1, "search", 2, 5);
    expect(service.findThreads).toHaveBeenNthCalledWith(2, undefined, 1, 20);
    expect(service.createThread).toHaveBeenCalledWith("user-1", dto);
    expect(service.getThread).toHaveBeenCalledWith("thread-1", request.user);
    expect(service.findThreadId).toHaveBeenNthCalledWith(1, "course-1", ["a", "b"]);
    expect(service.findThreadId).toHaveBeenNthCalledWith(2, "", []);
    expect(service.createComment).toHaveBeenCalledWith("user-1", "thread-1", dto, []);
    expect(service.editComment).toHaveBeenCalledWith("user-1", "comment-1", dto);
    expect(service.deleteComment).toHaveBeenCalledWith("user-1", "comment-1");
    expect(service.hideComment).toHaveBeenCalledWith("comment-1", { reason: "reason" });
    expect(service.downloadAttachment).toHaveBeenCalledWith("user-1", "attachment-1");
    expect(response.setHeader).toHaveBeenNthCalledWith(1, "Content-Type", "application/pdf");
    expect(response.attachment).toHaveBeenCalledWith("original.pdf");
    expect(response.setHeader).toHaveBeenNthCalledWith(2, "X-Content-Type-Options", "nosniff");
    expect(response.sendFile).toHaveBeenCalledWith("file.pdf");
  });

  it("delegates offering lookup and imports with dry-run parsing", () => {
    const offerings = { findAll: jest.fn(), findOne: jest.fn() } as unknown as OfferingService;
    const importer = { importFile: jest.fn() } as unknown as ImportService;
    const controller = new OfferingController(offerings);
    const adminController = new AdminImportController(importer);
    const query = { page: 2 };
    const file = { originalname: "schedule.csv" };

    controller.findAll(request as never, query as never);
    controller.findOne("offering-1");
    adminController.importOfferings(file as never, "true");
    adminController.importOfferings(file as never);

    expect(offerings.findAll).toHaveBeenCalledWith("user-1", query);
    expect(offerings.findOne).toHaveBeenCalledWith("offering-1");
    expect(importer.importFile).toHaveBeenNthCalledWith(1, file, true);
    expect(importer.importFile).toHaveBeenNthCalledWith(2, file, false);
  });

  it("delegates publication operations", () => {
    const service = { getChanges: jest.fn(), publish: jest.fn(), subscribe: jest.fn() } as unknown as PublicationService;
    const controller = new PublicationController(service);
    const dto = { termId: "term-1", message: "update" };

    const query = { termId: "term-1", page: 2, limit: 5 };
    controller.getChanges(query);
    controller.publish(request as never, dto as never);
    controller.subscribe(request as never, { subscribed: true } as never);

    expect(service.getChanges).toHaveBeenCalledWith("term-1", query);
    expect(service.publish).toHaveBeenCalledWith("user-1", dto);
    expect(service.subscribe).toHaveBeenCalledWith("user-1", true);
  });

  it("delegates scheme CRUD and item operations", () => {
    const service = Object.fromEntries([
      "findAll", "create", "findOne", "rename", "duplicate", "delete", "addItem", "removeItem",
    ].map((method) => [method, jest.fn()])) as unknown as SchemeService;
    const controller = new SchemeController(service);
    const dto = { name: "Fall plan" };

    controller.findAll(request as never, { page: 1, limit: 20 });
    controller.create(request as never, dto as never);
    controller.findOne(request as never, "scheme-1");
    controller.rename(request as never, "scheme-1", dto as never);
    controller.duplicate(request as never, "scheme-1");
    controller.delete(request as never, "scheme-1");
    controller.addItem(request as never, "scheme-1", "offering-1");
    controller.removeItem(request as never, "scheme-1", "offering-1");

    expect(service.findAll).toHaveBeenCalledWith("user-1", { page: 1, limit: 20 });
    expect(service.create).toHaveBeenCalledWith("user-1", dto);
    expect(service.findOne).toHaveBeenCalledWith("user-1", "scheme-1");
    expect(service.rename).toHaveBeenCalledWith("user-1", "scheme-1", dto);
    expect(service.duplicate).toHaveBeenCalledWith("user-1", "scheme-1");
    expect(service.delete).toHaveBeenCalledWith("user-1", "scheme-1");
    expect(service.addItem).toHaveBeenCalledWith("user-1", "scheme-1", "offering-1", false);
    expect(service.removeItem).toHaveBeenCalledWith("user-1", "scheme-1", "offering-1");
  });
});
