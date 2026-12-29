import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ContactFormDto } from './dto/contact_form.dto';
import { MembershipRequestDto } from './dto/Membersmembership_request.dto';
import { MailerController } from './mailer.controller';

describe('MailerController', () => {
  const mailer = { sendMail: jest.fn() };
  const config = { get: jest.fn() };
  const controller = new MailerController(mailer as any, config as any);

  beforeEach(() => {
    jest.resetAllMocks();
    config.get.mockReturnValue('office@x.test');
  });

  it('форма контактів: текст користувача екранується в html', async () => {
    await controller.sendContactForm({
      name: '<b>Іван</b>',
      email: 'i@x.test',
      message: '<script>alert(1)</script>',
    } as any);
    const [to, , , html] = mailer.sendMail.mock.calls[0];
    expect(to).toBe('office@x.test');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>Іван</b>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('тема листа не містить переносів рядків із імені', async () => {
    await controller.sendContactForm({
      name: 'Іван\r\nBcc: spam@x.test',
      email: 'i@x.test',
      message: 'm',
    } as any);
    expect(mailer.sendMail.mock.calls[0][1]).not.toMatch(/[\r\n]/);
  });

  it('honeypot заповнений: лист не йде, відповідь без помилки', async () => {
    await expect(
      controller.sendContactForm({
        name: 'bot',
        email: 'b@x.test',
        message: 'm',
        website: 'http://spam.test',
      } as any),
    ).resolves.toBeUndefined();
    expect(mailer.sendMail).not.toHaveBeenCalled();
  });

  it('заявка на вступ із заповненим honeypot: лист не йде', async () => {
    await expect(
      controller.sendMembershipRequest({
        region: 'Київ',
        phone: '380500000000',
        website: 'http://spam.test',
      } as any),
    ).resolves.toBeUndefined();
    expect(mailer.sendMail).not.toHaveBeenCalled();
  });

  it('заявка на вступ: регіон і телефон екрануються', async () => {
    await controller.sendMembershipRequest({
      region: '<i>Київ</i>',
      phone: '"><img src=x>',
    } as any);
    const html = mailer.sendMail.mock.calls[0][3];
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<i>');
  });

  it('згода з форми дописується в обидва листи з датою', async () => {
    await controller.sendMembershipRequest({
      region: 'Київ',
      phone: '380500000000',
      consent: true,
    } as any);
    await controller.sendContactForm({
      name: 'Іван',
      email: 'i@x.test',
      message: 'm',
      consent: true,
    } as any);
    const note =
      /Згода на обробку персональних даних: надана, \d{2}\.\d{2}\.\d{4}/;
    for (const [, , text, html] of mailer.sendMail.mock.calls) {
      expect(text).toMatch(note);
      expect(html).toMatch(note);
    }
    expect(mailer.sendMail).toHaveBeenCalledTimes(2);
  });

  it('без поля consent (старий фронт) лист іде без позначки про згоду', async () => {
    await controller.sendMembershipRequest({
      region: 'Київ',
      phone: '380500000000',
    } as any);
    const [, , text, html] = mailer.sendMail.mock.calls[0];
    expect(text).not.toContain('Згода');
    expect(html).not.toContain('Згода');
  });

  it.each([ContactFormDto, MembershipRequestDto])(
    '%p: consent необовʼязковий, але false не приймається',
    async (Dto: any) => {
      const errorsFor = async (body: object) =>
        (await validate(plainToInstance(Dto, body) as object)).filter(
          (e) => e.property === 'consent',
        );
      expect(await errorsFor({})).toHaveLength(0);
      expect(await errorsFor({ consent: true })).toHaveLength(0);
      expect(await errorsFor({ consent: false })).toHaveLength(1);
    },
  );
});
