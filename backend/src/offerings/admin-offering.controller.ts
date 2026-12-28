import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from "@nestjs/common";
import { Roles } from "../auth/decorators";
import { CreateOfferingDto, UpdateOfferingDto } from "./admin-offering.dto";
import { AdminOfferingService } from "./admin-offering.service";

@Roles("ADMIN")
@Controller("admin")
export class AdminOfferingController {
  constructor(private readonly service: AdminOfferingService) {}

  @Get("terms")
  findTerms() {
    return this.service.findTerms();
  }

  @Post("offerings")
  create(@Body() dto: CreateOfferingDto) {
    return this.service.create(dto);
  }

  @Patch("offerings/:id")
  update(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateOfferingDto) {
    return this.service.update(id, dto);
  }

  @Delete("offerings/:id")
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
