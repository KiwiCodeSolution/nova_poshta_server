import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { RootGuard } from './root.guard';

const contextWith = (user?: { role: string }) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

describe('RootGuard', () => {
  const guard = new RootGuard();

  it('пускає root', () => {
    expect(guard.canActivate(contextWith({ role: 'root' }))).toBe(true);
  });

  it('не пускає admin', () => {
    expect(() => guard.canActivate(contextWith({ role: 'admin' }))).toThrow(
      ForbiddenException,
    );
  });

  it('не пускає запит без користувача', () => {
    expect(() => guard.canActivate(contextWith())).toThrow(ForbiddenException);
  });
});
