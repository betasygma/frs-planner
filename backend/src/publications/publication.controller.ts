import { Body, Controller, Get, Patch, Post, Query, Req } from "@nestjs/common";
import { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/decorators";
import { ChangesQueryDto, PublishDto, SubscriptionDto } from "./dto";
import { PublicationService } from "./publication.service";

@Controller("admin")
export class PublicationController {
  constructor(private readonly publicationService: PublicationService) {}

  @Roles("ADMIN")
  @Get("changes")
  getChanges(@Query() query: ChangesQueryDto) {
    return this.publicationService.getChanges(query.termId, query);
  }

  @Roles("ADMIN")
  @Post("publications")
  publish(@Req() request: AuthenticatedRequest, @Body() dto: PublishDto) {
    return this.publicationService.publish(request.user.sub, dto);
  }

  @Patch("subscription")
  subscribe(
    @Req() request: AuthenticatedRequest,
    @Body() dto: SubscriptionDto,
  ) {
    return this.publicationService.subscribe(request.user.sub, dto.subscribed);
  }
}
