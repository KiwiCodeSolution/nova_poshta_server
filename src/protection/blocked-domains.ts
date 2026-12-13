// Домени .ru і .by у зверненнях не приймаємо: Профспілка ними не користується,
// а майже весь спам із форми містить саме такі адреси. Шукаємо їх будь-де в тексті
// (email, посилання, «пишіть на mail.ru»). Перед доменом має стояти символ адреси
// (літера, цифра, дефіс), а після — не літера/цифра, щоб «example.rus» не спрацьовувало.
const BLOCKED = /[a-z0-9-]\.(?:ru|by)(?![a-z0-9-])/i;

export const hasBlockedDomain = (
  ...texts: Array<string | undefined>
): boolean => texts.some((t) => typeof t === 'string' && BLOCKED.test(t));

export const BLOCKED_DOMAIN_MESSAGE =
  'Адреси з доменами .ru та .by не приймаються. Вкажіть іншу електронну пошту.';
