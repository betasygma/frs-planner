import { IsEmail, IsEnum, IsString, Matches, MaxLength, MinLength } from "class-validator";
import { Religion } from "@prisma/client";

export class RegisterDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsEmail()
  @Matches(/^(5025|5053|5054)\d{2}[12]\d{3}@student\.its\.ac\.id$/, {
    message: "email must be a valid ITS student email",
  })
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/[A-Za-z]/)
  @Matches(/\d/)
  password!: string;

  @IsEnum(Religion)
  religion!: Religion;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}

export class VerifyDto {
  @IsString()
  @MinLength(1)
  token!: string;
}
