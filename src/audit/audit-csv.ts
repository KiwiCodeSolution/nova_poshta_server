import { labelOf } from './audit-actions';
import type { AuditLog } from './schemas/audit-log.schema';

const HEADER = ['Дата і час (Київ)', 'Користувач', 'Дія', 'Об’єкт', 'IP'];

// Логін невдалого входу вводить сторонній: значення, що починається з = + - @,
// Excel виконав би як формулу
function cell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

const kyivTime = (date?: Date) =>
  date
    ? new Date(date).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' })
    : '';

// «;» і BOM — щоб Excel з українськими налаштуваннями відкрив файл одразу
export function toCsv(items: AuditLog[]): string {
  const rows = items.map((item) => [
    kyivTime(item.createdAt),
    item.username,
    labelOf(item.action),
    item.target,
    item.ip,
  ]);
  return `\uFEFF${[HEADER, ...rows]
    .map((row) => row.map(cell).join(';'))
    .join('\r\n')}`;
}
