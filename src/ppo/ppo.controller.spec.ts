import { PpoController } from './ppo.controller';

describe('PpoController', () => {
  const controller = new PpoController({} as any);

  it('створюється', () => {
    expect(controller).toBeDefined();
  });
});
