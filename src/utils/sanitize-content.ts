import createDOMPurify = require('dompurify');
import { JSDOM } from 'jsdom';

// Очищення HTML з редактора перед записом у базу. Правила — ті самі, що й на фронті
// (sanitizeNewsHtml.ts): iframe лише з YouTube, інакше чужа сторінка в новині = фішинг.
const TRUSTED_VIDEO_SRC =
  /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\//i;

const DOMPurify = createDOMPurify(new JSDOM('').window);

DOMPurify.addHook('uponSanitizeElement', (node, data) => {
  if (data.tagName !== 'iframe') return;
  const element = node as Element;
  if (!TRUSTED_VIDEO_SRC.test(element.getAttribute('src') || '')) {
    element.parentNode?.removeChild(element);
  }
});

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.getAttribute('target') === '_blank') {
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

export const sanitizeContent = (html: string): string =>
  DOMPurify.sanitize(html, {
    ADD_TAGS: ['iframe'],
    ADD_ATTR: [
      'allow',
      'allowfullscreen',
      'frameborder',
      'referrerpolicy',
      'target',
    ],
  });
