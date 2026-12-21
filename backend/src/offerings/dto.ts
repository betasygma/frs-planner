import { Transform } from "class-transformer";
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from "class-validator";
import { Day, Program } from "@prisma/client";

export class OfferingQueryDto {
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @IsString()
  term?: string;

  @IsOptional()
  @IsEnum(Day)
  day?: Day;

  @IsOptional()
  @IsEnum(Program)
  program?: Program;

  @IsOptional()
  @IsString()
  course?: string;

  @IsOptional()
  @IsString()
  lecturer?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @Transform(({ value }) => value === "true")
  onlyEligible?: boolean;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  sort = "day";
}
