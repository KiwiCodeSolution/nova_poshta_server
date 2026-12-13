import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { LoggerService } from 'src/utils/logging/logger.service';
import { escapeHtml } from '../mailer/escape-html';
import { MailerService } from '../mailer/mailer.service';
import { ConfirmSubscriptionDto } from './dto/confirm_subscription.dto';
import { CreateSubscriptionDto } from './dto/create_subscription.dto';
import { UnsubscribeDto } from './dto/unsubscribe.dto';
import { UpdateSubscriptDto } from './dto/update_subscript.dto';
import { Subscription } from './schemas/subscription.schema';
import {
  isValidSubscriptionToken,
  subscriptionLink,
} from './subscription-links';

@Injectable()
export class SubscriptionService {
  constructor(
    @InjectModel(Subscription.name)
    private subscriptionModel: Model<Subscription>,
    private readonly mailerService: MailerService,
    private readonly loggerService: LoggerService,
  ) {}

  // Відповідь однакова для нової й наявної адреси — не розкриваємо, хто підписаний
  async createSubscription({
    name,
    email,
  }: CreateSubscriptionDto): Promise<{ email: string }> {
    const existing = await this.subscriptionModel.findOne({ email }).lean();
    if (existing?.subscribed) return { email };

    if (!existing) {
      await this.subscriptionModel.create({ name, email });
      // без переносів рядків, щоб не можна було підробити записи в лозі
      await this.logSubscriptionToFile(name?.replace(/\s+/g, ' '), email);
    }
    await this.sendConfirmationEmail(email);
    return { email };
  }

  async getSubscribedUsers(): Promise<Subscription[]> {
    return this.subscriptionModel.find({ subscribed: true });
  }

  async updateSubscription(
    updateSubscriptionDto: UpdateSubscriptDto,
  ): Promise<Subscription> {
    const { email, subscribed } = updateSubscriptionDto;

    const subscription = await this.subscriptionModel.findOne({ email });
    if (!subscription) {
      throw new HttpException('Підписку не знайдено', HttpStatus.NOT_FOUND);
    }

    subscription.subscribed = subscribed;
    return subscription.save();
  }

  async confirmSubscription({
    email,
    token,
  }: ConfirmSubscriptionDto): Promise<{ email: string }> {
    if (!isValidSubscriptionToken('confirm', email, token)) {
      throw new ForbiddenException('Недійсне посилання');
    }
    // не перемикач: повторний перехід за посиланням не відписує
    const { matchedCount } = await this.subscriptionModel.updateOne(
      { email },
      { subscribed: true },
    );
    if (!matchedCount) {
      throw new HttpException('Підписку не знайдено', HttpStatus.NOT_FOUND);
    }
    return { email };
  }

  private async sendConfirmationEmail(email: string) {
    const confirmationLink = subscriptionLink('confirm', email);
    const linkHtml = escapeHtml(confirmationLink);

    await this.mailerService.sendMail(
      email,
      'Підтвердження підписки',
      `Для підтвердження перейдіть за посиланням: ${confirmationLink}`,

      `
  <div style="
    max-width: 520px;
    margin: 0 auto;
    padding: 28px;
    border-radius: 14px;
    background: #f9fafb;
    border: 1px solid #ed1c2342;
    font-family: 'Segoe UI', Arial, sans-serif;
  ">
    <h1 style="
      font-size: 24px;
      margin-bottom: 16px;
      color: #111827;
      text-align: center;
    ">
      Підтвердіть вашу підписку
    </h1>

    <p style="font-size: 16px; line-height: 1.5; color: #374151;">
      Дякуємо, що приєднуєтесь до оновлень з сайту Профспілки групи компаній «NOVA» <b>profspilka.org</b>!  
      Щоб завершити підписку, натисніть кнопку нижче:
    </p>

    <div style="text-align:center; margin: 26px 0;">
      <a href="${linkHtml}"
        style="
          background-color: #ED1C24;
          color: #ffffff;
          padding: 14px 26px;
          border-radius: 8px;
          text-decoration: none;
          font-size: 16px;
          display: inline-block;
        ">
        Підтвердити
      </a>
    </div>

    <p style="font-size: 14px; color: #6b7280; line-height: 1.4; margin-top: 20px;">
      Якщо кнопка не працює, скопіюйте та вставте це посилання у браузер:
      <br />
      <a href="${linkHtml}" style="color: #ED1C24; word-break: break-all;">
        ${linkHtml}
      </a>
    </p>

  </div>
  `,
    );
  }

  public async logSubscriptionToFile(
    name: string,
    email: string,
  ): Promise<void> {
    try {
      await this.loggerService.logSubscription(name, email);
    } catch (error) {
      console.error('Ошибка при записи логов о подписке:', error);
    }
  }

  async unsubscribe({
    email,
    token,
  }: UnsubscribeDto): Promise<{ message: string }> {
    if (token && !isValidSubscriptionToken('unsubscribe', email, token)) {
      throw new ForbiddenException('Недійсне посилання');
    }
    const { deletedCount } = await this.subscriptionModel.deleteOne({ email });
    if (!deletedCount) {
      throw new HttpException('Підписника не знайдено', HttpStatus.NOT_FOUND);
    }
    return { message: 'Підписку успішно скасовано та запис видалено' };
  }
}
