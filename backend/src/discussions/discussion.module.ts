import { Module } from "@nestjs/common";
import {
  AdminCommentController,
  AttachmentController,
  CommentController,
  DiscussionController,
} from "./discussion.controller";
import { DiscussionService } from "./discussion.service";

@Module({
  controllers: [
    DiscussionController,
    CommentController,
    AdminCommentController,
    AttachmentController,
  ],
  providers: [DiscussionService],
})
export class DiscussionModule {}
