import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Audit } from '../audit/audit.decorator';
import { FormThrottlerGuard } from '../protection/form-throttler.guard';
import { LIMITS } from '../protection/limits';
import { TurnstileGuard } from '../protection/turnstile.guard';
import { UsersService } from '../users/users.service';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password_reset.dto';
import { PasswordResetService } from './password-reset.service';

// Публічні маршрути: пароль ще невідомий
@Controller('auth')
export class PasswordResetController {
  constructor(
    private readonly passwordReset: PasswordResetService,
    private readonly usersService: UsersService,
  ) {}

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('forgot-password')
  @UseGuards(FormThrottlerGuard, TurnstileGuard)
  @Throttle({ default: LIMITS.forgotPassword })
  forgot(@Body() dto: ForgotPasswordDto): void {
    this.passwordReset.request(dto.email);
  }

  @HttpCode(HttpStatus.OK)
  @Post('reset-password')
  @Audit('user.password_reset')
  @UseGuards(FormThrottlerGuard)
  @Throttle({ default: LIMITS.resetPassword })
  reset(@Body() dto: ResetPasswordDto) {
    return this.usersService.resetPassword(dto.token, dto.newPassword);
  }
}
