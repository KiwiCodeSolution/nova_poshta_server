# Профспілка працівників Нової пошти — API (бекенд)

REST API для сайту [profspilka.org](https://profspilka.org): новини, фотозвіти, ППО, контакти, захисники, файли, розсилка, заявки на вступ і звернення.

Фронтенд — окремий репозиторій [`TradeUnionNP`](https://github.com/KiwiCodeSolution/TradeUnionNP) (Next.js). На проді API доступне за `https://profspilka.org/bc/` (глобальний префікс `bc`).

## Стек

- NestJS 10 (Express), TypeScript
- MongoDB через Mongoose (`@nestjs/mongoose`)
- Авторизація: `AuthGuard` (Bearer JWT, `@nestjs/jwt`), паролі — bcrypt
- Пошта: `@nestjs-modules/mailer`
- Файли: multer (`diskStorage`), статика з тек `uploads*`

## Швидкий старт

Потрібні Node.js 18+ і MongoDB (локальна або віддалена).

```bash
npm install
# створити .env у корені (див. нижче)
npm run start:dev
```

API слухає порт **5000**: <http://localhost:5000/bc/>.

| Команда | Що робить |
|---|---|
| `npm run start:dev` | Запуск з перезапуском при змінах |
| `npm run build` | Збірка в `dist/` (`nest build`). **Обов'язкова перед кожним комітом** |
| `npm run start:prod` | Запуск зібраної версії (`node dist/main`) |
| `npx tsc --noEmit -p tsconfig.json` | Перевірка типів |
| `npx eslint "src/**/*.ts"` | Lint **без** `--fix` (скрипт `npm run lint` виправляє файли автоматично) |
| `npm test` | Jest |
| `npm run user:create` | Створити обліковий запис адмінки (інтерактивно, показує базу й питає підтвердження) |
| `npm run user:password` | Змінити пароль адміна |

> Скрипти `user:*` працюють з базою з `DATABASE_URL`. Перед запуском перевірте, **яка саме це база**.

## Змінні оточення

Файл `.env` у корені (значення не комітимо):

| Змінна | Призначення |
|---|---|
| `DATABASE_URL` | Рядок підключення до MongoDB |
| `JWT_SECRET` | Секрет підпису JWT адмінів |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASSWORD`, `MAIL_FROM` | SMTP для листів |
| `MEMBERSHIP_EMAILS` | Отримувачі заявок на вступ і звернень |
| `BASE_URL` | Публічна адреса API (для посилань на картинки), за замовчуванням `http://localhost:5000` |
| `FRONTEND_BASE_URL` | Адреса фронтенда для посилань у листах (підтвердження, відписка, розсилка). **На проді `https://profspilka.org` без `/` в кінці.** Якщо змінну не задано, береться `https://profspilka.org`. Значення `http://localhost:3000` лише для локальної роботи |
| `ROOT_EMAIL` | Email наявного адміна, який стане root, якщо в базі ще немає жодного root. Без нього керування користувачами недоступне |

CORS зараз дозволений для `http://localhost:3000` (див. `src/main.ts`); на проді фронт і API на одному домені через nginx.

## Структура

```text
src/
  main.ts            старт, CORS, ValidationPipe, префікс bc
  app.module.ts      підключення модулів і MongoDB
  auth/              вхід, AuthGuard
  users/             адміни; скрипти створення облікових записів
  news/              новини (slug, розділи, дата публікації, статуси)
  gallerey/          фотозвіти
  ppo/               первинні профспілкові організації
  contacts/          контакти сайту
  defenders/         допомога захисникам
  files/             завантаження й видача файлів
  subscriptions/     підписка на новини, відписка
  mailer/            заявки на вступ, форма звернень
  utils/             допоміжне
uploads*/, images/, doc/, preview/   файли, що завантажують редактори (на сервері — симлінки на окреме сховище)
```

Кожен модуль: `*.controller.ts` → `*.service.ts` → Mongoose-схема, DTO з `class-validator` у `dto/`.

## Ендпоінти (префікс `/bc`)

`auth`, `user`, `news`, `gallerey`, `ppo`, `contacts`, `defenders`, `files`, `subscription`, `email`.

- Публічні: читання контенту (`GET`), форми сайту, вхід.
- Усе, що змінює дані (`POST`/`PUT`/`PATCH`/`DELETE`), — під `AuthGuard`.
- Для перевірки токена: `GET /bc/auth/authorized` (401 без дійсного токена).
- Вхідні дані валідуються глобально: `whitelist` і `forbidNonWhitelisted`.

## Гілки й деплой

| Гілка | Призначення |
|---|---|
| `main` | **Прод — робочий код.** Push або мердж у `main` автоматично деплоїть API |
| `dev` | Інтеграційна гілка: збираємо поточну розробку, **не деплоїться** |
| `feature_*`, `bugfix_*`, `docs_*` | Гілки під задачу від свіжого `dev`, зливаються в `dev` через PR |
| `pod_test` | Стара гілка деплою. **Більше нічого в неї не зливаємо**: її workflow ще працює і задеплоїть застарілий код |

Процес: гілка задачі → PR у `dev` → коли набралося кілька перевірених змін, один PR `dev` → `main` — це і є реліз.

Деплой (GitHub Actions, лише при push у `main`): збірка для перевірки → SSH на сервер → оновлення коду → підключення `.env` і тек із файлами → `npm install` → `npm run build` → перезапуск pm2 → сповіщення в Telegram. Staging немає, відкат — revert-коміт.

**Зміни контракту API робимо сумісно:** спершу бекенд підтримує і старий, і новий формат → реліз фронтенда → прибираємо старе.

## Перед комітом

1. `npx tsc --noEmit -p tsconfig.json` і `npx eslint "src/**/*.ts"` (без `--fix`)
2. `npx prettier --check --end-of-line auto <змінені файли>`
3. `npm run build` — без помилок
4. Список — завжди з пагінацією й `select`, ніколи вся колекція; користувацький текст у листах — екранувати; об'єкти з `req.body` не передавати прямо у фільтр Mongo

Секрети й значення з `.env` у коміти, PR і issue не потрапляють. Дані прод-бази без прямого рішення власника не змінюємо й не видаляємо.
