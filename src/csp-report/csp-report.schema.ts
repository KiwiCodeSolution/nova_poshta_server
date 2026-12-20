import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

// Порушення, якого не бачили 30 днів, MongoDB видаляє сама
export const CSP_REPORT_TTL_SECONDS = 30 * 24 * 60 * 60;

// Один документ на директиву + джерело + сторінку, а не на кожен звіт
@Schema({ collection: 'csp_reports', versionKey: false })
export class CspReport {
  @Prop({ required: true })
  directive: string;

  @Prop({ required: true })
  blocked: string;

  @Prop({ required: true })
  page: string;

  @Prop({ default: 0 })
  count: number;

  @Prop()
  firstSeen: Date;

  @Prop()
  lastSeen: Date;
}

export const CspReportSchema = SchemaFactory.createForClass(CspReport);

CspReportSchema.index({ directive: 1, blocked: 1, page: 1 }, { unique: true });
CspReportSchema.index(
  { lastSeen: 1 },
  { expireAfterSeconds: CSP_REPORT_TTL_SECONDS },
);
