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
});
