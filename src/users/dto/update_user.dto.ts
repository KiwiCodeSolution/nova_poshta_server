import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { USER_ROLES, UserRole } from '../schemas/user.schema';

export const MIN_PASSWORD_LENGTH = 12;
// bcrypt враховує лише перші 72 байти
const MAX_PASSWORD_LENGTH = 72;

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  readonly username?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  readonly email?: string;

  // більше не зберігається; приймаємо, доки фронт у проді ще надсилає поле.
  // Прибрати після релізу фронту.
  @IsOptional()
  @IsString()
  @MaxLength(30)
  readonly phone?: string;

  // новий пароль; бек хешує
  @IsOptional()
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @MaxLength(MAX_PASSWORD_LENGTH)
  readonly password?: string;

  @IsOptional()
  @IsIn(USER_ROLES)
  readonly role?: UserRole;
}
