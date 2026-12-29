// Назви дій для сторінки журналу й файлу вивантаження
export const AUDIT_LABELS: Record<string, string> = {
  'auth.login': 'Вхід',
  'auth.login_failed': 'Невдала спроба входу',
  'news.create': 'Новина: створення',
  'news.update': 'Новина: зміна',
  'news.delete': 'Новина: видалення',
  'gallerey.create': 'Фотозвіт: створення',
  'gallerey.update': 'Фотозвіт: зміна',
  'gallerey.delete': 'Фотозвіт: видалення',
  'ppo.create': 'ППО: створення',
  'ppo.update': 'ППО: зміна',
  'ppo.delete': 'ППО: видалення',
  'defenders.create': 'Захисник: створення',
  'defenders.update': 'Захисник: зміна',
  'defenders.hide': 'Захисник: приховано',
  'defenders.show': 'Захисник: показано',
  'defenders.toggle': 'Захисник: зміна видимості',
  'defenders.delete': 'Захисник: видалення',
  'contacts.create': 'Контакти: створення',
  'contacts.update': 'Контакти: зміна',
  'files.upload': 'Файл: завантаження',
  'user.create': 'Користувач: створення',
  'user.update': 'Користувач: зміна',
  'user.delete': 'Користувач: видалення',
  'user.password': 'Користувач: зміна власного пароля',
  'user.password_reset': 'Користувач: скидання пароля листом',
  'subscription.update': 'Підписка: зміна',
  'audit.export': 'Журнал: вивантаження',
  'csp.clear': 'CSP-звіти: очищення',
};

export const labelOf = (action: string): string =>
  AUDIT_LABELS[action] || action;
