import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

// Вхід в адмінку йде через NextAuth: на бек стукає сервер фронта, а не браузер.
// Тому IP у всіх, хто входить, однаковий, і ліміт за IP блокує всіх одразу.
// Рахуємо спроби за логіном: підбір пароля до одного акаунта обмежений,
// а інші адміни не страждають.
export const loginTracker = (username: unknown): string =>
  typeof username === 'string' && username.trim()
    ? `login:${username.trim().toLowerCase().slice(0, 100)}`
    : 'login:anonymous';

@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    return loginTracker(req?.body?.username);
  }
}
