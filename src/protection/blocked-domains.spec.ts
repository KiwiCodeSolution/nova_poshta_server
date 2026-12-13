import { hasBlockedDomain } from './blocked-domains';

describe('hasBlockedDomain', () => {
  it.each([
    'zujj76yh2@bk.ru',
    'borodinqa3bq@mail.ru',
    'Пишіть на site.RU будь ласка',
    'https://example.by/page',
    'a@sub.domain.by',
    'abc.ru.',
  ])('%s — блокується', (text) => expect(hasBlockedDomain(text)).toBe(true));

  it.each([
    'user@gmail.com',
    'example.rus',
    'site.bye',
    'Ми працюємо by default',
    'вересень.ру',
    'Привіт. Ru',
    '',
  ])('%s — проходить', (text) => expect(hasBlockedDomain(text)).toBe(false));

  it('перевіряє кілька полів і ігнорує не-рядки', () => {
    expect(hasBlockedDomain('ok', undefined, 'x@mail.ru')).toBe(true);
    expect(hasBlockedDomain('ok', undefined, 'x@ukr.net')).toBe(false);
    expect(hasBlockedDomain({ $ne: 1 } as any)).toBe(false);
  });
});
