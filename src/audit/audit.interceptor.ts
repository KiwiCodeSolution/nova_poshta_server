import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { AUDIT_ACTION } from './audit.decorator';
import { AuditService } from './audit.service';

const text = (value: unknown, max = 200): string =>
  typeof value === 'string' ? value.slice(0, max) : '';

// Лише назви й ідентифікатори: тіло запиту і відповідь цілком у журнал не потрапляють
function targetOf(action: string, req: any, result: any): string {
  if (action.startsWith('auth.')) return '';
  const name = text(
    result?.title ||
      result?.fileName ||
      result?.username ||
      result?.name ||
      result?.region_name ||
      req.body?.title ||
      req.body?.username ||
      req.params?.slug ||
      req.params?.id,
  );
  // для облікових записів важливо, ЩО саме змінили (без значень)
  if (action === 'user.update') {
    const fields = Object.keys(req.body || {}).join(', ');
    return text(`${name} [${fields}]`);
  }
  return name;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const action = this.reflector.get<string>(
      AUDIT_ACTION,
      context.getHandler(),
    );
    if (!action) return next.handle();

    const req = context.switchToHttp().getRequest();
    const write = (name: string, result?: unknown) =>
      // без await: журнал не затримує і не ламає саму дію
      void this.auditService.record({
        action: name,
        username: text(req.user?.username ?? req.body?.username, 100),
        target: targetOf(name, req, result),
        ip: text(req.ip, 60),
      });

    return next.handle().pipe(
      tap({
        next: (result) => write(action, result),
        error: (error) => {
          if (
            action === 'auth.login' &&
            error instanceof UnauthorizedException
          ) {
            write('auth.login_failed');
          }
        },
      }),
    );
  }
}
