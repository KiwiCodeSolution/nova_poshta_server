import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuditFilterDto } from './dto/list-audit.dto';
import { AuditLog } from './schemas/audit-log.schema';
import { labelOf } from './audit-actions';
import { toCsv } from './audit-csv';

// Верхня межа одного вивантаження
export const EXPORT_LIMIT = 50000;

export type AuditEntry = Pick<
  AuditLog,
  'username' | 'action' | 'target' | 'ip'
>;

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectModel(AuditLog.name) private readonly model: Model<AuditLog>,
  ) {}

  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.model.create(entry);
    } catch (error) {
      this.logger.error(
        `Не записано в журнал (${entry.action}): ${error.message}`,
      );
    }
  }

  async list(filter: AuditFilterDto, page = 1, limit = 50) {
    const query = this.buildQuery(filter);
    const [items, total] = await Promise.all([
      this.model
        .find(query)
        .select('username action target ip createdAt')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.model.countDocuments(query),
    ]);
    return {
      items: items.map((item) => ({ ...item, label: labelOf(item.action) })),
      total,
      page,
      limit,
    };
  }

  async exportCsv(filter: AuditFilterDto): Promise<string> {
    const items = await this.model
      .find(this.buildQuery(filter))
      .select('username action target ip createdAt')
      .sort({ createdAt: -1 })
      .limit(EXPORT_LIMIT)
      .lean();
    return toCsv(items);
  }

  // Поля DTO вже перевірені як рядки, тож операторів MongoDB тут бути не може
  private buildQuery({ from, to, username }: AuditFilterDto) {
    const query: Record<string, unknown> = {};
    if (username) query.username = username;
    if (from || to) {
      query.createdAt = {
        ...(from && { $gte: new Date(from) }),
        ...(to && { $lte: new Date(to) }),
      };
    }
    return query;
  }
}
