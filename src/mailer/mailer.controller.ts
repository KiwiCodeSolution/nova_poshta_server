import { Controller, Post, Body } from '@nestjs/common';
import { MailerService } from './mailer.service';
import { MembershipRequestDto } from './dto/Membersmembership_request.dto';
import { ConfigService } from '@nestjs/config';
import { ContactFormDto } from './dto/contact_form.dto';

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
    const text = `Имя: ${region}\nТелефон: ${phone}`;
    const html = `
      <p>Регіон: ${region}</p>
      <p>Телефон: ${phone}</p>
    `;
    const emailRecipients = this.configService.get<string>('MEMBERSHIP_EMAILS');
    return this.mailerService.sendMail(
      // 'taar12sh@gmail.com',
      // 'E.a.poduzova@gmail.com',
      emailRecipients,
      subject,
      text,
      html,
    );
  }

  @Post('contact')
  async sendContactForm(@Body() dto: ContactFormDto) {
    const { name, email, message, website } = dto;

    // honeypot заповнений - це бот, робимо вигляд що все ок і нічого не шлемо
    if (website) {
      return;
    }

    const subject = `Нове повідомлення з форми зворотного зв'язку від ${name}`;
    const text = `Ім'я: ${name}\nEmail: ${email}\nПовідомлення: ${message}`;
    const html = `
    <h3>Нове повідомлення з форми зворотного зв'язку</h3>
    <p><strong>Ім'я:</strong> ${name}</p>
    <p><strong>Email:</strong> ${email}</p>
    <p><strong>Повідомлення:</strong> ${message}</p>
  `;

    const recipient = this.configService.get<string>('MEMBERSHIP_EMAILS');
    return this.mailerService.sendMail(recipient, subject, text, html);
  }
}
