import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { processImage } from './process-image';
import { downloadRemoteImage } from './safe-download';

// Максимум для зображення, що прийшло base64 у тексті (старий шлях)
const MAX_BASE64_BYTES = 10 * 1024 * 1024;

// Скільки зображень, вставлених у текст base64 чи чужою адресою, обробляємо за один запис
const MAX_INLINE_IMAGES = 20;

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

  // Готує текст до запису: адреси наших картинок робить відносними, а вставлені в текст
  // base64 (і, якщо дозволено, чужі адреси) зберігає як файли й підміняє в тексті.
  // Картинки, завантажені з редактора окремо, вже наші й лишаються як є.
  async prepareContent(
    content: string,
    baseUrl: string,
    { base64Only = false }: { base64Only?: boolean } = {},
  ): Promise<{ content: string; images: string[] }> {
    let result = content
      .split(`${baseUrl}${this.urlPrefix}/`)
      .join(`${this.urlPrefix}/`);

    const sources = new Set<string>();
    for (const match of result.matchAll(/<img\s[^>]*?src="([^"]+)"/gi)) {
      const src = match[1];
      if (src.startsWith(`${this.urlPrefix}/`)) continue;
      // у старих текстах бувають адреси на кшталт localhost: під час редагування їх не чіпаємо
      if (base64Only && !src.startsWith('data:image/')) continue;
      sources.add(src);
      if (sources.size > MAX_INLINE_IMAGES) {
        throw new BadRequestException(
          `Забагато зображень у тексті (понад ${MAX_INLINE_IMAGES}): додавайте їх через редактор`,
        );
      }
    }

    // по черзі: кожне зображення — це буфер і sharp-конвеєр, паралельно 20 штук роздули б памʼять
    const saved: Array<{ src: string; image: SavedImage }> = [];
    try {
      for (const src of sources) {
        const image = src.startsWith('data:image/')
          ? await this.saveBase64Image(src)
          : // у HTML-атрибуті `&` записаний як `&amp;`
            await this.downloadImage(src.replace(/&amp;/g, '&'));
        saved.push({ src, image });
      }
    } catch (error) {
      // запис не відбудеться — не лишаємо вже збережені файли без посилань
      await this.remove(saved.map(({ image }) => image.filename));
      throw error;
    }
    // split/join, а не RegExp: адреса може бути багатомегабайтним base64
    for (const { src, image } of saved) {
      result = result.split(src).join(image.url);
    }
    return {
      content: result,
      images: saved.map(({ image }) => image.url),
    };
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
