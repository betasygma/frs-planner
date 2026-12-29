import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from "@nestjs/common";
import { Roles } from "../auth/decorators";
import { LecturerDto, TermDto } from "./dto";
import { LecturerService } from "./lecturer.service";
import { TermService } from "./term.service";

@Roles("ADMIN")
@Controller("admin/lecturers")
export class LecturerController {
  constructor(private readonly service: LecturerService) {}

  @Get()
  findAll(@Query("search") search = "", @Query("page") page = "1", @Query("limit") limit = "20") {
    return this.service.findAll(search, Number(page), Number(limit));
  }

  @Post()
  create(@Body() dto: LecturerDto) {
    return this.service.create(dto);
  }

  @Patch(":id")
  update(@Param("id", ParseUUIDPipe) id: string, @Body() dto: LecturerDto) {
    return this.service.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}

// GET /admin/terms ada di AdminOfferingController.
@Roles("ADMIN")
@Controller("admin/terms")
export class TermController {
  constructor(private readonly service: TermService) {}

  @Post()
  create(@Body() dto: TermDto) {
    return this.service.create(dto);
  }

  @Patch(":id")
  update(@Param("id", ParseUUIDPipe) id: string, @Body() dto: TermDto) {
    return this.service.update(id, dto);
  }

  @Post(":id/activate")
  activate(@Param("id", ParseUUIDPipe) id: string) {
    return this.service.activate(id);
  }

  @Delete(":id")
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
