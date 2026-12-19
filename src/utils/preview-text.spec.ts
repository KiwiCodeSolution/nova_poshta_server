import { previewText } from './preview-text';

describe('previewText', () => {
  it.each([
    ['<p>новина</p>\n<p>чорнетка</p><p>тест</p>', 'новина чорнетка тест...'],
    ['<p>перший&nbsp;другий<br />третій</p>', 'перший другий третій...'],
    ['<p>пер<strong>ший</strong> рядок</p><p>&nbsp;</p>', 'перший рядок...'],
    ['<p>a\u00a0b</p><p><img src="/uploads/x.webp"></p><p>c</p>', 'a b c...'],
    ['<div>без абзаців</div>', '...'],
  ])('%s -> %s', (content, expected) => {
    expect(previewText(content)).toBe(expected);
  });

  it('обрізає до 100 символів', () => {
    expect(previewText(`<p>${'а'.repeat(150)}</p>`)).toBe(
      `${'а'.repeat(100)}...`,
    );
  });
});
