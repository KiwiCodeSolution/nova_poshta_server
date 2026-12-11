import { escapeHtml } from './escape-html';

describe('escapeHtml', () => {
  it('екранує символи, що ламають HTML і атрибути', () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;',
    );
  });

  it('null і undefined дають порожній рядок, числа — рядок', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
    expect(escapeHtml(42)).toBe('42');
  });

  it('звичайний текст не змінює', () => {
    expect(escapeHtml('Привіт, світе')).toBe('Привіт, світе');
  });
});
