import { BadRequestException } from '@nestjs/common';
import axios from 'axios';
import { isLoopback } from './form-throttler.guard';
import { TurnstileGuard } from './turnstile.guard';
import { TurnstileService } from './turnstile.service';

jest.mock('axios');
const post = axios.post as jest.Mock;

const service = (secret?: string) =>
  new TurnstileService({ get: () => secret } as any);

describe('isLoopback', () => {
  it.each(['127.0.0.1', '::1', '::ffff:127.0.0.1', '', undefined])(
    '%p — адреса петлі, ліміт пропускається',
    (ip) => expect(isLoopback(ip as any)).toBe(true),
  );
  it.each(['203.0.113.7', '2001:db8::1'])('%s — справжній клієнт', (ip) =>
    expect(isLoopback(ip)).toBe(false),
  );
});

describe('TurnstileService', () => {
  beforeEach(() => post.mockReset());

  it('без секретного ключа форму пропускає й до Cloudflare не звертається', async () => {
    expect(await service(undefined).verify('t', '1.2.3.4')).toBe('skipped');
    expect(post).not.toHaveBeenCalled();
  });

  it('є ключ, але немає токена — invalid', async () => {
    expect(await service('s').verify(undefined)).toBe('invalid');
    expect(post).not.toHaveBeenCalled();
  });

  it('Cloudflare підтвердив — ok, секрет і IP ідуть у тілі запиту', async () => {
    post.mockResolvedValue({ data: { success: true } });
    expect(await service('sec').verify('tok', '9.9.9.9')).toBe('ok');
    const [url, body, opts] = post.mock.calls[0];
    expect(url).toContain('challenges.cloudflare.com');
    expect(body).toContain('secret=sec');
    expect(body).toContain('response=tok');
    expect(body).toContain('remoteip=9.9.9.9');
    expect(opts.timeout).toBeGreaterThan(0);
  });

  it('Cloudflare відхилив токен — invalid', async () => {
    post.mockResolvedValue({ data: { success: false } });
    expect(await service('s').verify('bad')).toBe('invalid');
  });

  it('Cloudflare недоступний — форму пропускає', async () => {
    post.mockRejectedValue(new Error('timeout'));
    expect(await service('s').verify('tok')).toBe('skipped');
  });
});

describe('TurnstileGuard', () => {
  const ctx = (body: any) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ body, ip: '1.1.1.1' }) }),
    }) as any;

  it('прибирає токен із тіла, щоб DTO й лист його не бачили', async () => {
    const verify = jest.fn().mockResolvedValue('ok');
    const body: any = { name: 'a', turnstileToken: 'tok' };
    await new TurnstileGuard({ verify } as any).canActivate(ctx(body));
    expect(body).toEqual({ name: 'a' });
    expect(verify).toHaveBeenCalledWith('tok', '1.1.1.1');
  });

  it('хибний токен — 400', async () => {
    const guard = new TurnstileGuard({
      verify: jest.fn().mockResolvedValue('invalid'),
    } as any);
    await expect(guard.canActivate(ctx({}))).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('skipped — форма проходить', async () => {
    const guard = new TurnstileGuard({
      verify: jest.fn().mockResolvedValue('skipped'),
    } as any);
    await expect(guard.canActivate(ctx({}))).resolves.toBe(true);
  });

  it('токен не рядок — рахується як відсутній', async () => {
    const verify = jest.fn().mockResolvedValue('invalid');
    await expect(
      new TurnstileGuard({ verify } as any).canActivate(
        ctx({ turnstileToken: { $ne: 1 } }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(verify).toHaveBeenCalledWith(undefined, '1.1.1.1');
  });
});
