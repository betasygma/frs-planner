import { Controller, Get } from "@nestjs/common";
import { Public, Roles } from "./auth/decorators";

@Controller()
export class AppController {
  @Public()
  @Get("health")
  health(): { status: "ok" } {
    return { status: "ok" };
  }

  @Roles("ADMIN")
  @Get("admin-health")
  adminHealth(): { status: "ok" } {
    return { status: "ok" };
  }
}
