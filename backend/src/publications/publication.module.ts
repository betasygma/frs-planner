import { Module } from "@nestjs/common";
import { MailModule } from "../mail/mail.module";
import { PublicationController } from "./publication.controller";
import { PublicationService } from "./publication.service";

@Module({
  imports: [MailModule],
  controllers: [PublicationController],
  providers: [PublicationService],
})
export class PublicationModule {}
