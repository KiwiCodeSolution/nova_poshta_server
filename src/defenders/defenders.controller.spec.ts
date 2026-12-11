import { DefendersController } from './defenders.controller';

describe('DefendersController', () => {
  const controller = new DefendersController({} as any);

  it('створюється', () => {
    expect(controller).toBeDefined();
  });
});
