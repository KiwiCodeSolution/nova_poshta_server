import { BadRequestException } from '@nestjs/common';
import { assertSafeUrl, safeLookup } from './safe-download';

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
    // URL нормалізує ці записи до шістнадцяткового виду
    'http://[::ffff:127.0.0.1]/a.png',
    'http://[::ffff:169.254.169.254]/a.png',
    'http://[64:ff9b::7f00:1]/a.png',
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

describe('safeLookup (перевірка адреси в момент з’єднання)', () => {
  const lookupOf = (host: string) =>
    new Promise<{ error: Error | null }>((resolve) =>
      safeLookup(host, {}, (error: Error | null) => resolve({ error })),
    );

  it('не дає з’єднатися з loopback', async () => {
    expect((await lookupOf('localhost')).error?.message).toBe(
      'Адреса зображення недоступна',
    );
    expect((await lookupOf('127.0.0.1')).error).not.toBeNull();
  });

  it('пропускає публічну адресу', async () => {
    expect((await lookupOf('8.8.8.8')).error).toBeNull();
  });
});
