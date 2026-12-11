import { BadRequestException } from '@nestjs/common';
import sharp = require('sharp');

const ALLOWED_FORMATS = ['jpeg', 'png', 'webp', 'gif'];
// Захист від «бомб»: файл невеликий, а розпаковується у гігабайти
const MAX_PIXELS = 100_000_000;

export type ProcessedImage = { data: Buffer; width: number; height: number };

// Перевіряє, що це справді зображення (за вмістом, а не за розширенням),
// повертає WebP: з виправленою орієнтацією, без метаданих (GPS тощо),
// не ширший за maxWidth; малі зображення не збільшуються.
export async function processImage(
  input: Buffer,
  maxWidth = 1600,
): Promise<ProcessedImage> {
  try {
    const image = sharp(input, {
      limitInputPixels: MAX_PIXELS,
      animated: true,
    });
    const meta = await image.metadata();
    if (!meta.format || !ALLOWED_FORMATS.includes(meta.format)) {
      throw new Error('format');
    }

    const { data, info } = await image
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      // скріншоти й графіка з прозорістю без розмиття; фото — якість 82
      .webp(
        meta.format === 'png'
          ? { nearLossless: true, quality: 90 }
          : { quality: 82 },
      )
      .toBuffer({ resolveWithObject: true });

    return { data, width: info.width, height: info.height };
  } catch {
    throw new BadRequestException(
      'Файл не є підтримуваним зображенням (jpeg, png, webp, gif) або завеликий за розмірами',
    );
  }
}
