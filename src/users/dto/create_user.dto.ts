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
import { MIN_PASSWORD_LENGTH } from './update_user.dto';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  readonly username: string;

  @IsEmail()
  @MaxLength(254)
  readonly email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  readonly phone: string;

  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @MaxLength(72)
  readonly password: string;

  @IsOptional()
  @IsIn(USER_ROLES)
  readonly role?: UserRole;
}
