import { toCsv } from './audit-csv';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  const chain: any = {
    select: () => chain,
    sort: () => chain,
    skip: jest.fn(() => chain),
    limit: () => chain,
    lean: () => Promise.resolve([]),
  };
  const model = {
    create: jest.fn(),
    find: jest.fn(() => chain),
    countDocuments: jest.fn().mockResolvedValue(0),
  };
  const service = new AuditService(model as any);

  beforeEach(() => jest.clearAllMocks());

  it('фільтр за датами й користувачем, сторінка', async () => {
    await service.list(
      { from: '2026-12-01T00:00:00Z', username: 'anna' },
      3,
      20,
    );
    expect(model.find).toHaveBeenCalledWith({
      username: 'anna',
      createdAt: { $gte: new Date('2026-12-01T00:00:00Z') },
    });
    expect(chain.skip).toHaveBeenCalledWith(40);
  });

  it('збій запису не ламає дію', async () => {
    model.create.mockRejectedValue(new Error('db down'));
    await expect(
      service.record({ action: 'a', username: '', target: '', ip: '' }),
    ).resolves.toBeUndefined();
  });
});

describe('toCsv', () => {
  it('київський час, лапки, захист від формул Excel', () => {
    const csv = toCsv([
      {
        username: '=HYPERLINK("http://evil")',
        action: 'auth.login_failed',
        target: 'Назва "в лапках"; з крапкою з комою',
        ip: '1.2.3.4',
        createdAt: new Date('2026-12-19T22:30:00Z'),
      },
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const row = csv.split('\r\n')[1];
    expect(row).toContain('Невдала спроба входу');
    expect(row).toContain('20.12.2026');
    expect(row).toContain('00:30');
    expect(row).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(row).toContain('"Назва ""в лапках""; з крапкою з комою"');
  });
});
