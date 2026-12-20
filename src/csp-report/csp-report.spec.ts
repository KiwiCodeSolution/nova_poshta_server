import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AuthGuard } from '../auth/auth.guard';
import { RootGuard } from '../auth/root.guard';
import { CspReportController } from './csp-report.controller';
import { CspReportService, MAX_DOCUMENTS } from './csp-report.service';
import { parseReports } from './parse-report';

const page = 'https://profspilka.org/uk/novyny?email=a@b.c#top';

describe('parseReports', () => {
  it('report-uri: лишає директиву, домен джерела і шлях сторінки', () => {
    expect(
      parseReports({
        'csp-report': {
          'violated-directive': 'script-src https:',
          'blocked-uri': 'https://evil.test/x.js?token=1',
          'document-uri': page,
        },
      }),
    ).toEqual([
      {
        directive: 'script-src',
        blocked: 'https://evil.test',
        page: '/uk/novyny',
      },
    ]);
  });

  it('Reporting API: inline лишається як є, чужі типи відкидаються', () => {
    const body = {
      effectiveDirective: 'style-src-elem',
      blockedURL: 'inline',
      documentURL: page,
    };
    expect(
      parseReports([
        { type: 'csp-violation', body },
        { type: 'deprecation', body },
      ]),
    ).toEqual([
      { directive: 'style-src-elem', blocked: 'inline', page: '/uk/novyny' },
    ]);
  });

  it('WebKit: один об’єкт без масиву теж приймається', () => {
    expect(
      parseReports({
        type: 'csp-violation',
        body: {
          effectiveDirective: 'connect-src',
          blockedURL: 'https://probe.test:443/x?secret=1',
          documentURL: page,
        },
      }),
    ).toEqual([
      {
        directive: 'connect-src',
        blocked: 'https://probe.test',
        page: '/uk/novyny',
      },
    ]);
  });

  it('сміття й чужі сайти не записуються', () => {
    const report = (over: object) => ({
      'csp-report': {
        'effective-directive': 'img-src',
        'blocked-uri': 'data',
        'document-uri': page,
        ...over,
      },
    });
    expect(parseReports(undefined)).toEqual([]);
    expect(parseReports('x')).toEqual([]);
    expect(
      parseReports(report({ 'document-uri': 'https://other.test/' })),
    ).toEqual([]);
    expect(parseReports(report({ 'effective-directive': 'made-up' }))).toEqual(
      [],
    );
  });
});

describe('CspReportService', () => {
  const model = {
    estimatedDocumentCount: jest.fn(),
    updateOne: jest.fn(),
    aggregate: jest.fn(),
  };
  const service = new CspReportService(model as any);
  const violation = { directive: 'img-src', blocked: 'data', page: '/uk' };

  beforeEach(() => jest.resetAllMocks());

  it('рахує повтори в одному документі, а не вставляє нові', async () => {
    model.estimatedDocumentCount.mockResolvedValue(0);
    await service.record([violation]);
    const [filter, update, options] = model.updateOne.mock.calls[0];
    expect(filter).toEqual(violation);
    expect(update.$inc).toEqual({ count: 1 });
    expect(Object.keys(update.$setOnInsert)).toEqual(['firstSeen']);
    expect(options).toEqual({ upsert: true });
  });

  it('після межі кількості нові ключі не створює', async () => {
    model.estimatedDocumentCount.mockResolvedValue(MAX_DOCUMENTS);
    await service.record([violation]);
    expect(model.updateOne.mock.calls[0][2]).toEqual({ upsert: false });
    // відомий ключ і далі отримує +1
    expect(model.updateOne.mock.calls[0][1].$inc).toEqual({ count: 1 });
  });

  it('список каже, чи досягнуто межі', async () => {
    model.aggregate.mockResolvedValue([]);
    model.estimatedDocumentCount.mockResolvedValue(MAX_DOCUMENTS);
    expect((await service.list()).limitReached).toBe(true);
    model.estimatedDocumentCount.mockResolvedValue(MAX_DOCUMENTS - 1);
    expect((await service.list()).limitReached).toBe(false);
  });
});

describe('CspReportController', () => {
  const guardsOf = (handler: object) =>
    Reflect.getMetadata(GUARDS_METADATA, handler);

  it('читати й очищати може лише root', () => {
    const { list, clear } = CspReportController.prototype;
    expect(guardsOf(list)).toEqual([AuthGuard, RootGuard]);
    expect(guardsOf(clear)).toEqual([AuthGuard, RootGuard]);
  });
});
