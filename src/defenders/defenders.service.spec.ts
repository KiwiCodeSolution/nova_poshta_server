import { NotFoundException } from '@nestjs/common';
import { DefendersService } from './defenders.service';

const query = (value: unknown) => ({ exec: () => Promise.resolve(value) });

describe('DefendersService', () => {
  const model: any = {
    findById: jest.fn(),
    findByIdAndDelete: jest.fn(),
    findByIdAndUpdate: jest.fn(),
  };
  const service = new DefendersService(model);

  beforeEach(() => jest.resetAllMocks());

  it('захисника не знайдено — 404 (findOne, remove, setActive)', async () => {
    model.findById.mockReturnValue(query(null));
    model.findByIdAndDelete.mockReturnValue(query(null));
    model.findByIdAndUpdate.mockReturnValue(query(null));
    await expect(service.findOne('1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove('1')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.setActive('1', true)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('toggleActive міняє прапорець на протилежний і зберігає', async () => {
    const item = { is_active: true, save: jest.fn().mockResolvedValue('ok') };
    model.findById.mockReturnValue(query(item));
    await expect(service.toggleActive('1')).resolves.toBe('ok');
    expect(item.is_active).toBe(false);
  });

  it('update міняє лише передані поля', async () => {
    const doc: any = {
      name: 'old',
      role: 'keep',
      save: jest.fn().mockResolvedValue('saved'),
    };
    model.findById.mockResolvedValue(doc);
    await service.update('1', { name: 'new', role: undefined } as any);
    expect(doc.name).toBe('new');
    expect(doc.role).toBe('keep');
  });
});
