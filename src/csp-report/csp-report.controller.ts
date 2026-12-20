import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from 'src/auth/auth.guard';
import { RootGuard } from 'src/auth/root.guard';
import { Audit } from '../audit/audit.decorator';
import { FormThrottlerGuard } from '../protection/form-throttler.guard';
import { LIMITS } from '../protection/limits';
import { CspReportService } from './csp-report.service';
import { parseReports } from './parse-report';

@Controller('csp-report')
export class CspReportController {
  constructor(private readonly cspReportService: CspReportService) {}

  // Публічний: звіти шле браузер відвідувача. Тіло — чужий формат, тому без DTO,
  // parseReports бере з нього лише три перевірені рядки
  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(FormThrottlerGuard)
  @Throttle({ default: LIMITS.cspReport })
  async report(@Body() body: unknown): Promise<void> {
    await this.cspReportService.record(parseReports(body));
  }

  @Get()
  @UseGuards(AuthGuard, RootGuard)
  list() {
    return this.cspReportService.list();
  }

  @Delete()
  @Audit('csp.clear')
  @UseGuards(AuthGuard, RootGuard)
  clear() {
    return this.cspReportService.clear();
  }
}
