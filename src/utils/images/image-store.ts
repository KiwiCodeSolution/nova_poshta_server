import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { processImage } from './process-image';
import { downloadRemoteImage } from './safe-download';

// Максимум для зображення, що прийшло base64 у тексті (старий шлях)
const MAX_BASE64_BYTES = 10 * 1024 * 1024;

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export type SavedImage = { originalUrl: string; filename: string; url: string };

// Збереження зображень новин/фотозвітів у теку на диску.
// Усе проходить через sharp → WebP; імена — випадкові (без колізій).
export class ImageStore {
  private readonly dir: string;

  constructor(
    dirName: string, // 'uploads' або 'uploads_gallerey' у корені проєкту
    private readonly urlPrefix: string, // '/uploads' або '/uploads_gallerey'
  ) {
    this.dir = path.join(__dirname, '..', '..', '..', dirName);
    fs.mkdirSync(this.dir, { recursive: true });
  }

  // Зображення з форми (multipart): буфер уже обмежений multer
  async saveUpload(buffer: Buffer, maxWidth = 1600): Promise<SavedImage> {
    const { data } = await processImage(buffer, maxWidth);
    return this.write(data, '');
  }

  async saveBase64Image(base64String: string): Promise<SavedImage> {
    return this.write(
      (await processImage(this.decodeBase64(base64String))).data,
      base64String,
    );
  }

  async savePreviewImage(base64String: string): Promise<SavedImage> {
    return this.write(
      (await processImage(this.decodeBase64(base64String), 1200)).data,
      base64String,
    );
  }

  async downloadImage(imageUrl: string): Promise<SavedImage> {
    const buffer = await downloadRemoteImage(imageUrl);
    return this.write((await processImage(buffer)).data, imageUrl);
  }

  // Імена файлів цього сховища, на які посилаються тексти (<img src>, превʼю, список images).
  // Беремо лише власні адреси: відносні (/uploads/.., ../../../uploads/..) або з адресою сайту —
  // чужий сайт з таким самим шляхом не збігається.
  ownFilenames(
    baseUrl: string,
    ...sources: Array<string | string[] | undefined | null>
  ): string[] {
    const re = new RegExp(
      `(?:^|["'(\\s]|\\.\\.|${escapeRegExp(baseUrl)})${escapeRegExp(this.urlPrefix)}/([^"'\\s)?#<>]+)`,
      'g',
    );
    const names = new Set<string>();
    for (const source of sources.flat()) {
      if (typeof source !== 'string') continue;
      for (const match of source.matchAll(re)) {
        let name: string;
        try {
          name = decodeURIComponent(match[1]);
        } catch {
          continue;
        }
        // лише імʼя файлу, без підтек і `..`
        if (name && name === path.basename(name) && name !== '..') {
          names.add(name);
        }
      }
    }
    return [...names];
  }

  // Після видалення запису прибирає його файли, крім тих, на які ще посилається інший запис
  // (isUsed отримує шаблон імені файлу). Збій прибирання не має ламати видалення запису.
  async removeUnused(
    baseUrl: string,
    doc: { content?: string; previewImg?: string; images?: string[] },
    isUsed: (pattern: RegExp) => Promise<boolean>,
  ): Promise<number> {
    try {
      const unused: string[] = [];
      for (const name of this.ownFilenames(
        baseUrl,
        doc.content,
        doc.previewImg,
        doc.images,
      )) {
        if (!(await isUsed(new RegExp(escapeRegExp(name))))) unused.push(name);
      }
      return await this.remove(unused);
    } catch (error) {
      console.error('Не вдалося прибрати файли видаленого запису', error);
      return 0;
    }
  }

  // Видаляє файли зі сховища; відсутній файл — не помилка. Повертає, скільки видалено.
  async remove(filenames: string[]): Promise<number> {
    let removed = 0;
    for (const name of filenames) {
      if (name !== path.basename(name)) continue;
      try {
        await fs.promises.unlink(path.join(this.dir, name));
        removed++;
      } catch {
        // файлу вже немає або він зайнятий — запис видаляти це не заважає
      }
    }
    return removed;
  }

  private decodeBase64(base64String: string): Buffer {
    const payload = base64String.replace(/^data:image\/[\w.+-]+;base64,/, '');
    // розмір після декодування ≈ 3/4 довжини рядка — перевіряємо до виділення пам'яті
    if (Math.floor((payload.length * 3) / 4) > MAX_BASE64_BYTES) {
      throw new BadRequestException('Зображення завелике (понад 10 МБ)');
    }
    return Buffer.from(payload, 'base64');
  }

  private async write(data: Buffer, originalUrl: string): Promise<SavedImage> {
    const filename = `${randomUUID()}.webp`;
    await fs.promises.writeFile(path.join(this.dir, filename), data);
    return { originalUrl, filename, url: `${this.urlPrefix}/${filename}` };
  }
}
