import { Controller, Get, Param, Post, Query, Req, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Express } from "express";
import { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/decorators";
import { OfferingQueryDto } from "./dto";
import { OfferingService } from "./offering.service";
import { ImportService } from "./import.service";

@Controller("offerings")
export class OfferingController {
  constructor(
    private readonly offeringService: OfferingService,
  ) {}

  @Get()
  findAll(@Req() request: AuthenticatedRequest, @Query() query: OfferingQueryDto) {
    return this.offeringService.findAll(request.user.sub, query);
  }

  // Harus di atas ":id" agar "filters" tidak dibaca sebagai id kelas.
  @Get("filters")
  findFilterOptions(@Query("term") term?: string) {
    return this.offeringService.findFilterOptions(term);
  }

  @Get(":id")
  findOne(@Param("id") offeringId: string) {
    return this.offeringService.findOne(offeringId);
  }
}

@Controller("admin/offerings")
export class AdminImportController {
  constructor(private readonly importService: ImportService) {}

  @Roles("ADMIN")
  @Post("import")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 5 * 1024 * 1024 } }))
  importOfferings(
    @UploadedFile() file: Express.Multer.File,
    @Query("dryRun") dryRun = "false",
  ) {
    return this.importService.importFile(file, dryRun === "true");
  }
}
