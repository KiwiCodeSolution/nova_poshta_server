import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CspReportController } from './csp-report.controller';
import { CspReport, CspReportSchema } from './csp-report.schema';
import { CspReportService } from './csp-report.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CspReport.name, schema: CspReportSchema },
    ]),
  ],
  controllers: [CspReportController],
  providers: [CspReportService],
})
export class CspReportModule {}
