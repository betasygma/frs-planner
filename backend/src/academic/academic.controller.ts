import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { PageQueryDto } from "../common/pagination";
import { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { AcademicService } from "./academic.service";
import { CreateGradeDto, UpdateGradeDto } from "./dto";

@Controller()
export class AcademicController {
  constructor(private readonly academicService: AcademicService) {}

  @Get("grades")
  getGrades(@Req() request: AuthenticatedRequest, @Query() query: PageQueryDto) {
    return this.academicService.getGrades(request.user.sub, query);
  }

  @Post("grades")
  createGrade(@Req() request: AuthenticatedRequest, @Body() dto: CreateGradeDto) {
    return this.academicService.createGrade(request.user.sub, dto);
  }

  @Patch("grades/:id")
  updateGrade(
    @Req() request: AuthenticatedRequest,
    @Param("id") gradeId: string,
    @Body() dto: UpdateGradeDto,
  ) {
    return this.academicService.updateGrade(request.user.sub, gradeId, dto);
  }

  @Delete("grades/:id")
  deleteGrade(@Req() request: AuthenticatedRequest, @Param("id") gradeId: string) {
    return this.academicService.deleteGrade(request.user.sub, gradeId);
  }

  @Get("academic/summary")
  getSummary(@Req() request: AuthenticatedRequest) {
    return this.academicService.getSummary(request.user.sub);
  }

  @Get("academic/study-map")
  getStudyMap(@Req() request: AuthenticatedRequest) {
    return this.academicService.getStudyMap(request.user.sub);
  }
}
