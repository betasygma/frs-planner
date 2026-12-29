import { CourseType, Program, Religion } from "@prisma/client";
import { Type } from "class-transformer";
import {
  ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString,
  Max, MaxLength, Min, ValidateNested,
} from "class-validator";

export class AliasDto {
  @IsString() @IsNotEmpty() @MaxLength(30)
  alias!: string;

  @IsEnum(Program)
  program!: Program;
}

export class CourseDto {
  @IsString() @IsNotEmpty() @MaxLength(20)
  code!: string;

  @IsString() @IsNotEmpty() @MaxLength(120)
  name!: string;

  @IsInt() @Min(1) @Max(12)
  sks!: number;

  @IsInt() @Min(1) @Max(8)
  semester!: number;

  @IsEnum(CourseType)
  type!: CourseType;

  @IsBoolean()
  isDepartmental!: boolean;

  @IsOptional() @IsEnum(Religion)
  religion?: Religion | null;

  @IsArray() @ArrayMaxSize(20) @IsString({ each: true })
  prerequisiteCodes!: string[];

  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => AliasDto)
  aliases!: AliasDto[];
}
