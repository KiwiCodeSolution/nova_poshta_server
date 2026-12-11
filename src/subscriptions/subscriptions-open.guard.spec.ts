import { NotFoundException } from '@nestjs/common';
import { SubscriptionsOpenGuard } from './subscriptions-open.guard';

describe('SubscriptionsOpenGuard', () => {
  it('поки підписка закрита, відповідає 404', () => {
    expect(() => new SubscriptionsOpenGuard().canActivate()).toThrow(
      NotFoundException,
    );
  });
});
