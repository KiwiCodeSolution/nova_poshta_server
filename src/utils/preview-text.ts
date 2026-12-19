// Анонс картки: перші 100 символів тексту з абзаців. Абзаци, <br> і нерозривні
// пробіли стають звичайними пробілами, інакше слова на картці злипаються.
export function previewText(content: string): string {
  const paragraphs = Array.from(
    content.matchAll(/<p[^>]*>(.*?)<\/p>/g),
    (match) => match[1],
  );

  const text = paragraphs
    .join(' ')
    .replace(/<br\s*\/?>|&nbsp;/g, ' ')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/&[^;]+;/g, '')
    .replace(/[\u{1F600}-\u{1F6FF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

  return `${text.substring(0, 100)}...`;
}
