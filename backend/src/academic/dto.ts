import { Grade, TermType } from "@prisma/client";
import { IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from "class-validator";

export class CreateGradeDto {
  @IsUUID()
  courseId!: string;

  @IsEnum(Grade)
  grade!: Grade;

  @IsInt()
  @Min(2000)
  @Max(2100)
  year!: number;

  @IsEnum(TermType)
  term!: TermType;
}

export class UpdateGradeDto {
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @IsEnum(Grade)
  grade!: Grade;

  @IsInt()
  @Min(2000)
  @Max(2100)
  year!: number;

  @IsEnum(TermType)
  term!: TermType;
}
