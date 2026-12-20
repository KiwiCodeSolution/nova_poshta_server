export interface Violation {
  directive: string;
  blocked: string;
  page: string;
}

// Приймаємо звіти лише зі сторінок сайту (і локальної розробки)
const PAGE_ORIGINS = ['https://profspilka.org', 'http://localhost:3000'];

const DIRECTIVES = new Set([
  'default-src',
  'script-src',
  'script-src-elem',
  'script-src-attr',
  'style-src',
  'style-src-elem',
  'style-src-attr',
  'img-src',
  'font-src',
  'connect-src',
  'frame-src',
  'child-src',
  'media-src',
  'worker-src',
  'manifest-src',
  'object-src',
  'base-uri',
  'form-action',
  'frame-ancestors',
]);

const KEYWORDS = new Set([
  'inline',
  'eval',
  'wasm-eval',
  'data',
  'blob',
  'trusted-types-policy',
  'trusted-types-sink',
]);

// звітів в одному пакеті Reporting API
const MAX_BATCH = 20;
const MAX_LENGTH = 200;

const asUrl = (value: unknown): URL | null => {
  try {
    return new URL(String(value));
  } catch {
    return null;
  }
};

// Від заблокованого джерела лишаємо тільки схему й домен: у шляху й параметрах
// бувають email і токени
function originOf(value: unknown): string {
  const text = typeof value === 'string' ? value : '';
  if (KEYWORDS.has(text)) return text;
  const url = asUrl(text);
  if (!url) return 'other';
  const origin = url.host ? `${url.protocol}//${url.host}` : url.protocol;
  return origin.slice(0, MAX_LENGTH);
}

function toViolation(
  directive: unknown,
  blocked: unknown,
  documentUrl: unknown,
): Violation | null {
  // старі браузери пишуть "script-src https://…"
  const name = typeof directive === 'string' ? directive.split(' ')[0] : '';
  const page = asUrl(documentUrl);
  if (!DIRECTIVES.has(name) || !page || !PAGE_ORIGINS.includes(page.origin)) {
    return null;
  }
  return {
    directive: name,
    blocked: originOf(blocked),
    page: page.pathname.slice(0, MAX_LENGTH),
  };
}

// Три формати: report-uri ({ "csp-report": {…} }), пакет Reporting API
// ([{ type, body }]) і один такий об'єкт без масиву — так шле Safari (WebKit)
export function parseReports(payload: any): Violation[] {
  const legacy = payload?.['csp-report'];
  const found = legacy
    ? [
        toViolation(
          legacy['effective-directive'] || legacy['violated-directive'],
          legacy['blocked-uri'],
          legacy['document-uri'],
        ),
      ]
    : (Array.isArray(payload) ? payload.slice(0, MAX_BATCH) : [payload])
        .filter((item) => item?.type === 'csp-violation')
        .map((item) =>
          toViolation(
            item.body?.effectiveDirective,
            item.body?.blockedURL,
            item.body?.documentURL,
          ),
        );
  return found.filter((violation): violation is Violation => !!violation);
}
