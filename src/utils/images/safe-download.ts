import { BadRequestException } from '@nestjs/common';
import axios from 'axios';
import { lookup as dnsLookup } from 'dns';
import { lookup } from 'dns/promises';
import * as http from 'http';
import * as https from 'https';
import { isPublicAddress } from './ip-guard';

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_REDIRECTS = 3;

// Перевірка адреси перед запитом: лише http/https і лише публічні IP.
export async function assertSafeUrl(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new BadRequestException('Некоректна адреса зображення');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new BadRequestException('Дозволені лише http/https адреси');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = await lookup(host, { all: true }).catch(() => []);
  if (
    !addresses.length ||
    !addresses.every((a) => isPublicAddress(a.address))
  ) {
    throw new BadRequestException('Адреса зображення недоступна');
  }
  return url;
}

// Пошук адреси саме в момент з'єднання: з'єднуємось із тією IP, яку перевірили.
// Без цього DNS міг би віддати публічну адресу для assertSafeUrl і внутрішню для самого запиту.
export const safeLookup = (
  hostname: string,
  options: any,
  callback: (...args: any[]) => void,
): void => {
  dnsLookup(hostname, options, (error, address, family) => {
    if (error) return callback(error, address, family);
    const list = Array.isArray(address) ? address : [{ address }];
    if (!list.every((entry: any) => isPublicAddress(entry.address))) {
      return callback(new Error('Адреса зображення недоступна'));
    }
    callback(null, address, family);
  });
};

const httpAgent = new http.Agent({ lookup: safeLookup as any });
const httpsAgent = new https.Agent({ lookup: safeLookup as any });

// Завантаження зображення за чужою адресою: таймаут, ліміт розміру, редиректи
// перевіряються на кожному кроці. Повертає байти (формат перевіряє sharp).
export async function downloadRemoteImage(rawUrl: string): Promise<Buffer> {
  let current = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await assertSafeUrl(current);
    const response = await axios.get<Buffer>(url.toString(), {
      responseType: 'arraybuffer',
      timeout: TIMEOUT_MS,
      maxContentLength: MAX_BYTES,
      maxBodyLength: MAX_BYTES,
      maxRedirects: 0,
      httpAgent,
      httpsAgent,
      validateStatus: (status) => status >= 200 && status < 400,
    });
    if (response.status >= 300) {
      const location = response.headers.location;
      if (!location) break;
      current = new URL(location, url).toString();
      continue;
    }
    return Buffer.from(response.data);
  }
  throw new BadRequestException('Не вдалося завантажити зображення');
}
