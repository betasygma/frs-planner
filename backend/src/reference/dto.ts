import { TermType } from "@prisma/client";
import { IsEnum, IsInt, IsNotEmpty, IsString, Max, MaxLength, Min } from "class-validator";

export class LecturerDto {
  @IsString() @IsNotEmpty() @MaxLength(20)
  code!: string;

  @IsString() @IsNotEmpty() @MaxLength(120)
  name!: string;
}

export class TermDto {
  @IsInt() @Min(2000) @Max(2100)
  year!: number;

  @IsEnum(TermType)
  type!: TermType;
}
