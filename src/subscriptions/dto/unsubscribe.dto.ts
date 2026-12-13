import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class UnsubscribeDto {
  @IsEmail()
  @MaxLength(254)
  email: string;

  // Необов'язковий лише на перехідний час: старі листи й поточний фронт шлють тільки email
  @IsOptional()
  @IsString()
  @MaxLength(100)
  token?: string;
}
