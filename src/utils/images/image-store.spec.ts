import { BadRequestException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import sharp = require('sharp');
import { ImageStore } from './image-store';

describe('ImageStore', () => {
  const dirName = `uploads_test_${process.pid}`;
  const dir = path.join(__dirname, '..', '..', '..', dirName);
  const store = new ImageStore(dirName, '/uploads_test');

  beforeAll(() => {
    sharp.cache(false); // Windows: інакше sharp тримає файл відкритим і теку не видалити
  });

  afterAll(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('зберігає WebP з випадковою назвою і повертає адресу', async () => {
    const png = await sharp({
      create: { width: 40, height: 40, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer();
    const saved = await store.saveUpload(png);

    expect(saved.url).toMatch(/^\/uploads_test\/[0-9a-f-]{36}\.webp$/);
    expect(fs.existsSync(path.join(dir, saved.filename))).toBe(true);
    expect(
      (await sharp(path.join(dir, saved.filename)).metadata()).format,
    ).toBe('webp');
  });

  it('base64 понад 10 МБ відхиляє до декодування', async () => {
    const huge = 'data:image/png;base64,' + 'A'.repeat(14 * 1024 * 1024);
    await expect(store.saveBase64Image(huge)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('не зображення в base64 відхиляє', async () => {
    const fake =
      'data:image/png;base64,' + Buffer.from('hello').toString('base64');
    await expect(store.saveBase64Image(fake)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  describe('прибирання файлів видаленого запису', () => {
    const base = 'https://site.test';

    it('знаходить власні адреси: відносні, ../../../, з адресою сайту, превʼю й images', () => {
      const html =
        '<img src="/uploads_test/a.webp"><img src="../../../uploads_test/b%20c.jpg">' +
        `<img src='${base}/uploads_test/d.webp' alt="">`;
      expect(
        store
          .ownFilenames(base, html, '/uploads_test/p.webp', [
            `${base}/uploads_test/e.webp`,
          ])
          .sort(),
      ).toEqual(['a.webp', 'b c.jpg', 'd.webp', 'e.webp', 'p.webp']);
    });

    it('ігнорує чужі сайти, інші теки, підтеки й вихід за теку', () => {
      const html =
        '<img src="https://other.test/uploads_test/x.webp">' +
        '<img src="/uploads/y.webp"><img src="/uploads_test/sub/z.webp">' +
        '<img src="/uploads_test/..%2F..%2Fsecret.txt">';
      expect(store.ownFilenames(base, html)).toEqual([]);
    });

    it('видаляє лише файли без інших посилань; відсутній файл не помилка', async () => {
      fs.writeFileSync(path.join(dir, 'free.webp'), 'x');
      fs.writeFileSync(path.join(dir, 'shared.webp'), 'x');
      const removed = await store.removeUnused(
        base,
        {
          content:
            '<img src="/uploads_test/free.webp"><img src="/uploads_test/shared.webp"><img src="/uploads_test/gone.webp">',
        },
        async (pattern) => pattern.test('shared.webp'),
      );
      expect(removed).toBe(1);
      expect(fs.existsSync(path.join(dir, 'free.webp'))).toBe(false);
      expect(fs.existsSync(path.join(dir, 'shared.webp'))).toBe(true);
    });

    it('збій перевірки посилань не кидає помилку і нічого не видаляє', async () => {
      fs.writeFileSync(path.join(dir, 'keep.webp'), 'x');
      const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const removed = await store.removeUnused(
        base,
        { previewImg: '/uploads_test/keep.webp' },
        async () => {
          throw new Error('db down');
        },
      );
      spy.mockRestore();
      expect(removed).toBe(0);
      expect(fs.existsSync(path.join(dir, 'keep.webp'))).toBe(true);
    });
  });
});
