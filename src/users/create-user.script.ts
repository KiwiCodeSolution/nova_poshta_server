/*
 * Облікові записи адмінки (API для цього закрите).
 * Створити:      npm run user:create
 * Змінити пароль: npm run user:password
 * Бере DATABASE_URL з .env у корені бека. Перед записом показує сервер і базу та питає підтвердження.
 * Пароль вводиться приховано, у консоль і логи не потрапляє.
 */
import * as dotenv from 'dotenv';
import * as bcrypt from 'bcrypt';
import * as readline from 'readline';
import * as mongoose from 'mongoose';
import { User, UserSchema } from './schemas/user.schema';
import { LOGIN_COLLATION } from './users.service';

const SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 12;

function ask(question: string, hidden = false): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true,
  });
  if (hidden) {
    // друкуємо лише підказку, введені символи не показуємо
    (rl as any)._writeToOutput = (s: string) => {
      if (s.startsWith(question)) process.stdout.write(question);
    };
  }
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    }),
  );
}

function fail(message: string): never {
  console.error(`✖ ${message}`);
  process.exit(1);
}

async function askNewPassword(): Promise<string> {
  const password = await ask(
    `Новий пароль (мін. ${MIN_PASSWORD_LENGTH} символів): `,
    true,
  );
  if (password.length < MIN_PASSWORD_LENGTH) fail('Пароль закороткий');
  if ((await ask('Пароль ще раз: ', true)) !== password) {
    fail('Паролі не збігаються');
  }
  return password;
}

async function confirmWrite(action: string): Promise<void> {
  const { host, port, name } = mongoose.connection;
  const answer = await ask(
    `${action} у базі "${name}" на ${host}:${port}? (y/n): `,
  );
  if (!['y', 'yes'].includes(answer.toLowerCase())) fail('Скасовано');
}

async function createUser(UserModel: mongoose.Model<User>): Promise<void> {
  const username = await ask('Логін: ');
  const email = await ask('Email: ');
  if (!username || !email) fail('Логін і email обовʼязкові');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Некоректний email');
  const taken = await UserModel.exists({
    $or: [{ username }, { email }],
  }).collation(LOGIN_COLLATION);
  if (taken) {
    fail('Користувач із таким логіном або email уже існує');
  }

  const password = await askNewPassword();
  await confirmWrite(`Створити користувача "${username}"`);

  const created = await UserModel.create({
    username,
    email,
    password: await bcrypt.hash(password, SALT_ROUNDS),
  });
  console.log(`✔ Створено: ${username} (id ${created._id})`);
}

async function changePassword(UserModel: mongoose.Model<User>): Promise<void> {
  const username = await ask('Логін: ');
  if (!username) fail('Логін обовʼязковий');
  // логін у схемі не унікальний, тому спершу переконуємося, що запис один
  const found = await UserModel.find({ username })
    .collation(LOGIN_COLLATION)
    .select('_id')
    .lean();
  if (found.length === 0) fail('Користувача з таким логіном немає');
  if (found.length > 1) {
    fail(
      `Записів із таким логіном кілька (${found.length}), нічого не змінено`,
    );
  }

  const password = await askNewPassword();
  await confirmWrite(`Змінити пароль користувача "${username}"`);

  await UserModel.updateOne(
    { _id: found[0]._id },
    { password: await bcrypt.hash(password, SALT_ROUNDS) },
  );
  console.log(`✔ Пароль змінено: ${username}`);
}

async function main(): Promise<void> {
  dotenv.config();
  const uri = process.env.DATABASE_URL;
  if (!uri) fail('DATABASE_URL не задано (.env у корені бека)');

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  const UserModel = mongoose.model<User>(User.name, UserSchema);

  if (process.argv[2] === 'password') await changePassword(UserModel);
  else await createUser(UserModel);

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error('✖ Помилка:', error?.message ?? error);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
