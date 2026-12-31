import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { PageQueryDto } from "../common/pagination";
import { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { AddItemDto, CreateSchemeDto, RenameSchemeDto } from "./dto";
import { SchemeService } from "./scheme.service";

@Controller("schemes")
export class SchemeController {
  constructor(private readonly schemeService: SchemeService) {}

  @Get()
  findAll(@Req() request: AuthenticatedRequest, @Query() query: PageQueryDto) {
    return this.schemeService.findAll(request.user.sub, query);
  }

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() dto: CreateSchemeDto) {
    return this.schemeService.create(request.user.sub, dto);
  }

  @Get(":id")
  findOne(@Req() request: AuthenticatedRequest, @Param("id") schemeId: string) {
    return this.schemeService.findOne(request.user.sub, schemeId);
  }

  @Patch(":id")
  rename(
    @Req() request: AuthenticatedRequest,
    @Param("id") schemeId: string,
    @Body() dto: RenameSchemeDto,
  ) {
    return this.schemeService.rename(request.user.sub, schemeId, dto);
  }

  @Post(":id/duplicate")
  duplicate(@Req() request: AuthenticatedRequest, @Param("id") schemeId: string) {
    return this.schemeService.duplicate(request.user.sub, schemeId);
  }

  @Delete(":id")
  delete(@Req() request: AuthenticatedRequest, @Param("id") schemeId: string) {
    return this.schemeService.delete(request.user.sub, schemeId);
  }

  @Post(":id/items/:offeringId")
  addItem(
    @Req() request: AuthenticatedRequest,
    @Param("id") schemeId: string,
    @Param("offeringId") offeringId: string,
    @Body() dto?: AddItemDto,
  ) {
    return this.schemeService.addItem(request.user.sub, schemeId, offeringId, dto?.advisorApproved === true);
  }

  @Delete(":id/items/:offeringId")
  removeItem(
    @Req() request: AuthenticatedRequest,
    @Param("id") schemeId: string,
    @Param("offeringId") offeringId: string,
  ) {
    return this.schemeService.removeItem(request.user.sub, schemeId, offeringId);
  }
}
