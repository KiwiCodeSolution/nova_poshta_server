import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateSubscriptionDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsEmail()
  @MaxLength(254)
  email: string;
}
