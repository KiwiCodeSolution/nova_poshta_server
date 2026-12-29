import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AuthController } from '../auth/auth.controller';
import { AuthGuard } from '../auth/auth.guard';
import { AuthService } from '../auth/auth.service';
import { UsersService } from '../users/users.service';
import { LIMITS } from './limits';
import { loginTracker } from './login-throttler.guard';
import { ProtectionModule } from './protection.module';

describe('loginTracker', () => {
  it('регістр і пробіли не дають обійти ліміт', () => {
    expect(loginTracker(' Admin ')).toBe(loginTracker('admin'));
  });

  it.each([undefined, null, '', '   ', { $ne: '' }, ['a'], 42])(
    '%p — спільне відро «anonymous»',
    (value) => expect(loginTracker(value)).toBe('login:anonymous'),
  );

  it('довгий логін обрізається', () => {
    expect(loginTracker('a'.repeat(1000)).length).toBeLessThan(120);
  });
});

describe('POST /auth/login — ліміт за логіном', () => {
  let app: INestApplication;
  const signIn = jest.fn().mockResolvedValue({ access_token: 'token' });

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [ProtectionModule],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: { signIn } },
        { provide: UsersService, useValue: {} },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(() => app.close());

  const login = (username: string) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ username, password: 'x' });

  it('вичерпаний ліміт одного логіну не блокує інші логіни з того самого IP', async () => {
    for (let i = 0; i < LIMITS.login.limit; i++) {
      await login('admin').expect(200);
    }
    await login('admin').expect(429);
    await login('root').expect(200);
  });
});
