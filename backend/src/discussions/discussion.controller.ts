import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFiles,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { Express, Response } from "express";
import { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { DiscussionService } from "./discussion.service";
import { CreateCommentDto, CreateThreadDto, EditCommentDto, HideCommentDto } from "./dto";
import { Roles } from "../auth/decorators";

@Controller("threads")
export class DiscussionController {
  constructor(private readonly discussionService: DiscussionService) {}

  @Get()
  findThreads(
    @Query("search") search?: string,
    @Query("page") page = "1",
    @Query("limit") limit = "20",
  ) {
    return this.discussionService.findThreads(search, Number(page), Number(limit));
  }

  @Post()
  createThread(@Req() request: AuthenticatedRequest, @Body() dto: CreateThreadDto) {
    return this.discussionService.createThread(request.user.sub, dto);
  }

  // Harus di atas ":id".
  @Get("lookup")
  lookupThread(@Query("courseId") courseId = "", @Query("lecturerIds") lecturerIds = "") {
    return this.discussionService.findThreadId(courseId, lecturerIds.split(",").filter(Boolean));
  }

  @Get(":id")
  getThread(@Req() request: AuthenticatedRequest, @Param("id") threadId: string) {
    return this.discussionService.getThread(threadId, request.user);
  }

  @Post(":id/comments")
  @UseInterceptors(FilesInterceptor("files", 3, { limits: { fileSize: 5 * 1024 * 1024 } }))
  createComment(
    @Req() request: AuthenticatedRequest,
    @Param("id") threadId: string,
    @Body() dto: CreateCommentDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.discussionService.createComment(request.user.sub, threadId, dto, files ?? []);
  }
}

@Controller("comments")
export class CommentController {
  constructor(private readonly discussionService: DiscussionService) {}

  @Patch(":id")
  editComment(
    @Req() request: AuthenticatedRequest,
    @Param("id") commentId: string,
    @Body() dto: EditCommentDto,
  ) {
    return this.discussionService.editComment(request.user.sub, commentId, dto);
  }

  @Delete(":id")
  deleteComment(
    @Req() request: AuthenticatedRequest,
    @Param("id") commentId: string,
  ) {
    return this.discussionService.deleteComment(request.user.sub, commentId);
  }
}

@Controller("admin/comments")
export class AdminCommentController {
  constructor(private readonly discussionService: DiscussionService) {}

  @Roles("ADMIN")
  @Patch(":id/hide")
  hideComment(
    @Param("id") commentId: string,
    @Body() dto: HideCommentDto,
  ) {
    return this.discussionService.hideComment(commentId, dto);
  }
}

@Controller("attachments")
export class AttachmentController {
  constructor(private readonly discussionService: DiscussionService) {}

  @Get(":id")
  async download(
    @Req() request: AuthenticatedRequest,
    @Param("id") attachmentId: string,
    @Res() response: Response,
  ) {
    const attachment = await this.discussionService.downloadAttachment(request.user.sub, attachmentId);
    response.setHeader("Content-Type", attachment.mimeType);
    response.setHeader("Content-Disposition", `attachment; filename="${attachment.originalName}"`);
    response.sendFile(attachment.filePath);
  }
}
