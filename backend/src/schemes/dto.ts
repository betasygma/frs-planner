import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class CreateSchemeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  termId?: string;
}

export class RenameSchemeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;
}

export class AddItemDto {
  @IsOptional()
  @IsBoolean()
  advisorApproved?: boolean;
}
