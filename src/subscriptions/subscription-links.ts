import { createHmac, timingSafeEqual } from 'crypto';

export type SubscriptionAction = 'confirm' | 'unsubscribe';

const PATHS: Record<SubscriptionAction, string> = {
  confirm: '/subscription/confirm',
  unsubscribe: '/uk/subscription/unsubscribe',
};

// Токен — підпис адреси й дії: у БД нічого не зберігаємо, наявні підписники теж покриті
export const subscriptionToken = (
  action: SubscriptionAction,
  email: string,
): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET не задано');
  return createHmac('sha256', secret)
    .update(`subscription:${action}:${email}`)
    .digest('base64url');
};

export const isValidSubscriptionToken = (
  action: SubscriptionAction,
  email: string,
  token: string,
): boolean => {
  const expected = Buffer.from(subscriptionToken(action, email));
  const actual = Buffer.from(token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

export const subscriptionLink = (
  action: SubscriptionAction,
  email: string,
): string => {
  const base = (
    process.env.FRONTEND_BASE_URL || 'https://profspilka.org'
  ).replace(/\/+$/, '');
  const query = new URLSearchParams({
    email,
    token: subscriptionToken(action, email),
  });
  return `${base}${PATHS[action]}?${query}`;
};
