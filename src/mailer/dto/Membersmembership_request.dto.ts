import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class MembershipRequestDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  region: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phone: string;
}
