import { Controller, Post, Body } from '@nestjs/common';
import { MailerService } from './mailer.service';
import { MembershipRequestDto } from './dto/Membersmembership_request.dto';
import { ConfigService } from '@nestjs/config';
import { ContactFormDto } from './dto/contact_form.dto';
import { escapeHtml } from './escape-html';

@Controller('email')
export class MailerController {
  constructor(
    private readonly mailerService: MailerService,
    private readonly configService: ConfigService,
  ) {}

  @Post('membership-request')
  async sendMembershipRequest(@Body() dto: MembershipRequestDto) {
    const { phone, region } = dto;

    const subject = 'З сайту отримано нову заявку на вступ';
    const text = `Регіон: ${region}\nТелефон: ${phone}`;
    const html = `
      <p>Регіон: ${escapeHtml(region)}</p>
      <p>Телефон: ${escapeHtml(phone)}</p>
    `;
    const emailRecipients = this.configService.get<string>('MEMBERSHIP_EMAILS');
    return this.mailerService.sendMail(emailRecipients, subject, text, html);
  }

  @Post('contact')
  async sendContactForm(@Body() dto: ContactFormDto) {
    const { name, email, message, website } = dto;

    // honeypot заповнений - це бот, робимо вигляд що все ок і нічого не шлемо
    if (website) {
      return;
    }

    const subject = `Нове повідомлення з форми зворотного зв'язку від ${name.replace(/\s+/g, ' ')}`;
    const text = `Ім'я: ${name}\nEmail: ${email}\nПовідомлення: ${message}`;
    const html = `
    <h3>Нове повідомлення з форми зворотного зв'язку</h3>
    <p><strong>Ім'я:</strong> ${escapeHtml(name)}</p>
    <p><strong>Email:</strong> ${escapeHtml(email)}</p>
    <p style="white-space: pre-wrap;"><strong>Повідомлення:</strong> ${escapeHtml(message)}</p>
  `;

    const recipient = this.configService.get<string>('MEMBERSHIP_EMAILS');
    return this.mailerService.sendMail(recipient, subject, text, html);
  }
}
