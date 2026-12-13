import { NotFoundException } from '@nestjs/common';
import { PpoService } from './ppo.service';

const query = (value: unknown) => ({ exec: () => Promise.resolve(value) });

describe('PpoService', () => {
  const model: any = {
    findById: jest.fn(),
    findOne: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
  };
  const service = new PpoService(model);

  beforeEach(() => jest.resetAllMocks());

  it('ППО не знайдено — 404 (findOne, findOneByLink, update, remove)', async () => {
    model.findById.mockReturnValue(query(null));
    model.findOne.mockReturnValue(query(null));
    model.findByIdAndUpdate.mockReturnValue(query(null));
    model.findByIdAndDelete.mockReturnValue(query(null));
    await expect(service.findOne('1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.findOneByLink('l')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.update('1', {} as any)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove('1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('update перевіряє поля за схемою (runValidators)', async () => {
    model.findByIdAndUpdate.mockReturnValue(query({ _id: '1' }));
    await service.update('1', { name: 'x' } as any);
    expect(model.findByIdAndUpdate).toHaveBeenCalledWith(
      '1',
      { name: 'x' },
      { new: true, runValidators: true },
    );
  });
});
