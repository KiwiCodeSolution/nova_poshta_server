import { IsEmail, IsString, MaxLength } from 'class-validator';

export class ConfirmSubscriptionDto {
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MaxLength(100)
  token: string;
}
