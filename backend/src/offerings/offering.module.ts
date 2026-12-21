import { Module } from "@nestjs/common";
import { AcademicModule } from "../academic/academic.module";
import { OfferingController } from "./offering.controller";
import { OfferingService } from "./offering.service";

@Module({
  imports: [AcademicModule],
  controllers: [OfferingController],
  providers: [OfferingService],
})
export class OfferingModule {}
