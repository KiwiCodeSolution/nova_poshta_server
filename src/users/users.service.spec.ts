import { ConflictException } from '@nestjs/common';
import { UsersService } from './users.service';

// Ланцюжок запиту mongoose: усі проміжні виклики повертають себе, exec дає значення
const query = (value: unknown) => {
  const q: any = {};
  for (const method of ['select', 'sort', 'limit', 'lean']) {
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
});
