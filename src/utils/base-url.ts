const LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i;

// Адреса, з якої браузер бере картинки. Звичайно це BASE_URL. Якщо на сервері в
// ньому лишився localhost (або його нема), а FRONTEND_BASE_URL справжній, беремо
// його: на проді картинки лежать на тому ж домені, що й сайт.
export const publicBaseUrl = (env: NodeJS.ProcessEnv = process.env): string => {
  const base = env.BASE_URL;
  const site = env.FRONTEND_BASE_URL?.replace(/\/+$/, '');
  if (site && !LOCAL_URL.test(site) && (!base || LOCAL_URL.test(base))) {
    return site;
  }
  return base || 'http://localhost:5000';
};
