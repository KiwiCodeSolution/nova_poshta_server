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
import { SubscriptionsOpenGuard } from './subscriptions-open.guard';
import { SubscriptionService } from './subscriptions.service';

@Controller('subscription')
export class SubscriptionController {
  constructor(private subscriptionService: SubscriptionService) {}

  @Post()
  @UseGuards(SubscriptionsOpenGuard)
  async create(@Body() createSubscriptionDto: CreateSubscriptionDto) {
    return this.subscriptionService.createSubscription(createSubscriptionDto);
  }

  @Put()
  @UseGuards(AuthGuard)
  async update(@Body() updateSubscriptionDto: UpdateSubscriptDto) {
    return this.subscriptionService.updateSubscription(updateSubscriptionDto);
  }

  @Post('confirm')
  @UseGuards(SubscriptionsOpenGuard)
  async confirm(@Body() dto: ConfirmSubscriptionDto) {
    return this.subscriptionService.confirmSubscription(dto);
  }

  // Відкритий завжди: наявні підписники мають могти відписатися
  @Get('unsubscribe')
  async unsubscribe(@Query() dto: UnsubscribeDto) {
    return this.subscriptionService.unsubscribe(dto);
  }
}
