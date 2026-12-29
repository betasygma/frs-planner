import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AppController } from "./app.controller";
import { AuthModule } from "./auth/auth.module";
import { JwtAuthGuard } from "./auth/jwt-auth.guard";
import { RolesGuard } from "./auth/roles.guard";
import { PrismaModule } from "./prisma/prisma.module";
import { AcademicModule } from "./academic/academic.module";
import { OfferingModule } from "./offerings/offering.module";
import { SchemeModule } from "./schemes/scheme.module";
import { DiscussionModule } from "./discussions/discussion.module";
import { CourseModule } from "./courses/course.module";
import { ReferenceModule } from "./reference/reference.module";
import { PublicationModule } from "./publications/publication.module";

@Module({
  imports: [PrismaModule, AuthModule, AcademicModule, OfferingModule, SchemeModule, DiscussionModule, PublicationModule, CourseModule, ReferenceModule],
  controllers: [AppController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
