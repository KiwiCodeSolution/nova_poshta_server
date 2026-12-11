import { BadRequestException } from '@nestjs/common';
import { assertSafeUrl } from './safe-download';

describe('assertSafeUrl', () => {
  it.each([
    'file:///etc/passwd',
    'ftp://example.com/a.png',
    'gopher://example.com',
    'javascript:alert(1)',
    'не url',
    'http://127.0.0.1/a.png',
    'http://localhost:5000/uploads/a.png',
    'http://169.254.169.254/latest/meta-data/',
    'http://[::1]/a.png',
    'http://10.1.2.3/a.png',
  ])('відхиляє %s', async (url) => {
    await expect(assertSafeUrl(url)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('пропускає публічну адресу за IP', async () => {
    await expect(
      assertSafeUrl('https://8.8.8.8/a.png'),
    ).resolves.toBeInstanceOf(URL);
  });
});
