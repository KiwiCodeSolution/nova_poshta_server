import { BadRequestException } from '@nestjs/common';
import { NewsController } from './news.controller';

describe('NewsController', () => {
  const service = { uploadImage: jest.fn(), delete: jest.fn() };
  const controller = new NewsController(service as any);

  beforeEach(() => jest.resetAllMocks());

  it('upload-image без файлу — 400', () => {
    expect(() => controller.uploadImage(undefined)).toThrow(
      BadRequestException,
    );
    expect(service.uploadImage).not.toHaveBeenCalled();
  });

  it('upload-image передає буфер файлу в сервіс', () => {
    const buffer = Buffer.from('x');
    service.uploadImage.mockReturnValue({ location: 'u' });
    expect(controller.uploadImage({ buffer } as any)).toEqual({
      location: 'u',
    });
    expect(service.uploadImage).toHaveBeenCalledWith(buffer);
  });

  it('delete записує автора з токена, а не з адреси', () => {
    const req = { user: { id: '1', username: 'olha', role: 'admin' as const } };
    controller.delete('slug', req);
    expect(service.delete).toHaveBeenCalledWith('slug', 'olha');
  });
});
