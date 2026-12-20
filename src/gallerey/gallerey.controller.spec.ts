import { GallereyController } from './gallerey.controller';

describe('GallereyController', () => {
  it('delete записує автора з токена, а не з адреси', () => {
    const service = { delete: jest.fn() };
    const controller = new GallereyController(service as any);
    const req = { user: { id: '1', username: 'olha', role: 'admin' as const } };
    controller.delete('slug', req);
    expect(service.delete).toHaveBeenCalledWith('slug', 'olha');
  });
});
