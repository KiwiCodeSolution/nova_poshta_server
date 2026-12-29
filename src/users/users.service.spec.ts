import { BadRequestException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UsersService } from './users.service';

// Ланцюжок запиту mongoose: усі проміжні виклики повертають себе, exec дає значення
const query = (value: unknown) => {
  const q: any = {};
  for (const method of ['select', 'sort', 'limit', 'lean', 'collation']) {
    q[method] = () => q;
  }
  q.exec = () => Promise.resolve(value);
  return q;
};

describe('UsersService', () => {
  const model = {
    exists: jest.fn(),
    updateOne: jest.fn(),
    findById: jest.fn(),
    findByIdAndDelete: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    find: jest.fn(),
    findOneAndUpdate: jest.fn(),
    countDocuments: jest.fn(),
  };
  const config = { get: jest.fn() };
  const service = new UsersService(model as any, config as any);
  const id = '507f1f77bcf86cd799439011';

  beforeEach(() => jest.resetAllMocks());

  describe('findAuthUser', () => {
    it('не рядок або не ObjectId — null без запиту в БД', async () => {
      expect(await service.findAuthUser(undefined)).toBeNull();
      expect(await service.findAuthUser({ $ne: null })).toBeNull();
      expect(await service.findAuthUser('not-an-id')).toBeNull();
      expect(model.findById).not.toHaveBeenCalled();
    });

    it('видалений користувач — null', async () => {
      model.findById.mockReturnValue(query(null));
      expect(await service.findAuthUser(id)).toBeNull();
    });

    it('повертає id, логін і роль; старий запис без ролі — admin', async () => {
      model.findById.mockReturnValue(
        query({ _id: { toString: () => id }, username: 'u' }),
      );
      expect(await service.findAuthUser(id)).toEqual({
        id,
        username: 'u',
        role: 'admin',
      });
    });
  });

  describe('перший root (ROOT_EMAIL)', () => {
    it('якщо root уже є — нічого не змінює', async () => {
      model.exists.mockResolvedValue({ _id: id });
      await service.onApplicationBootstrap();
      expect(model.updateOne).not.toHaveBeenCalled();
    });

    it('без ROOT_EMAIL нікого не призначає', async () => {
      model.exists.mockResolvedValue(null);
      config.get.mockReturnValue(undefined);
      await service.onApplicationBootstrap();
      expect(model.updateOne).not.toHaveBeenCalled();
    });

    it('призначає root запису з email із ROOT_EMAIL', async () => {
      model.exists.mockResolvedValue(null);
      config.get.mockReturnValue(' boss@x.test ');
      model.updateOne.mockResolvedValue({ matchedCount: 1 });
      await service.onApplicationBootstrap();
      expect(model.updateOne).toHaveBeenCalledWith(
        { email: 'boss@x.test' },
        { role: 'root' },
      );
    });
  });

  describe('останній root', () => {
    it('не можна видалити', async () => {
      model.findById.mockReturnValue(query({ _id: id, role: 'root' }));
      model.countDocuments.mockResolvedValue(1);
      await expect(service.remove(id)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(model.findByIdAndDelete).not.toHaveBeenCalled();
    });

    it('не можна понизити до admin', async () => {
      model.findById.mockReturnValue(query({ _id: id, role: 'root' }));
      model.exists.mockResolvedValue(null);
      model.countDocuments.mockResolvedValue(1);
      await expect(
        service.update(id, { role: 'admin' } as any),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('якщо є інший root — видалення дозволене', async () => {
      model.findById.mockReturnValue(query({ _id: id, role: 'root' }));
      model.countDocuments.mockResolvedValue(2);
      model.findByIdAndDelete.mockReturnValue(query({ _id: id }));
      await expect(service.remove(id)).resolves.toEqual({ _id: id });
    });
  });

  describe('вхід: логін без урахування регістру', () => {
    const anna = { username: 'Hodna.Alina' };
    const other = { username: 'hodna.alina' };

    it('знаходить запис, введений іншим регістром', async () => {
      model.find.mockReturnValue(query([anna]));
      expect(await service.findOneByUsername('hodna.alina')).toBe(anna);
    });

    it('з двох схожих бере точний збіг', async () => {
      model.find.mockReturnValue(query([anna, other]));
      expect(await service.findOneByUsername('hodna.alina')).toBe(other);
    });

    it('два схожі без точного збігу — нікого', async () => {
      model.find.mockReturnValue(query([anna, other]));
      expect(await service.findOneByUsername('HODNA.ALINA')).toBeNull();
    });
  });

  describe('зміна власного пароля', () => {
    const current = 'old-password-123';
    const next = 'new-password-456';

    beforeEach(async () => {
      const password = await bcrypt.hash(current, 4);
      model.findById.mockReturnValue(query({ _id: id, password }));
      model.findByIdAndUpdate.mockReturnValue(query({ _id: id }));
    });

    it('неправильний поточний — 400 (не 401), нічого не пише', async () => {
      await expect(
        service.changeOwnPassword(id, 'wrong-password', next),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(model.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('новий такий самий, як поточний — 400', async () => {
      await expect(
        service.changeOwnPassword(id, current, current),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(model.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('зберігає лише хеш нового пароля', async () => {
      await service.changeOwnPassword(id, current, next);
      const [savedId, changes] = model.findByIdAndUpdate.mock.calls[0];
      expect(savedId).toBe(id);
      expect(Object.keys(changes)).toEqual(['password', '$unset']);
      expect(await bcrypt.compare(next, changes.password)).toBe(true);
    });
  });

  describe('скидання пароля листом', () => {
    const user = { _id: id, username: 'u', email: 'u@x.test' };

    beforeEach(() => {
      model.findByIdAndUpdate.mockReturnValue(query({ _id: id }));
    });

    it('невідома або неоднозначна пошта — нічого', async () => {
      model.find.mockReturnValue(query([]));
      expect(await service.issueResetToken('no@x.test')).toBeNull();
      model.find.mockReturnValue(query([user, user]));
      expect(await service.issueResetToken('u@x.test')).toBeNull();
      expect(model.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('у БД пише лише хеш токена зі строком 30 хвилин', async () => {
      model.find.mockReturnValue(query([user]));
      const issued = await service.issueResetToken('U@X.TEST');
      const [, changes] = model.findByIdAndUpdate.mock.calls[0];
      expect(issued!.token).toMatch(/^[0-9a-f]{64}$/);
      expect(changes.resetTokenHash).not.toBe(issued!.token);
      const ttl = changes.resetTokenExpires.getTime() - Date.now();
      expect(ttl).toBeGreaterThan(29 * 60_000);
      expect(ttl).toBeLessThanOrEqual(30 * 60_000);
    });

    it('щойно надісланий лист не дублюється', async () => {
      const resetTokenExpires = new Date(Date.now() + 30 * 60_000);
      model.find.mockReturnValue(query([{ ...user, resetTokenExpires }]));
      expect(await service.issueResetToken(user.email)).toBeNull();
    });

    it('чинний токен: новий пароль, токен гаситься', async () => {
      model.findOneAndUpdate.mockReturnValue(query({ username: 'u' }));
      await expect(
        service.resetPassword('ab'.repeat(32), 'new-password-456'),
      ).resolves.toEqual({ username: 'u' });
      const [filter, changes] = model.findOneAndUpdate.mock.calls[0];
      expect(filter.resetTokenExpires.$gt).toBeInstanceOf(Date);
      expect(changes.$unset).toHaveProperty('resetTokenHash');
    });

    it('чужий або прострочений токен — 400', async () => {
      model.findOneAndUpdate.mockReturnValue(query(null));
      await expect(
        service.resetPassword('cd'.repeat(32), 'new-password-456'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
