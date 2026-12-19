import { Response } from 'express';
import { FilesController } from './files.controller';

// res, у якого sendFile одразу віддає помилку в колбек
const failingResponse = (headersSent: boolean) => {
  const res = {
    headersSent,
    status: jest.fn(),
    send: jest.fn(),
    sendFile: (_path: string, callback: (err: Error) => void) =>
      callback(new Error('Request aborted')),
  };
  res.status.mockReturnValue(res);
  return res;
};

describe('FilesController', () => {
  const controller = new FilesController();

  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it('відповідає 404, якщо файл не вдалось відправити', async () => {
    const res = failingResponse(false);

    await controller.getFile('statut.pdf', res as unknown as Response);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  // інакше ERR_HTTP_HEADERS_SENT у колбеку валить процес
  it('не пише другу відповідь, коли клієнт обірвав завантаження', async () => {
    const res = failingResponse(true);

    await controller.getFile('statut.pdf', res as unknown as Response);

    expect(res.status).not.toHaveBeenCalled();
    expect(res.send).not.toHaveBeenCalled();
  });
});
