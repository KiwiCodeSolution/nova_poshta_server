import {
  isValidSubscriptionToken,
  subscriptionLink,
  subscriptionToken,
} from './subscription-links';

describe('subscription-links', () => {
  const saved = { ...process.env };

  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.FRONTEND_BASE_URL = 'https://site.test/';
  });

  afterAll(() => {
    process.env = saved;
  });

  it('токен збігається лише для тієї ж адреси й тієї ж дії', () => {
    const token = subscriptionToken('confirm', 'a@x.test');
    expect(isValidSubscriptionToken('confirm', 'a@x.test', token)).toBe(true);
    expect(isValidSubscriptionToken('confirm', 'b@x.test', token)).toBe(false);
    expect(isValidSubscriptionToken('unsubscribe', 'a@x.test', token)).toBe(
      false,
    );
  });

  it('підроблений або порожній токен відхиляє', () => {
    expect(isValidSubscriptionToken('confirm', 'a@x.test', 'abc')).toBe(false);
    expect(isValidSubscriptionToken('confirm', 'a@x.test', '')).toBe(false);
  });

  it('інший секрет дає інший токен', () => {
    const first = subscriptionToken('confirm', 'a@x.test');
    process.env.JWT_SECRET = 'other-secret';
    expect(subscriptionToken('confirm', 'a@x.test')).not.toBe(first);
  });

  it('без JWT_SECRET кидає помилку, а не підписує порожнім ключем', () => {
    delete process.env.JWT_SECRET;
    expect(() => subscriptionToken('confirm', 'a@x.test')).toThrow(
      'JWT_SECRET',
    );
  });

  it('лінк будується від FRONTEND_BASE_URL без зайвого слеша і кодує адресу', () => {
    const link = new URL(subscriptionLink('unsubscribe', 'a+b@x.test'));
    expect(link.origin).toBe('https://site.test');
    expect(link.pathname).toBe('/uk/subscription/unsubscribe');
    expect(link.searchParams.get('email')).toBe('a+b@x.test');
    expect(
      isValidSubscriptionToken(
        'unsubscribe',
        'a+b@x.test',
        link.searchParams.get('token'),
      ),
    ).toBe(true);
  });

  it('без FRONTEND_BASE_URL бере адресу прод-сайту', () => {
    delete process.env.FRONTEND_BASE_URL;
    expect(subscriptionLink('confirm', 'a@x.test')).toMatch(
      /^https:\/\/profspilka\.org\/subscription\/confirm\?/,
    );
  });
});
