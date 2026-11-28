import { NotFoundException } from '@nestjs/common';
import { join } from 'path';
import { safeFilePath } from './safe-file-path';

describe('safeFilePath', () => {
  const dir = join('srv', 'doc');

  it.each(['statut.pdf', 'zajava_na_vstup.pdf', 'Звіт 2026.pdf', 'a..b.pdf'])(
    'приймає звичайне ім’я %s',
    (name) => {
      expect(safeFilePath(dir, name)).toBe(join(dir, name));
    },
  );

  it.each([
    '',
    '.',
    '..',
    '.env',
    '../package.json',
    '../../etc/passwd',
    '..package.json',
    'sub/file.pdf',
    '/etc/passwd',
    'file.pdf/',
    'a\0.pdf',
  ])('відхиляє %j', (name) => {
    expect(() => safeFilePath(dir, name)).toThrow(NotFoundException);
  });
});
