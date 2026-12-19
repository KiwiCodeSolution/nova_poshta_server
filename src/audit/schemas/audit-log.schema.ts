import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

// Записи старші за рік MongoDB видаляє сама
export const AUDIT_TTL_SECONDS = 365 * 24 * 60 * 60;

@Schema({
  collection: 'audit_logs',
  timestamps: { createdAt: true, updatedAt: false },
})
export class AuditLog {
  @Prop({ default: '' })
  username: string;

  @Prop({ required: true })
  action: string;

  // над чим дія: назва новини, ім'я файлу, логін… Паролі й тексти не пишемо
  @Prop({ default: '' })
  target: string;

  @Prop({ default: '' })
  ip: string;

  createdAt?: Date;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);

AuditLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: AUDIT_TTL_SECONDS },
);
