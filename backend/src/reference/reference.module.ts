import { Module } from "@nestjs/common";
import { LecturerController, TermController } from "./reference.controller";
import { LecturerService } from "./lecturer.service";
import { TermService } from "./term.service";

@Module({ controllers: [LecturerController, TermController], providers: [LecturerService, TermService] })
export class ReferenceModule {}
