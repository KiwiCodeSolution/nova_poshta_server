import { publicBaseUrl } from './base-url';

const SITE = 'https://profspilka.org';

describe('publicBaseUrl', () => {
  it.each([
    ['localhost замість домену', 'http://localhost:3000', SITE, SITE],
    ['BASE_URL не задано', undefined, `${SITE}/`, SITE],
    [
      'справжній BASE_URL',
      'https://api.example.org',
      SITE,
      'https://api.example.org',
    ],
    [
      'локальна розробка',
      'http://localhost:5000',
      'http://localhost:3000',
      'http://localhost:5000',
    ],
    ['обидві не задані', undefined, undefined, 'http://localhost:5000'],
    [
      'схожий на localhost домен',
      'https://localhost.example.org',
      SITE,
      'https://localhost.example.org',
    ],
  ])('%s', (_name, base, site, expected) => {
    expect(publicBaseUrl({ BASE_URL: base, FRONTEND_BASE_URL: site })).toBe(
      expected,
    );
  });
});
