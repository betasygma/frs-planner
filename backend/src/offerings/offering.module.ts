import { Module } from "@nestjs/common";
import { AcademicModule } from "../academic/academic.module";
import { OfferingController } from "./offering.controller";
import { OfferingService } from "./offering.service";
import { ImportService } from "./import.service";
import { AdminImportController } from "./offering.controller";

@Module({
  imports: [AcademicModule],
  controllers: [OfferingController, AdminImportController],
  providers: [OfferingService, ImportService],
})
export class OfferingModule {}
