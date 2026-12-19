import { ConflictException, NotFoundException } from '@nestjs/common';
import { NewsService } from './news.service';

const exec = (value: unknown) => ({ exec: () => Promise.resolve(value) });
const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('NewsService', () => {
  const baseUrl = 'https://api.test';
  let model: any;
  const subscriptions = {
    find: jest.fn(() => ({
      select: () => ({ lean: () => ({ exec: async () => [] }) }),
    })),
  };
  const images = { prepareContent: jest.fn(), removeUnused: jest.fn() };
  const logger = { logDeletion: jest.fn() };
  let service: NewsService;

  beforeEach(() => {
    jest.clearAllMocks();
    // модель mongoose: конструктор із save() і статичні методи
    model = jest.fn(function (this: any, data: any) {
      Object.assign(this, data);
      this.save = () => Promise.resolve({ ...data, _id: 'id1' });
    });
    model.findOne = jest.fn().mockResolvedValue(null);
    model.findOneAndUpdate = jest.fn();
    model.findOneAndDelete = jest.fn();
    model.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
    model.exists = jest.fn();
    images.prepareContent.mockImplementation(async (content: string) => ({
      content,
      images: [],
    }));
    service = new NewsService(
      model,
      {} as any,
      {} as any,
      subscriptions as any,
      { sendMail: jest.fn() } as any,
      logger as any,
      images as any,
      { baseUrl } as any,
      {} as any,
    );
  });

  describe('create', () => {
    const dto = (over = {}): any => ({
      title: 'Тестова новина',
      content: '<p>Привіт</p><img src="/uploads/a.webp">',
      status: 'created',
      ...over,
    });

    it('slug уже зайнятий — 409', async () => {
      model.findOne.mockResolvedValue({ _id: 'x' });
      await expect(service.create(dto())).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('текст проходить prepareContent, обкладинка — перша наша картинка', async () => {
      const saved = await service.create(dto());
      expect(images.prepareContent).toHaveBeenCalledWith(
        '<p>Привіт</p><img src="/uploads/a.webp">',
        baseUrl,
      );
      expect(saved.previewImg).toBe('/uploads/a.webp');
      expect(saved.previewText).toBe('Привіт...');
    });

    it('чернетка не запускає розсилку', async () => {
      await service.create(dto({ status: 'created' }));
      await flush();
      expect(model.updateOne).not.toHaveBeenCalled();
      expect(subscriptions.find).not.toHaveBeenCalled();
    });

    it('опублікована новина ставить позначку розсилки один раз', async () => {
      await service.create(dto({ status: 'published' }));
      await flush();
      expect(model.updateOne).toHaveBeenCalledTimes(1);
      expect(model.updateOne.mock.calls[0][0]).toMatchObject({
        newsletterSentAt: { $type: 'null' },
      });
    });
  });

  describe('update', () => {
    it('base64 з редактора обробляється тільки в режимі base64Only', async () => {
      images.prepareContent.mockResolvedValue({
        content: '<p>Новий</p><img src="/uploads/n.webp">',
        images: ['/uploads/n.webp'],
      });
      model.findOneAndUpdate.mockReturnValue(
        exec({ status: 'created', slug: 's' }),
      );
      await service.update('s', {
        content: '<img src="data:image/png;base64,AA">',
      } as any);
      expect(images.prepareContent).toHaveBeenCalledWith(
        '<img src="data:image/png;base64,AA">',
        baseUrl,
        { base64Only: true },
      );
      const changes = model.findOneAndUpdate.mock.calls[0][1];
      expect(changes.content).toBe('<p>Новий</p><img src="/uploads/n.webp">');
      expect(changes.previewText).toBe('Новий...');
      expect(changes.previewImg).toBe('/uploads/n.webp');
    });

    it('перша картинка не наша — обкладинку не чіпає', async () => {
      images.prepareContent.mockResolvedValue({
        content: '<p>x</p><img src="http://localhost:3000/uploads/a.jpg">',
        images: [],
      });
      model.findOneAndUpdate.mockReturnValue(exec({ status: 'created' }));
      await service.update('s', { content: 'будь-що' } as any);
      expect(model.findOneAndUpdate.mock.calls[0][1]).not.toHaveProperty(
        'previewImg',
      );
    });

    it('без content не викликає обробку картинок', async () => {
      model.findOneAndUpdate.mockReturnValue(exec({ status: 'created' }));
      await service.update('s', { title: 'Нова назва' } as any);
      expect(images.prepareContent).not.toHaveBeenCalled();
      expect(model.findOneAndUpdate.mock.calls[0][1]).toEqual({
        title: 'Нова назва',
      });
    });

    it('новини немає — 404', async () => {
      model.findOneAndUpdate.mockReturnValue(exec(null));
      await expect(
        service.update('s', { title: 'x' } as any),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('delete', () => {
    it('логує видалення й прибирає файли, на які більше ніхто не посилається', async () => {
      const news = { title: 'T', content: '<img src="/uploads/a.webp">' };
      model.findOneAndDelete.mockReturnValue(exec(news));
      await service.delete('s', 'user1');
      expect(logger.logDeletion).toHaveBeenCalledWith('T', 'user1');
      expect(images.removeUnused).toHaveBeenCalledWith(
        baseUrl,
        news,
        expect.any(Function),
      );
    });

    it('новини немає — 404 і файли не чіпає', async () => {
      model.findOneAndDelete.mockReturnValue(exec(null));
      await expect(service.delete('s', 'u')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(images.removeUnused).not.toHaveBeenCalled();
    });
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
