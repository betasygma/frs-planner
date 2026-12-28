import { Module } from "@nestjs/common";
import { AcademicModule } from "../academic/academic.module";
import { OfferingController } from "./offering.controller";
import { OfferingService } from "./offering.service";
import { ImportService } from "./import.service";
import { AdminImportController } from "./offering.controller";
import { AdminOfferingController } from "./admin-offering.controller";
import { AdminOfferingService } from "./admin-offering.service";

@Module({
  imports: [AcademicModule],
  controllers: [OfferingController, AdminImportController, AdminOfferingController],
  providers: [OfferingService, ImportService, AdminOfferingService],
})
export class OfferingModule {}
