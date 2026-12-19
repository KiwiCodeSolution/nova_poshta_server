import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of, throwError } from 'rxjs';
import { AuditInterceptor } from './audit.interceptor';

describe('AuditInterceptor', () => {
  const service = { record: jest.fn() };
  const reflector = new Reflector();
  const interceptor = new AuditInterceptor(reflector, service as any);

  const run = (action: string | undefined, req: object, result$: any) => {
    jest.spyOn(reflector, 'get').mockReturnValue(action);
    const context = {
      getHandler: () => null,
      switchToHttp: () => ({ getRequest: () => req }),
    } as any;
    return lastValueFrom(
      interceptor.intercept(context, { handle: () => result$ }),
    );
  };

  beforeEach(() => service.record.mockReset());

  it('без позначки нічого не пише', async () => {
    await run(undefined, {}, of('ok'));
    expect(service.record).not.toHaveBeenCalled();
  });

  it('пише хто, що, над чим і звідки', async () => {
    await run(
      'news.create',
      { user: { username: 'anna' }, ip: '1.2.3.4', body: { title: 'x' } },
      of({ title: 'Нова новина', content: '<p>секрет</p>' }),
    );
    expect(service.record).toHaveBeenCalledWith({
      action: 'news.create',
      username: 'anna',
      target: 'Нова новина',
      ip: '1.2.3.4',
    });
  });

  it('видалення без відповіді — slug із адреси', async () => {
    await run(
      'news.delete',
      { user: { username: 'anna' }, params: { slug: 'stara' } },
      of(undefined),
    );
    expect(service.record.mock.calls[0][0].target).toBe('stara');
  });

  it('зміна облікового запису: назви полів, але не значення', async () => {
    await run(
      'user.update',
      { user: { username: 'root' }, body: { password: 'Secret123456!' } },
      of({ username: 'anna' }),
    );
    const entry = service.record.mock.calls[0][0];
    expect(entry.target).toBe('anna [password]');
    expect(JSON.stringify(entry)).not.toContain('Secret123456!');
  });

  it('вхід: логін із тіла, пароль і токен не пишуться', async () => {
    await run(
      'auth.login',
      { body: { username: 'anna', password: 'pw-123' } },
      of({ access_token: 'jwt-token' }),
    );
    expect(service.record).toHaveBeenCalledWith({
      action: 'auth.login',
      username: 'anna',
      target: '',
      ip: '',
    });
  });

  it('невдалий вхід пишеться, помилка йде далі', async () => {
    await expect(
      run(
        'auth.login',
        { body: { username: 'x' } },
        throwError(() => new UnauthorizedException()),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(service.record.mock.calls[0][0].action).toBe('auth.login_failed');
  });

  it('невдала дія адміна не пишеться', async () => {
    await expect(
      run(
        'news.create',
        {},
        throwError(() => new Error('boom')),
      ),
    ).rejects.toThrow('boom');
    expect(service.record).not.toHaveBeenCalled();
  });
});
