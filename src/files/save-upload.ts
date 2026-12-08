import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { mkdir, rename, rm, writeFile } from 'fs/promises';
import { join } from 'path';

export const MAX_DOCUMENT_SIZE = 30 * 1024 * 1024;
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

// Тип визначаємо за вмістом: назві й mimetype від клієнта вірити не можна
const SIGNATURES = {
  pdf: (b: Buffer) => b.toString('latin1', 0, 5) === '%PDF-',
  jpg: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b: Buffer) => b.toString('latin1', 0, 8) === '\x89PNG\r\n\x1a\n',
  webp: (b: Buffer) =>
    b.toString('latin1', 0, 4) === 'RIFF' &&
    b.toString('latin1', 8, 12) === 'WEBP',
};

// Сайт посилається на документи за фіксованими іменами (statut.pdf тощо)
const DOCUMENT_NAME = /^[a-z0-9_-]{1,100}\.pdf$/;

// Запис через тимчасовий файл: наявний не лишиться напівзаписаним
async function write(dir: string, name: string, data: Buffer) {
  await mkdir(dir, { recursive: true });
  const temp = join(dir, `.${randomUUID()}.tmp`);
  try {
    await writeFile(temp, data);
    await rename(temp, join(dir, name));
  } finally {
    await rm(temp, { force: true });
  }
}

export async function saveDocument(
  file: Express.Multer.File | undefined,
  dir: string,
): Promise<string> {
  if (!file) throw new BadRequestException('Файл не передано');
  const name = file.originalname.replace(/\.pdf$/i, '.pdf');
  if (!DOCUMENT_NAME.test(name)) {
    throw new BadRequestException('Недопустиме ім’я файлу');
  }
  if (!SIGNATURES.pdf(file.buffer)) {
    throw new BadRequestException('Дозволені лише PDF-файли');
  }
  await write(dir, name, file.buffer);
  return name;
}

// Ім'я випадкове, розширення — за вмістом; file.filename читають сервіси
export async function saveImage(
  file: Express.Multer.File | undefined,
  dir: string,
): Promise<void> {
  if (!file) return;
  const ext = (['jpg', 'png', 'webp'] as const).find((type) =>
    SIGNATURES[type](file.buffer),
  );
  if (!ext) {
    throw new BadRequestException('Дозволені лише зображення JPEG, PNG, WebP');
  }
  file.filename = `${randomUUID()}.${ext}`;
  await write(dir, file.filename, file.buffer);
}
