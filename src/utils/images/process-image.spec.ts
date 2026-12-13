import { BadRequestException } from '@nestjs/common';
import sharp = require('sharp');
import { processImage } from './process-image';

const solid = (width: number, height: number, format: 'jpeg' | 'png') =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 200, g: 30, b: 30 },
    },
  })
    [format]()
    .toBuffer();

describe('processImage', () => {
  it('велике фото зменшує до maxWidth і віддає WebP', async () => {
    const out = await processImage(await solid(3200, 2000, 'jpeg'), 1600);
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(1600);
    expect(out.height).toBe(1000);
  });

  it('мале зображення не збільшує', async () => {
    const out = await processImage(await solid(300, 200, 'png'));
    expect(out.width).toBe(300);
  });

  it('текст, що прикинувся картинкою, відхиляє', async () => {
    await expect(
      processImage(Buffer.from('<script>alert(1)</script>')),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('SVG відхиляє (лише jpeg/png/webp/gif)', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
    );
    await expect(processImage(svg)).rejects.toBeInstanceOf(BadRequestException);
  });
});
