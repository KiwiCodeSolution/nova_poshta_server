import { isIP } from 'net';

// Чи можна ходити за цією адресою із сервера: лише публічні IP.
// Закриває SSRF: loopback, приватні мережі, link-local (в т.ч. хмарні метадані 169.254.169.254).
export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return isPublicV4(address);
  if (family === 6) return isPublicV6(address.toLowerCase());
  return false;
}

function isPublicV4(address: string): boolean {
  const [a, b] = address.split('.').map(Number);
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
  if (a === 169 && b === 254) return false; // link-local, метадані
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 192 && b === 0) return false;
  if (a >= 224) return false; // multicast, reserved
  return true;
}

// Розгортає IPv6 у 8 груп по 16 біт (враховує `::` і хвіст у вигляді a.b.c.d)
function expandV6(address: string): number[] | null {
  let text = address;
  const tail = text.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (tail) {
    const [, a, b, c, d] = tail.map(Number);
    text =
      text.slice(0, tail.index) +
      ((a << 8) | b).toString(16) +
      ':' +
      ((c << 8) | d).toString(16);
  }
  const [head, rest, extra] = text.split('::');
  if (extra !== undefined) return null;
  const left = head ? head.split(':') : [];
  const right = rest ? rest.split(':') : [];
  const missing = 8 - left.length - right.length;
  if (rest === undefined ? missing !== 0 : missing < 1) return null;
  const groups = [
    ...left,
    ...Array(rest === undefined ? 0 : missing).fill('0'),
    ...right,
  ];
  const numbers = groups.map((group) => parseInt(group, 16));
  return numbers.length === 8 && numbers.every((n) => n >= 0 && n <= 0xffff)
    ? numbers
    : null;
}

const v4Of = (high: number, low: number) =>
  `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;

function isPublicV6(address: string): boolean {
  const g = expandV6(address);
  if (!g) return false;
  const [g0, g1, g2, g3, g4, g5, g6, g7] = g;
  const firstFiveZero =
    g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0;

  // :: і ::1
  if (firstFiveZero && g5 === 0 && g6 === 0 && g7 <= 1) return false;
  // IPv4, загорнутий в IPv6: ::ffff:a.b.c.d, ::a.b.c.d (в будь-якому записі)
  if (firstFiveZero && (g5 === 0xffff || g5 === 0))
    return isPublicV4(v4Of(g6, g7));
  // NAT64 64:ff9b::/96 і 6to4 2002::/16 несуть IPv4 всередині
  if (
    g0 === 0x64 &&
    g1 === 0xff9b &&
    g2 === 0 &&
    g3 === 0 &&
    g4 === 0 &&
    g5 === 0
  ) {
    return isPublicV4(v4Of(g6, g7));
  }
  if (g0 === 0x2002) return isPublicV4(v4Of(g1, g2));
  if (g0 === 0x2001 && g1 === 0) return false; // Teredo
  if ((g0 & 0xfe00) === 0xfc00) return false; // unique local fc00::/7
  if ((g0 & 0xffc0) === 0xfe80) return false; // link-local
  if ((g0 & 0xffc0) === 0xfec0) return false; // site-local (застарілі)
  if ((g0 & 0xff00) === 0xff00) return false; // multicast
  return true;
}
