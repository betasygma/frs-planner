import { Controller, Get, Param, Query, Req } from "@nestjs/common";
import { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { OfferingQueryDto } from "./dto";
import { OfferingService } from "./offering.service";

@Controller("offerings")
export class OfferingController {
  constructor(private readonly offeringService: OfferingService) {}

  @Get()
  findAll(@Req() request: AuthenticatedRequest, @Query() query: OfferingQueryDto) {
    return this.offeringService.findAll(request.user.sub, query);
  }

  @Get(":id")
  findOne(@Param("id") offeringId: string) {
    return this.offeringService.findOne(offeringId);
  }
}
