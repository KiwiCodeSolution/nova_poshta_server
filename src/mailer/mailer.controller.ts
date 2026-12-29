import {
  BadRequestException,
  Controller,
  Post,
  Body,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { FormThrottlerGuard } from '../protection/form-throttler.guard';
import { TurnstileGuard } from '../protection/turnstile.guard';
import { LIMITS } from '../protection/limits';
import {
  BLOCKED_DOMAIN_MESSAGE,
  hasBlockedDomain,
} from '../protection/blocked-domains';
import { MailerService } from './mailer.service';
import { MembershipRequestDto } from './dto/Membersmembership_request.dto';
import { ConfigService } from '@nestjs/config';
import { ContactFormDto } from './dto/contact_form.dto';
import { escapeHtml } from './escape-html';

// Заявки не зберігаються в базі, тому лист — єдине підтвердження згоди
function consentNote(consent?: boolean): string {
  if (!consent) return '';
  // Europe/Kiev — назва, яку знають і старі версії ICU
  const date = new Date().toLocaleString('uk-UA', { timeZone: 'Europe/Kiev' });
  return `Згода на обробку персональних даних: надана, ${date} (за Києвом)`;
}

@Controller('email')
export class MailerController {
  constructor(
    private readonly mailerService: MailerService,
    private readonly configService: ConfigService,
  ) {}

  @Post('membership-request')
  @UseGuards(FormThrottlerGuard, TurnstileGuard)
  @Throttle({ default: LIMITS.form })
  async sendMembershipRequest(@Body() dto: MembershipRequestDto) {
    const { phone, region, website, consent } = dto;

    // honeypot заповнений - це бот, робимо вигляд що все ок і нічого не шлемо
    if (website) {
      return;
    }

    const subject = 'З сайту отримано нову заявку на вступ';
    const note = consentNote(consent);
    const text = `Регіон: ${region}\nТелефон: ${phone}\n${note}`;
    const html = `
      <p>Регіон: ${escapeHtml(region)}</p>
      <p>Телефон: ${escapeHtml(phone)}</p>
      <p>${note}</p>
    `;
    const emailRecipients = this.configService.get<string>('MEMBERSHIP_EMAILS');
    return this.mailerService.sendMail(emailRecipients, subject, text, html);
  }

  @Post('contact')
  @UseGuards(FormThrottlerGuard, TurnstileGuard)
  @Throttle({ default: LIMITS.form })
  async sendContactForm(@Body() dto: ContactFormDto) {
    const { name, email, message, website, consent } = dto;

    // honeypot заповнений - це бот, робимо вигляд що все ок і нічого не шлемо
    if (website) {
      return;
    }

    if (hasBlockedDomain(name, email, message)) {
      throw new BadRequestException(BLOCKED_DOMAIN_MESSAGE);
    }

    const subject = `Нове повідомлення з форми зворотного зв'язку від ${name.replace(/\s+/g, ' ')}`;
    const note = consentNote(consent);
    const text = `Ім'я: ${name}\nEmail: ${email}\nПовідомлення: ${message}\n${note}`;
    const html = `
    <h3>Нове повідомлення з форми зворотного зв'язку</h3>
    <p><strong>Ім'я:</strong> ${escapeHtml(name)}</p>
    <p><strong>Email:</strong> ${escapeHtml(email)}</p>
    <p style="white-space: pre-wrap;"><strong>Повідомлення:</strong> ${escapeHtml(message)}</p>
    <p>${note}</p>
  `;

    const recipient = this.configService.get<string>('MEMBERSHIP_EMAILS');
    return this.mailerService.sendMail(recipient, subject, text, html);
  }
}
