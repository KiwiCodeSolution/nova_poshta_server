import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { FormThrottlerGuard } from './form-throttler.guard';
import { TurnstileGuard } from './turnstile.guard';
import { TurnstileService } from './turnstile.service';

// Єдиний ThrottlerModule: ліміти задають самі ендпоінти (@Throttle, див. limits.ts).
// Глобального обмеження на весь API немає навмисно.
@Module({
  imports: [
    ConfigModule,
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 100 }]),
  ],
  providers: [TurnstileService, TurnstileGuard, FormThrottlerGuard],
  exports: [
    ThrottlerModule,
    TurnstileService,
    TurnstileGuard,
    FormThrottlerGuard,
  ],
})
export class ProtectionModule {}
