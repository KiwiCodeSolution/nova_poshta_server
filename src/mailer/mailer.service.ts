import { Injectable, Logger } from '@nestjs/common';
import { MailerService as NestMailerService } from '@nestjs-modules/mailer';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);

  constructor(private readonly mailerService: NestMailerService) {}

  async sendMail(
    to: string,
    subject: string,
    text: string,
    html: string,
  ): Promise<void> {
    try {
      await this.mailerService.sendMail({
        to,
        subject,
        text,
        html,
      });
    } catch (error) {
      // адресу не логуємо — це персональні дані
      this.logger.error(`Не вдалося надіслати лист: ${error?.message}`);
      throw new Error('Не вдалося надіслати лист');
    }
  }
}
