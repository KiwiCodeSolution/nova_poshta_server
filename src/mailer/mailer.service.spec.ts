import { MailerService } from './mailer.service';

describe('MailerService', () => {
  const transport = { sendMail: jest.fn() };
  const service = new MailerService(transport as any);

  beforeEach(() => jest.resetAllMocks());

  it('передає отримувача, тему, текст і html', async () => {
    transport.sendMail.mockResolvedValue(undefined);
    await service.sendMail('a@x.test', 'Тема', 'текст', '<p>html</p>');
    expect(transport.sendMail).toHaveBeenCalledWith({
      to: 'a@x.test',
      subject: 'Тема',
      text: 'текст',
      html: '<p>html</p>',
    });
  });

  it('збій пошти дає загальну помилку без деталей і адреси', async () => {
    transport.sendMail.mockRejectedValue(new Error('SMTP 535 for a@x.test'));
    const error = await service
      .sendMail('a@x.test', 's', 't', 'h')
      .catch((e) => e);
    expect(error.message).toBe('Не вдалося надіслати лист');
    expect(error.message).not.toContain('a@x.test');
  });
});
