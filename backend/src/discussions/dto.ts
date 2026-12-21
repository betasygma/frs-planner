import { ArrayMaxSize, IsArray, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class CreateThreadDto {
  @IsString()
  courseId!: string;

  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  lecturerIds!: string[];
}

export class CreateCommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body!: string;

  @IsOptional()
  @IsString()
  replyToId?: string;
}

export class EditCommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body!: string;
}

export class HideCommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  reason!: string;
}
