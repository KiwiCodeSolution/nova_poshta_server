import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { isValidObjectId, Model, Types } from 'mongoose';
import type { AuthUser } from 'src/auth/auth.guard';
import { CreateUserDto } from './dto/create_user.dto';
import { UpdateUserDto } from './dto/update_user.dto';
import { roleOf, User, UserDocument } from './schemas/user.schema';

type UserRecord = User & { _id: Types.ObjectId };

const SALT_ROUNDS = 10;
const PUBLIC_FIELDS = 'username email role';
// облікових записів адмінки одиниці; ліміт — запобіжник, а не пагінація
const LIST_LIMIT = 200;
const LAST_ROOT_MESSAGE = 'Має лишитися хоча б один root';
// порівняння логінів без урахування регістру (латиниця й кирилиця)
export const LOGIN_COLLATION = { locale: 'en', strength: 2 };
export const RESET_TTL_MINUTES = 30;
const RESET_TTL_MS = RESET_TTL_MINUTES * 60_000;
// не частіше одного листа за хвилину на акаунт
const RESET_COOLDOWN_MS = 60_000;
// будь-яка зміна пароля чи пошти робить старе посилання недійсним
const DROP_RESET_TOKEN = { resetTokenHash: 1, resetTokenExpires: 1 } as const;

const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private readonly config: ConfigService,
  ) {}

  // Перший root: якщо root немає, роль отримує запис з email із ROOT_EMAIL
  async onApplicationBootstrap(): Promise<void> {
    if (await this.userModel.exists({ role: 'root' })) return;

    const email = this.config.get<string>('ROOT_EMAIL')?.trim();
    if (!email) {
      this.logger.warn('Немає жодного root, а ROOT_EMAIL не задано');
      return;
    }
    const { matchedCount } = await this.userModel.updateOne(
      { email },
      { role: 'root' },
    );
    if (matchedCount) this.logger.log('Призначено першого root (ROOT_EMAIL)');
    else this.logger.warn('Користувача з email із ROOT_EMAIL не знайдено');
  }

  async findAll(): Promise<UserRecord[]> {
    return this.userModel
      .find()
      .select(PUBLIC_FIELDS)
      .sort({ username: 1 })
      .limit(LIST_LIMIT)
      .lean()
      .exec();
  }

  async findOne(id: string): Promise<UserRecord> {
    this.assertId(id);
    const user = await this.userModel
      .findById(id)
      .select(PUBLIC_FIELDS)
      .lean()
      .exec();
    if (!user) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }
    return user;
  }

  async create(dto: CreateUserDto): Promise<UserRecord> {
    await this.assertUnique(dto.username, dto.email);
    const created = await this.userModel.create({
      ...dto,
      password: await bcrypt.hash(dto.password, SALT_ROUNDS),
    });
    return this.findOne(String(created._id));
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserRecord> {
    const current = await this.findOne(id);
    await this.assertUnique(dto.username, dto.email, current._id);
    if (dto.role === 'admin' && roleOf(current) === 'root') {
      await this.assertNotLastRoot();
    }

    const { password, ...fields } = dto;
    const changes: Partial<User> = { ...fields };
    if (password) changes.password = await bcrypt.hash(password, SALT_ROUNDS);

    const staleLink = Boolean(password || dto.email);
    const updated = await this.userModel
      .findByIdAndUpdate(
        id,
        staleLink ? { ...changes, $unset: DROP_RESET_TOKEN } : changes,
        { new: true },
      )
      .select(PUBLIC_FIELDS)
      .lean()
      .exec();
    if (!updated) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }
    return updated;
  }

  async remove(id: string): Promise<UserRecord> {
    const current = await this.findOne(id);
    if (roleOf(current) === 'root') await this.assertNotLastRoot();

    const deleted = await this.userModel
      .findByIdAndDelete(id)
      .select(PUBLIC_FIELDS)
      .lean()
      .exec();
    if (!deleted) {
      throw new NotFoundException(`User with ID "${id}" not found`);
    }
    return deleted;
  }

  // Лише для перевірки пароля при логіні: хеш у схемі select:false
  // Регістр логіна не важливий. Старі записи можуть різнитися лише регістром —
  // тоді потрібен точний збіг, щоб не впустити в чужий акаунт.
  async findOneByUsername(username: string): Promise<UserRecord | null> {
    const login = String(username);
    const found = await this.userModel
      .find({ username: login })
      .collation(LOGIN_COLLATION)
      .select('+password')
      .limit(5)
      .lean()
      .exec();
    const exact = found.find((user) => user.username === login);
    return exact ?? (found.length === 1 ? found[0] : null);
  }

  // Адмін міняє лише власний пароль: id береться з токена, не з запиту.
  // Помилки — 400, бо на 401 фронт вважає сесію недійсною і розлогінює.
  async changeOwnPassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.userModel
      .findById(id)
      .select('+password')
      .lean()
      .exec();
    if (!user) throw new NotFoundException('Користувача не знайдено');
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      throw new BadRequestException('Поточний пароль неправильний');
    }
    if (newPassword === currentPassword) {
      throw new BadRequestException(
        'Новий пароль має відрізнятися від поточного',
      );
    }
    await this.userModel
      .findByIdAndUpdate(id, {
        password: await bcrypt.hash(newPassword, SALT_ROUNDS),
        $unset: DROP_RESET_TOKEN,
      })
      .exec();
  }

  // Токен для листа. null — листа не слати (пошти немає, неоднозначна
  // або лист щойно надіслано); назовні ця різниця не видна.
  async issueResetToken(
    email: string,
  ): Promise<{ username: string; email: string; token: string } | null> {
    const found = await this.userModel
      .find({ email: String(email) })
      .collation(LOGIN_COLLATION)
      .select('+resetTokenExpires username email')
      .limit(2)
      .lean()
      .exec();
    if (found.length !== 1) return null;

    const [user] = found;
    const fresh = Date.now() + RESET_TTL_MS - RESET_COOLDOWN_MS;
    if (user.resetTokenExpires && user.resetTokenExpires.getTime() > fresh) {
      return null;
    }
    const token = randomBytes(32).toString('hex');
    await this.userModel
      .findByIdAndUpdate(user._id, {
        resetTokenHash: hashToken(token),
        resetTokenExpires: new Date(Date.now() + RESET_TTL_MS),
      })
      .exec();
    return { username: user.username, email: user.email, token };
  }

  // Один запит і перевіряє, і гасить токен: двічі ним не скористатися
  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ username: string }> {
    const user = await this.userModel
      .findOneAndUpdate(
        {
          resetTokenHash: hashToken(String(token)),
          resetTokenExpires: { $gt: new Date() },
        },
        {
          password: await bcrypt.hash(newPassword, SALT_ROUNDS),
          $unset: DROP_RESET_TOKEN,
        },
      )
      .select('username')
      .lean()
      .exec();
    if (!user) {
      throw new BadRequestException(
        'Посилання недійсне або застаріле. Запросіть нове.',
      );
    }
    return { username: user.username };
  }

  // Для AuthGuard: sub із токена → користувач, якого ще не видалили
  async findAuthUser(sub: unknown): Promise<AuthUser | null> {
    if (typeof sub !== 'string' || !isValidObjectId(sub)) return null;
    const user = await this.userModel
      .findById(sub)
      .select('username role')
      .lean()
      .exec();
    if (!user) return null;
    return {
      id: String(user._id),
      username: user.username,
      role: roleOf(user),
    };
  }

  private async assertUnique(
    username?: string,
    email?: string,
    exceptId?: Types.ObjectId,
  ): Promise<void> {
    const or = [
      ...(username ? [{ username }] : []),
      ...(email ? [{ email }] : []),
    ];
    if (!or.length) return;
    const filter = exceptId ? { $or: or, _id: { $ne: exceptId } } : { $or: or };
    if (await this.userModel.exists(filter).collation(LOGIN_COLLATION)) {
      throw new ConflictException(
        'Користувач із таким логіном або email уже існує',
      );
    }
  }

  // Без replica set транзакцій немає: одночасне зняття двох останніх root малоймовірне
  private async assertNotLastRoot(): Promise<void> {
    const roots = await this.userModel.countDocuments({ role: 'root' });
    if (roots <= 1) throw new ConflictException(LAST_ROOT_MESSAGE);
  }

  private assertId(id: string): void {
    if (!isValidObjectId(id)) {
      throw new BadRequestException('Invalid id');
    }
  }
}
