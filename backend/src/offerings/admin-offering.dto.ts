import { Day } from "@prisma/client";
import { ArrayUnique, IsArray, IsEnum, IsNotEmpty, IsString, IsUUID, Matches, MaxLength, ValidateIf } from "class-validator";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
// Field boleh tidak dikirim, tetapi null tetap ditolak.
const Optional = () => ValidateIf((_, value) => value !== undefined);

export class CreateOfferingDto {
  @IsUUID()
  termId!: string;

  @IsString() @IsNotEmpty()
  courseCode!: string;

  @IsString() @IsNotEmpty() @MaxLength(10)
  className!: string;

  @IsEnum(Day)
  day!: Day;

  @Matches(TIME, { message: "startTime must be HH:MM" })
  startTime!: string;

  @Matches(TIME, { message: "endTime must be HH:MM" })
  endTime!: string;

  @IsString() @IsNotEmpty() @MaxLength(50)
  room!: string;

  @IsString() @IsNotEmpty() @MaxLength(10)
  language!: string;

  @IsArray() @ArrayUnique() @IsString({ each: true })
  lecturerCodes!: string[];
}

export class UpdateOfferingDto {
  @Optional() @IsString() @IsNotEmpty() @MaxLength(10)
  className?: string;

  @Optional() @IsEnum(Day)
  day?: Day;

  @Optional() @Matches(TIME, { message: "startTime must be HH:MM" })
  startTime?: string;

  @Optional() @Matches(TIME, { message: "endTime must be HH:MM" })
  endTime?: string;

  @Optional() @IsString() @IsNotEmpty() @MaxLength(50)
  room?: string;

  @Optional() @IsString() @IsNotEmpty() @MaxLength(10)
  language?: string;

  @Optional() @IsArray() @ArrayUnique() @IsString({ each: true })
  lecturerCodes?: string[];
}
