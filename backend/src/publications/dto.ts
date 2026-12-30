import { IsBoolean, IsString, MinLength, MaxLength } from "class-validator";
import { PageQueryDto } from "../common/pagination";

export class PublishDto {
  @IsString()
  termId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  message!: string;
}

export class SubscriptionDto {
  @IsBoolean()
  subscribed!: boolean;
}

export class ChangesQueryDto extends PageQueryDto {
  @IsString()
  termId!: string;
}
