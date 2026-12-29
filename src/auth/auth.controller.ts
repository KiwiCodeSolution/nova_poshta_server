import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { LoginThrottlerGuard } from '../protection/login-throttler.guard';
import { LIMITS } from '../protection/limits';
import { AuthService } from './auth.service';
import { SignInDto } from './dto/signin.dto';
import { AuthGuard, AuthUser } from './auth.guard';
import { ChangePasswordDto } from './dto/change_password.dto';
import { UsersService } from '../users/users.service';
import { PasswordThrottlerGuard } from '../protection/password-throttler.guard';
import { Audit } from '../audit/audit.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private usersService: UsersService,
  ) {}

  @HttpCode(HttpStatus.OK)
  @Post('login')
  @Audit('auth.login')
  @UseGuards(LoginThrottlerGuard)
  @Throttle({ default: LIMITS.login })
  signIn(@Body() signInDto: SignInDto) {
    return this.authService.signIn(signInDto.username, signInDto.password);
  }

  // будь-який адмін міняє власний пароль; чужі — лише root через /user
  @HttpCode(HttpStatus.NO_CONTENT)
  @Put('password')
  @Audit('user.password')
  @UseGuards(AuthGuard, PasswordThrottlerGuard)
  @Throttle({ default: LIMITS.password })
  changePassword(
    @Request() req: { user: AuthUser },
    @Body() dto: ChangePasswordDto,
  ) {
    return this.usersService.changeOwnPassword(
      req.user.id,
      dto.currentPassword,
      dto.newPassword,
    );
  }

  @Get('authorized')
  @UseGuards(AuthGuard)
  getProfile() {
    return { message: ' your profile authorized!' };
  }
}
