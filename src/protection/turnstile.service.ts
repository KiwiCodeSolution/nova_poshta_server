import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT_MS = 5000;

export type TurnstileResult = 'ok' | 'invalid' | 'skipped';

// Перевірка токена Cloudflare Turnstile.
// - немає TURNSTILE_SECRET_KEY або Cloudflare не відповів → 'skipped': форма працює
//   без CAPTCHA, у лог іде попередження (рішення власниці: краще пропустити, ніж
//   втратити звернення);
// - Cloudflare відповів, що токен хибний → 'invalid'.
// Тіло відповіді Cloudflare клієнту не віддаємо.
@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);
  private warnedNoKey = false;

  constructor(private readonly config: ConfigService) {}

  async verify(
    token: string | undefined,
    ip?: string,
  ): Promise<TurnstileResult> {
    const secret = this.config.get<string>('TURNSTILE_SECRET_KEY');
    if (!secret) {
      if (!this.warnedNoKey) {
        this.logger.warn(
          'TURNSTILE_SECRET_KEY не задано — форми приймаються без CAPTCHA',
        );
        this.warnedNoKey = true;
      }
      return 'skipped';
    }
    if (!token) return 'invalid';

    try {
      const body = new URLSearchParams({ secret, response: token });
      if (ip) body.set('remoteip', ip);
      const res = await axios.post(VERIFY_URL, body.toString(), {
        timeout: TIMEOUT_MS,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      return res.data?.success === true ? 'ok' : 'invalid';
    } catch (error) {
      this.logger.error(
        `Turnstile недоступний, форму пропущено без CAPTCHA: ${(error as Error).message}`,
      );
      return 'skipped';
    }
  }
}
