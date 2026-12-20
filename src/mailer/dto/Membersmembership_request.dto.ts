import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class MembershipRequestDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  region: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phone: string;

  // honeypot: приховане поле, яке заповнюють лише боти
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}
