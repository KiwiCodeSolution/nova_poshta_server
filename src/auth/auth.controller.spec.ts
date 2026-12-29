import { Test } from '@nestjs/testing';
import { ProtectionModule } from '../protection/protection.module';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';

describe('AuthController', () => {
  let controller: AuthController;
  const authService = { signIn: jest.fn() };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [ProtectionModule],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: UsersService, useValue: {} },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AuthController);
  });

  it('створюється', () => {
    expect(controller).toBeDefined();
  });
});
