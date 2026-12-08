import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthUser } from './auth.guard';

// Ставити після AuthGuard: роль уже прочитана з БД
@Injectable()
export class RootGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user: AuthUser | undefined = context.switchToHttp().getRequest().user;
    if (user?.role !== 'root') {
      throw new ForbiddenException();
    }
    return true;
  }
}
