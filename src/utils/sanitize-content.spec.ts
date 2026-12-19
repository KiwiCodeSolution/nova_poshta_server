import { sanitizeContent } from './sanitize-content';

describe('sanitizeContent', () => {
  it.each([
    ['<p>a</p><script>alert(1)</script>', '<p>a</p>'],
    [
      '<img src="/uploads/a.webp" onerror="alert(1)">',
      '<img src="/uploads/a.webp">',
    ],
    ['<a href="javascript:alert(1)">x</a>', '<a>x</a>'],
    ['<iframe src="file:///etc/passwd"></iframe><p>b</p>', '<p>b</p>'],
    ['<img src="file:///etc/passwd">', '<img>'],
    ['<p>a</p><iframe src="https://evil.example/login"></iframe>', '<p>a</p>'],
    ['<iframe src="https://youtube.com.evil.example/embed/x"></iframe>', ''],
  ])('removes dangerous markup from %s', (dirty, clean) => {
    expect(sanitizeContent(dirty)).toBe(clean);
  });

  it.each([
    '<p style="text-align: center;"><strong>Текст</strong> &amp; ще</p>',
    '<p><iframe src="https://www.youtube.com/embed/abc" width="560" height="314" allowfullscreen="allowfullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe></p>',
    '<p><time datetime="2026-01-02T10:00">02.01.2026</time></p>',
    '<p><img src="../../../uploads/a.jpg" alt="" width="300" height="200"></p>',
    '<p><img src="data:image/png;base64,iVBORw0KGgo="></p>',
    '<table style="width: 100%;" border="1"><tbody><tr><td colspan="2">1</td></tr></tbody></table>',
  ])('keeps editor markup %s', (html) => {
    expect(sanitizeContent(html)).toBe(html);
  });

  it('keeps links that open in a new tab and protects the opener', () => {
    expect(
      sanitizeContent('<a href="https://example.com" target="_blank">x</a>'),
    ).toBe(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">x</a>',
    );
  });

  it('keeps a video that is the first thing in the text', () => {
    const html =
      '<iframe src="https://www.youtube-nocookie.com/embed/abc"></iframe>';
    expect(sanitizeContent(html)).toBe(html);
  });
});
