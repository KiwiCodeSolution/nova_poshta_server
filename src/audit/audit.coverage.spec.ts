import { RequestMethod } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { AuthGuard } from '../auth/auth.guard';
import { AuthController } from '../auth/auth.controller';
import { PasswordResetController } from '../auth/password-reset.controller';
import { RootGuard } from '../auth/root.guard';
import { ContactsController } from '../contacts/contacts.controller';
import { CspReportController } from '../csp-report/csp-report.controller';
import { DefendersController } from '../defenders/defenders.controller';
import { FilesController } from '../files/files.controller';
import { GallereyController } from '../gallerey/gallerey.controller';
import { NewsController } from '../news/news.controller';
import { PpoController } from '../ppo/ppo.controller';
import { SubscriptionController } from '../subscriptions/subscriptions.controller';
import { UserController } from '../users/users.controller';
import { AUDIT_LABELS } from './audit-actions';
import { AUDIT_ACTION } from './audit.decorator';
import { AuditController } from './audit.controller';

const guardsOf = (target: object): unknown[] =>
  Reflect.getMetadata(GUARDS_METADATA, target) || [];

describe('журнал дій: покриття', () => {
  const controllers = [
    ContactsController,
    CspReportController,
    DefendersController,
    FilesController,
    GallereyController,
    NewsController,
    PpoController,
    SubscriptionController,
    UserController,
  ];

  it('кожна дія адміна, що щось змінює, позначена для журналу', () => {
    const missing: string[] = [];
    for (const controller of controllers) {
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = controller.prototype[name];
        const method = Reflect.getMetadata(METHOD_METADATA, handler);
        if (method === undefined || method === RequestMethod.GET) continue;
        const guards = [...guardsOf(controller), ...guardsOf(handler)];
        // завантаження картинки з редактора пишеться разом зі збереженням новини
        if (!guards.includes(AuthGuard) || name === 'uploadImage') continue;
        if (!Reflect.getMetadata(AUDIT_ACTION, handler)) {
          missing.push(`${controller.name}.${name}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('кожна позначена дія має українську назву', () => {
    const used = [
      ...controllers,
      AuthController,
      PasswordResetController,
      AuditController,
    ].flatMap((controller) =>
      Object.getOwnPropertyNames(controller.prototype)
        .map((name) =>
          Reflect.getMetadata(AUDIT_ACTION, controller.prototype[name]),
        )
        .filter(Boolean),
    );
    expect(used.filter((action) => !AUDIT_LABELS[action])).toEqual([]);
  });

  it('вхід записується', () => {
    expect(
      Reflect.getMetadata(AUDIT_ACTION, AuthController.prototype.signIn),
    ).toBe('auth.login');
  });

  it('журнал бачить лише root', () => {
    expect(guardsOf(AuditController)).toEqual([AuthGuard, RootGuard]);
  });
});
