import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { MIN_PASSWORD_LENGTH } from '../../users/dto/update_user.dto';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  readonly currentPassword: string;

  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  // bcrypt враховує лише перші 72 байти
  @MaxLength(72)
  readonly newPassword: string;
}
