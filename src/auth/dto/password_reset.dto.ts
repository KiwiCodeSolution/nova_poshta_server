import {
  IsEmail,
  IsHexadecimal,
  IsString,
  Length,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MIN_PASSWORD_LENGTH } from '../../users/dto/update_user.dto';

export class ForgotPasswordDto {
  @IsEmail()
  @MaxLength(254)
  readonly email: string;
}

export class ResetPasswordDto {
  @IsString()
  @IsHexadecimal()
  @Length(64, 64)
  readonly token: string;

  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  // bcrypt враховує лише перші 72 байти
  @MaxLength(72)
  readonly newPassword: string;
}
