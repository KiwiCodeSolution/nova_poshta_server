// Ліміти запитів з одного IP (константи, не env). ttl — у мілісекундах.
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const LIMITS = {
  // перебір паролів
  login: { limit: 10, ttl: 15 * MINUTE },
  // зміна власного пароля: захист від підбору поточного з чужої сесії
  password: { limit: 5, ttl: 15 * MINUTE },
  // лист для скидання пароля та саме скидання
  forgotPassword: { limit: 5, ttl: HOUR },
  resetPassword: { limit: 10, ttl: HOUR },
  // контакти й заявка на вступ: людині вистачає кількох повідомлень
  form: { limit: 5, ttl: HOUR },
  // підписка/відписка
  subscription: { limit: 10, ttl: HOUR },
  // публічний пошук
  search: { limit: 60, ttl: MINUTE },
  // CSP-звіти: сторінка з порушеннями шле їх пачкою
  cspReport: { limit: 60, ttl: MINUTE },
} as const;
