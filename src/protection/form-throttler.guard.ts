import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

// Адреса «петлі»: так виглядає клієнт, якщо nginx не передав X-Forwarded-For
// (або бек викликали з тієї ж машини).
export const isLoopback = (ip?: string): boolean =>
  !ip ||
  ip === '::1' ||
  ip === '127.0.0.1' ||
  ip === '::ffff:127.0.0.1' ||
  ip.startsWith('127.');

// Ліміт запитів за IP. Якщо справжнього IP не видно (усі запити від 127.0.0.1),
// ліміт пропускаємо: інакше всі відвідувачі ділили б одне відро й сайт «лягав» би
// для всіх. Захист тоді дає CAPTCHA, а в логу лишається попередження.
@Injectable()
export class FormThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    return isLoopback(req?.ip);
  }
}
