import { BadRequestException } from '@nestjs/common';
import { mkdtemp, readdir, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { saveDocument, saveImage } from './save-upload';

const upload = (originalname: string, content: string) =>
  ({
    originalname,
    buffer: Buffer.from(content, 'latin1'),
  }) as Express.Multer.File;

const PDF = '%PDF-1.7 test';
const PNG = '\x89PNG\r\n\x1a\n test';
const JPG = '\xff\xd8\xff\xe0 test';
const WEBP = 'RIFF0000WEBP test';

describe('save-upload', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'upload-'));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it.each(['statut.pdf', 'zajava_na_vstup_np-didzhital.pdf'])(
    'зберігає документ %s під тим самим іменем і замінює наявний',
    async (name) => {
      await saveDocument(upload(name, PDF), dir);
      await saveDocument(upload(name, PDF), dir);
      expect(await readdir(dir)).toEqual([name]);
    },
  );

  it('нормалізує розширення .PDF', async () => {
    expect(await saveDocument(upload('statut.PDF', PDF), dir)).toBe(
      'statut.pdf',
    );
  });

  it.each([
    ['../statut.pdf', PDF],
    ['.env', PDF],
    ['Statut.pdf', PDF],
    ['statut.png', PNG],
    ['statut.pdf', '<html></html>'],
  ])('відхиляє документ %j', async (name, content) => {
    await expect(saveDocument(upload(name, content), dir)).rejects.toThrow(
      BadRequestException,
    );
    expect(await readdir(dir)).toEqual([]);
  });

  it.each([
    ['jpg', JPG],
    ['png', PNG],
    ['webp', WEBP],
  ])('дає %s випадкове ім’я за вмістом', async (ext, content) => {
    const file = upload('photo.html', content);
    await saveImage(file, dir);
    expect(file.filename).toMatch(new RegExp(`^[0-9a-f-]{36}\\.${ext}$`));
    expect(await readdir(dir)).toEqual([file.filename]);
  });

  it.each(['<script></script>', '<svg></svg>', PDF])(
    'відхиляє не-зображення %j',
    async (content) => {
      await expect(saveImage(upload('a.jpg', content), dir)).rejects.toThrow(
        BadRequestException,
      );
      expect(await readdir(dir)).toEqual([]);
    },
  );
});
