import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';

// Форму підписки прибрано з сайту після ребрендингу. Щоб відновити — поставити true
// (і перед тим додати ліміт запитів та CAPTCHA на POST /subscription).
const SUBSCRIPTIONS_OPEN: boolean = false;

@Injectable()
export class SubscriptionsOpenGuard implements CanActivate {
  canActivate(): boolean {
    if (!SUBSCRIPTIONS_OPEN) throw new NotFoundException();
    return true;
  }
}
