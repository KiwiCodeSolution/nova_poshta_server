import { ConflictException, NotFoundException } from '@nestjs/common';
import { GallereyService } from './gallerey.service';

const exec = (value: unknown) => ({ exec: () => Promise.resolve(value) });

describe('GallereyService', () => {
  const baseUrl = 'https://api.test';
  let model: any;
  const images = { prepareContent: jest.fn(), removeUnused: jest.fn() };
  const logger = { logDeletion: jest.fn() };
  let service: GallereyService;

  beforeEach(() => {
    jest.clearAllMocks();
    model = jest.fn(function (this: any, data: any) {
      Object.assign(this, data);
      this.save = () => Promise.resolve({ ...data, _id: 'id1' });
    });
    model.findOne = jest.fn().mockResolvedValue(null);
    model.findOneAndUpdate = jest.fn();
    model.findOneAndDelete = jest.fn();
    images.prepareContent.mockImplementation(async (content: string) => ({
      content,
      images: [],
    }));
    service = new GallereyService(
      model,
      logger as any,
      images as any,
      { baseUrl } as any,
    );
  });

  it('create: slug зайнятий — 409', async () => {
    model.findOne.mockResolvedValue({ _id: 'x' });
    await expect(
      service.create({ title: 'Звіт', content: '<p>x</p>' } as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('create: обкладинка — перше фото зі сховища фотозвітів', async () => {
    const saved = await service.create({
      title: 'Звіт',
      content: '<p>Текст</p><img src="/uploads_gallerey/a.webp">',
    } as any);
    expect(images.prepareContent).toHaveBeenCalledWith(
      '<p>Текст</p><img src="/uploads_gallerey/a.webp">',
      baseUrl,
    );
    expect(saved.previewImg).toBe('/uploads_gallerey/a.webp');
  });

  it('update: base64 стає файлом, анонс і обкладинка перераховуються', async () => {
    images.prepareContent.mockResolvedValue({
      content: '<p>Новий</p><img src="/uploads_gallerey/n.webp">',
      images: ['/uploads_gallerey/n.webp'],
    });
    model.findOneAndUpdate.mockReturnValue(exec({ slug: 's' }));
    await service.update('s', { content: 'x' } as any);
    expect(images.prepareContent).toHaveBeenCalledWith('x', baseUrl, {
      base64Only: true,
    });
    const changes = model.findOneAndUpdate.mock.calls[0][1];
    expect(changes.previewText).toBe('Новий...');
    expect(changes.previewImg).toBe('/uploads_gallerey/n.webp');
  });

  it('update: старі адреси (localhost) не стають обкладинкою', async () => {
    images.prepareContent.mockResolvedValue({
      content: '<img src="http://localhost:3000/uploads_gallerey/a.jpg">',
      images: [],
    });
    model.findOneAndUpdate.mockReturnValue(exec({ slug: 's' }));
    await service.update('s', { content: 'x' } as any);
    expect(model.findOneAndUpdate.mock.calls[0][1]).not.toHaveProperty(
      'previewImg',
    );
  });

  it('update: звіту немає — 404', async () => {
    model.findOneAndUpdate.mockReturnValue(exec(null));
    await expect(
      service.update('s', { title: 'x' } as any),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('delete: логує й прибирає файли; звіту немає — 404', async () => {
    const report = {
      title: 'T',
      content: '<img src="/uploads_gallerey/a.webp">',
    };
    model.findOneAndDelete.mockReturnValueOnce(exec(report));
    await service.delete('s', 'user1');
    expect(logger.logDeletion).toHaveBeenCalledWith('T', 'user1');
    expect(images.removeUnused).toHaveBeenCalledWith(
      baseUrl,
      report,
      expect.any(Function),
    );

    model.findOneAndDelete.mockReturnValueOnce(exec(null));
    await expect(service.delete('s', 'u')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('create і update: шкідлива розмітка не доходить до збереження', async () => {
    const dirty = '<p>a</p><script>alert(1)</script>';
    await service.create({ title: 'Нова', content: dirty } as any);
    model.findOneAndUpdate.mockReturnValue({ exec: () => Promise.resolve({}) });
    await service.update('s', { content: dirty } as any);
    expect(model.mock.calls[0][0].content).toBe('<p>a</p>');
    expect(model.findOneAndUpdate.mock.calls[0][1].content).toBe('<p>a</p>');
  });
});
