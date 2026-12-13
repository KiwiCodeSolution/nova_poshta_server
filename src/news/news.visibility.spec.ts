import { NotFoundException } from '@nestjs/common';
import { AuthGuard } from 'src/auth/auth.guard';
import { NewsController } from './news.controller';
import { NewsService } from './news.service';
import { GallereyController } from '../gallerey/gallerey.controller';
import { GallereyService } from '../gallerey/gallerey.service';

const exec = (value: unknown) => ({ exec: () => Promise.resolve(value) });
const guardsOf = (target: object, method: string): unknown[] =>
  Reflect.getMetadata('__guards__', (target as any)[method]) ?? [];

describe.each([
  ['NewsController', NewsController],
  ['GallereyController', GallereyController],
])('%s: що закрито AuthGuard', (_name, Controller) => {
  const proto = Controller.prototype;

  it.each(['findById', 'findAllForAdmin', 'findPreview'])(
    '%s потребує токен',
    (method) => {
      expect(guardsOf(proto, method)).toContain(AuthGuard);
    },
  );

  it.each(['findAll', 'findBySlug'])('%s публічний', (method) => {
    expect(guardsOf(proto, method)).not.toContain(AuthGuard);
  });
});

describe('NewsService: видимість і пошук', () => {
  let news: any;
  let ppo: any;
  let gallery: any;
  let service: NewsService;
  const find = (rows: unknown[] = []) => {
    const q: any = { limit: jest.fn(() => q), exec: async () => rows };
    return jest.fn(() => q);
  };

  beforeEach(() => {
    news = { findOne: jest.fn(), findOneAndUpdate: jest.fn(), find: find() };
    ppo = { find: find() };
    gallery = { find: find() };
    service = new NewsService(
      news,
      ppo,
      gallery,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      { baseUrl: 'https://api.test' } as any,
      {} as any,
    );
  });

  it('findBySlug шукає лише опубліковане', async () => {
    news.findOne.mockReturnValue(exec(null));
    await expect(service.findBySlug('s')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(news.findOne).toHaveBeenCalledWith({
      slug: 's',
      status: 'published',
    });
  });

  it('findPreview шукає за slug без статусу', async () => {
    news.findOne.mockReturnValue(exec(null));
    await expect(service.findPreview('s')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(news.findOne).toHaveBeenCalledWith({ slug: 's' });
  });

  it('лічильник переглядів не росте для чернетки', async () => {
    news.findOneAndUpdate.mockReturnValue(exec(null));
    await expect(service.incrementViews('s')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(news.findOneAndUpdate.mock.calls[0][0]).toEqual({
      slug: 's',
      status: 'published',
    });
  });

  it('пошук бере лише опубліковані новини й фотозвіти та активні ППО', async () => {
    await service.searchNews({ query: 'a' });
    expect(news.find.mock.calls[0][0]).toMatchObject({ status: 'published' });
    expect(gallery.find.mock.calls[0][0]).toMatchObject({
      status: 'published',
    });
    expect(ppo.find.mock.calls[0][0]).toMatchObject({
      is_active: { $ne: false },
    });
  });

  it('regex екранується, а об’єкт замість рядка не потрапляє у фільтр', async () => {
    await service.searchNews({ query: 'a.*(b' });
    expect(news.find.mock.calls[0][0].$or[0].title.$regex).toBe('a\\.\\*\\(b');

    news.find = find();
    await service.searchNews({ query: { $ne: '' }, topic: { $ne: 'x' } });
    const filter = news.find.mock.calls[0][0];
    expect(filter).toEqual({ status: 'published' });
  });
});

describe('GallereyService: видимість', () => {
  it('findBySlug лише опубліковане, findPreview — будь-який статус', async () => {
    const model: any = { findOne: jest.fn().mockReturnValue(exec(null)) };
    const service = new GallereyService(
      model,
      {} as any,
      {} as any,
      { baseUrl: 'https://api.test' } as any,
    );
    await expect(service.findBySlug('s')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(model.findOne).toHaveBeenLastCalledWith({
      slug: 's',
      status: 'published',
    });
    await expect(service.findPreview('s')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(model.findOne).toHaveBeenLastCalledWith({ slug: 's' });
  });
});

describe('findById для редактора', () => {
  it('новина: відносні адреси картинок стають абсолютними', async () => {
    const doc = { content: '<img src="/uploads/a.webp">', images: [] };
    const model: any = { findById: jest.fn(() => exec(doc)) };
    const service = new NewsService(
      model,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      { baseUrl: 'https://api.test' } as any,
      {} as any,
    );
    const res = await service.findById('id1');
    expect(res.content).toBe('<img src="https://api.test/uploads/a.webp">');
  });

  it('фотозвіт: так само', async () => {
    const doc = { content: '<img src="/uploads_gallerey/a.webp">', images: [] };
    const model: any = { findById: jest.fn(() => exec(doc)) };
    const service = new GallereyService(
      model,
      {} as any,
      {} as any,
      { baseUrl: 'https://api.test' } as any,
    );
    const res = await service.findById('id1');
    expect(res.content).toBe(
      '<img src="https://api.test/uploads_gallerey/a.webp">',
    );
  });
});
