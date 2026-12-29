import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

// Ставити після AuthGuard: спроби рахуємо за обліковим записом, а не за IP
@Injectable()
export class PasswordThrottlerGuard extends ThrottlerGuard {
  protected errorMessage = 'Забагато спроб. Спробуйте через 15 хвилин.';

  protected async getTracker(req: Record<string, any>): Promise<string> {
    return `password:${req.user?.id}`;
  }
}
