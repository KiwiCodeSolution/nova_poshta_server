import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { LoginThrottlerGuard } from '../protection/login-throttler.guard';
import { LIMITS } from '../protection/limits';
import { AuthService } from './auth.service';
import { SignInDto } from './dto/signin.dto';
import { AuthGuard } from './auth.guard';
import { Audit } from '../audit/audit.decorator';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @HttpCode(HttpStatus.OK)
  @Post('login')
  @Audit('auth.login')
  @UseGuards(LoginThrottlerGuard)
  @Throttle({ default: LIMITS.login })
  signIn(@Body() signInDto: SignInDto) {
    return this.authService.signIn(signInDto.username, signInDto.password);
  }

  @Get('authorized')
  @UseGuards(AuthGuard)
  getProfile() {
    return { message: ' your profile authorized!' };
  }
}
