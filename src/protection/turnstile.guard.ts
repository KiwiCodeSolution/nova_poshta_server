import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { TurnstileService } from './turnstile.service';

export const TURNSTILE_FIELD = 'turnstileToken';

// Guard виконується до ValidationPipe, тому токен прибираємо з тіла сам:
// DTO форм його не знає (forbidNonWhitelisted) і в лист/БД він не потрапляє.
@Injectable()
export class TurnstileGuard implements CanActivate {
  constructor(private readonly turnstile: TurnstileService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const raw = req.body?.[TURNSTILE_FIELD];
    if (req.body && TURNSTILE_FIELD in req.body)
      delete req.body[TURNSTILE_FIELD];

    const token =
      typeof raw === 'string' && raw.length <= 4096 ? raw : undefined;
    const result = await this.turnstile.verify(token, req.ip);
    if (result === 'invalid') {
      throw new BadRequestException(
        'Не вдалося підтвердити, що ви не робот. Оновіть сторінку й спробуйте ще раз.',
      );
    }
    return true;
  }
}
