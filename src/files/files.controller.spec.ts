import { FilesController } from './files.controller';

describe('FilesController', () => {
  const controller = new FilesController();

  it('створюється', () => {
    expect(controller).toBeDefined();
  });
});
