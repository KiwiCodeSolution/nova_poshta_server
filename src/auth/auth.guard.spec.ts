import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from './auth.guard';

describe('AuthGuard', () => {
  const jwt = { verifyAsync: jest.fn() };
  const users = { findAuthUser: jest.fn() };
  const guard = new AuthGuard(jwt as any, users as any);

  const run = (authorization?: string) => {
    const request: any = { headers: { authorization } };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { request, result: guard.canActivate(context) };
  };

  beforeEach(() => jest.resetAllMocks());

  it('без заголовка Authorization — 401', async () => {
    await expect(run().result).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('не Bearer-схема — 401', async () => {
    await expect(run('Basic abc').result).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('недійсний токен — 401', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    await expect(run('Bearer bad').result).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('користувача вже видалено — 401, хоч токен ще чинний', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: '507f1f77bcf86cd799439011' });
    users.findAuthUser.mockResolvedValue(null);
    await expect(run('Bearer ok').result).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('чинний токен: роль береться з БД і кладеться в request.user', async () => {
    const user = { id: '1', username: 'u', role: 'root' };
    jwt.verifyAsync.mockResolvedValue({ sub: '1', role: 'admin' });
    users.findAuthUser.mockResolvedValue(user);
    const { request, result } = run('Bearer ok');
    await expect(result).resolves.toBe(true);
    expect(request.user).toBe(user);
  });
});
