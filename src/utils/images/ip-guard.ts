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

function isPublicV6(address: string): boolean {
  if (address === '::' || address === '::1') return false;
  // IPv4, загорнутий в IPv6 (::ffff:127.0.0.1)
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPublicV4(mapped[1]);
  if (address.startsWith('fc') || address.startsWith('fd')) return false; // unique local
  if (/^fe[89ab]/.test(address)) return false; // link-local
  if (address.startsWith('ff')) return false; // multicast
  return true;
}
