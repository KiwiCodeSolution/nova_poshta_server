import {
  Controller,
  Get,
  Header,
  Query,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { AuthGuard } from 'src/auth/auth.guard';
import { RootGuard } from 'src/auth/root.guard';
import { Audit } from './audit.decorator';
import { AuditService } from './audit.service';
import { AuditFilterDto, ListAuditDto } from './dto/list-audit.dto';

const queryPipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});

// Журнал дій — лише root
@UseGuards(AuthGuard, RootGuard)
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  list(@Query(queryPipe) { page, limit, ...filter }: ListAuditDto) {
    return this.auditService.list(filter, page, limit);
  }

  @Get('export')
  @Audit('audit.export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="audit-log.csv"')
  export(@Query(queryPipe) filter: AuditFilterDto) {
    return this.auditService.exportCsv(filter);
  }
}
