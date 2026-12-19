import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from 'src/auth/auth.guard';
import { ConfirmSubscriptionDto } from './dto/confirm_subscription.dto';
import { CreateSubscriptionDto } from './dto/create_subscription.dto';
import { UnsubscribeDto } from './dto/unsubscribe.dto';
import { UpdateSubscriptDto } from './dto/update_subscript.dto';
import { Throttle } from '@nestjs/throttler';
import { FormThrottlerGuard } from '../protection/form-throttler.guard';
import { TurnstileGuard } from '../protection/turnstile.guard';
import { LIMITS } from '../protection/limits';
import { SubscriptionsOpenGuard } from './subscriptions-open.guard';
import { SubscriptionService } from './subscriptions.service';
import { Audit } from '../audit/audit.decorator';

@Controller('subscription')
export class SubscriptionController {
  constructor(private subscriptionService: SubscriptionService) {}

  // Форма підписки з сайту прибрана; перед відкриттям додати віджет Turnstile у фронт
  @Post()
  @UseGuards(SubscriptionsOpenGuard, FormThrottlerGuard, TurnstileGuard)
  @Throttle({ default: LIMITS.subscription })
  async create(@Body() createSubscriptionDto: CreateSubscriptionDto) {
    return this.subscriptionService.createSubscription(createSubscriptionDto);
  }

  @Put()
  @Audit('subscription.update')
  @UseGuards(AuthGuard)
  async update(@Body() updateSubscriptionDto: UpdateSubscriptDto) {
    return this.subscriptionService.updateSubscription(updateSubscriptionDto);
  }

  @Post('confirm')
  @UseGuards(SubscriptionsOpenGuard, FormThrottlerGuard)
  @Throttle({ default: LIMITS.subscription })
  async confirm(@Body() dto: ConfirmSubscriptionDto) {
    return this.subscriptionService.confirmSubscription(dto);
  }

  // Відкритий завжди: наявні підписники мають могти відписатися
  @Get('unsubscribe')
  @UseGuards(FormThrottlerGuard)
  @Throttle({ default: LIMITS.subscription })
  async unsubscribe(@Query() dto: UnsubscribeDto) {
    return this.subscriptionService.unsubscribe(dto);
  }
}
