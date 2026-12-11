import { NotFoundException } from '@nestjs/common';
import { ContactsService } from './contacts.service';

const query = (value: unknown) => {
  const q: any = {};
  q.sort = () => q;
  q.exec = () => Promise.resolve(value);
  return q;
};

describe('ContactsService', () => {
  const model: any = {
    findOneAndUpdate: jest.fn(),
    findById: jest.fn(),
  };
  const service = new ContactsService(model);

  beforeEach(() => jest.resetAllMocks());

  it('оновлює найстаріший запис і перевіряє поля', async () => {
    model.findOneAndUpdate.mockReturnValue(query({ _id: '1' }));
    await service.updateSingleContact({ phone: '1' } as any);
    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      {},
      { phone: '1' },
      { sort: { _id: 1 }, new: true, runValidators: true },
    );
  });

  it('немає запису контактів — 404', async () => {
    model.findOneAndUpdate.mockReturnValue(query(null));
    await expect(service.updateSingleContact({} as any)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('контакт за id не знайдено — 404', async () => {
    model.findById.mockReturnValue(query(null));
    await expect(service.getContactById('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
