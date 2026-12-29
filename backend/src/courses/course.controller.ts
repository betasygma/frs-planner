import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from "@nestjs/common";
import { Roles } from "../auth/decorators";
import { CourseService } from "./course.service";
import { CourseDto } from "./dto";

@Roles("ADMIN")
@Controller("admin/courses")
export class CourseController {
  constructor(private readonly service: CourseService) {}

  @Get()
  findAll(@Query("search") search = "", @Query("page") page = "1", @Query("limit") limit = "20") {
    return this.service.findAll(search, Number(page), Number(limit));
  }

  @Post()
  create(@Body() dto: CourseDto) {
    return this.service.create(dto);
  }

  @Patch(":id")
  update(@Param("id", ParseUUIDPipe) id: string, @Body() dto: CourseDto) {
    return this.service.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
