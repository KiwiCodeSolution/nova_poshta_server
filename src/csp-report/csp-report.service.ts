import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CspReport } from './csp-report.schema';
import { Violation } from './parse-report';

// Маршрут публічний: вигаданими адресами можна наплодити скільки завгодно ключів,
// тому після цієї межі лише рахуємо вже відомі
export const MAX_DOCUMENTS = 2000;
const LIST_LIMIT = 200;

@Injectable()
export class CspReportService {
  private readonly logger = new Logger(CspReportService.name);

  constructor(
    @InjectModel(CspReport.name) private reportModel: Model<CspReport>,
  ) {}

  async record(violations: Violation[]): Promise<void> {
    if (!violations.length) return;
    try {
      const canAdd = !(await this.isFull());
      const now = new Date();
      for (const violation of violations) {
        await this.reportModel.updateOne(
          violation,
          {
            $inc: { count: 1 },
            $set: { lastSeen: now },
            $setOnInsert: { firstSeen: now },
          },
          { upsert: canAdd },
        );
      }
    } catch (error) {
      // звіт браузера не вартий помилки 500
      this.logger.warn(`CSP-звіт не записано: ${error.message}`);
    }
  }

  private async isFull(): Promise<boolean> {
    return (await this.reportModel.estimatedDocumentCount()) >= MAX_DOCUMENTS;
  }

  // Групи «директива + джерело»; приклад сторінки — з найсвіжішого запису
  async list() {
    const groups = await this.reportModel.aggregate([
      { $sort: { lastSeen: -1 } },
      {
        $group: {
          _id: { directive: '$directive', blocked: '$blocked' },
          count: { $sum: '$count' },
          lastSeen: { $first: '$lastSeen' },
          page: { $first: '$page' },
        },
      },
      { $sort: { lastSeen: -1 } },
      { $limit: LIST_LIMIT },
    ]);
    return {
      // нові порушення вже не записуються, лічильники відомих ростуть далі
      limitReached: await this.isFull(),
      groups: groups.map(({ _id, count, lastSeen, page }) => ({
        ..._id,
        count,
        lastSeen,
        page,
      })),
    };
  }

  async clear(): Promise<{ deleted: number }> {
    const { deletedCount } = await this.reportModel.deleteMany({});
    return { deleted: deletedCount };
  }
}
