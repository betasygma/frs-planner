import { Module } from "@nestjs/common";
import { AcademicModule } from "../academic/academic.module";
import { SchemeController } from "./scheme.controller";
import { SchemeService } from "./scheme.service";

@Module({
  imports: [AcademicModule],
  controllers: [SchemeController],
  providers: [SchemeService],
})
export class SchemeModule {}
