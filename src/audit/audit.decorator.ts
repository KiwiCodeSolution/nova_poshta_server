import { SetMetadata } from '@nestjs/common';

export const AUDIT_ACTION = 'audit:action';

// Позначає дію адміна, яку треба записати в журнал
export const Audit = (action: string) => SetMetadata(AUDIT_ACTION, action);
