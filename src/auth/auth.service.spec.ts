import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const users = { findOneByUsername: jest.fn() };
  const jwt = { signAsync: jest.fn() };
  const service = new AuthService(users as any, jwt as any);
  const password = bcrypt.hashSync('Secret123!', 4);

  beforeEach(() => {
    jest.resetAllMocks();
    jwt.signAsync.mockResolvedValue('signed-token');
  });

  it('невідомий логін — 401', async () => {
    users.findOneByUsername.mockResolvedValue(null);
    await expect(service.signIn('nobody', 'x')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('хибний пароль — 401', async () => {
    users.findOneByUsername.mockResolvedValue({ _id: 'id1', password });
    await expect(service.signIn('u', 'wrong')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('у токен іде id запису (sub), логін і роль', async () => {
    users.findOneByUsername.mockResolvedValue({
      _id: { toString: () => 'id1' },
      username: 'u',
      role: 'root',
      password,
    });
    await expect(service.signIn('u', 'Secret123!')).resolves.toEqual({
      access_token: 'signed-token',
    });
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 'id1',
      username: 'u',
      role: 'root',
    });
  });

  it('старий запис без ролі вважається admin', async () => {
    users.findOneByUsername.mockResolvedValue({
      _id: 'id2',
      username: 'old',
      password,
    });
    await service.signIn('old', 'Secret123!');
    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'admin' }),
    );
  });
});
