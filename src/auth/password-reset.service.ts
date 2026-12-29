import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { escapeHtml } from '../mailer/escape-html';
import { MailerService } from '../mailer/mailer.service';
import { RESET_TTL_MINUTES, UsersService } from '../users/users.service';

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly mailerService: MailerService,
    private readonly config: ConfigService,
  ) {}

  // Не чекаємо на БД і пошту: за часом відповіді не видно, чи є така адреса
  request(email: string): void {
    void this.send(email).catch((error) =>
      this.logger.error(`Лист для скидання пароля: ${error?.message}`),
    );
  }

  async send(email: string): Promise<void> {
    const issued = await this.usersService.issueResetToken(email);
    if (!issued) return;

    const site = (
      this.config.get<string>('FRONTEND_BASE_URL') || 'https://profspilka.org'
    ).replace(/\/+$/, '');
    // токен після # не йде на сервер сайту й не потрапляє в його логи
    const link = `${site}/uk/reset-password#token=${issued.token}`;
    const note = `Посилання діє ${RESET_TTL_MINUTES} хвилин і лише один раз. Якщо ви не просили скинути пароль, нічого не робіть.`;

    await this.mailerService.sendMail(
      issued.email,
      'Скидання пароля адмінпанелі profspilka.org',
      `Ваш логін: ${issued.username}\nНовий пароль можна задати тут: ${link}\n${note}`,
      `<p>Ваш логін: <strong>${escapeHtml(issued.username)}</strong></p>
<p><a href="${escapeHtml(link)}">Задати новий пароль</a></p>
<p>${note}</p>`,
    );
  }
}
