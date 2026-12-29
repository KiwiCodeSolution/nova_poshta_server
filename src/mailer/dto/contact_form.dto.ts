import {
  Equals,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ContactFormDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  message: string;

  // згода з чекбокса форми. Необов'язкова, доки старий фронт її не надсилає
  @IsOptional()
  @Equals(true)
  consent?: boolean;

  // honeypot: приховане поле, яке заповнюють лише боти
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}
