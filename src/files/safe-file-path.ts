import { NotFoundException } from '@nestjs/common';
import { join } from 'path';

// Лише ім'я файлу без шляху: інакше "..%2F" у URL веде за межі теки.
export function safeFilePath(dir: string, filename: string): string {
  const hasSeparator = filename?.includes('/') || filename?.includes('\\');
  const hasNullByte = filename?.includes(String.fromCharCode(0));
  if (!filename || filename.startsWith('.') || hasSeparator || hasNullByte) {
    throw new NotFoundException('Файл не знайдено');
  }
  return join(dir, filename);
}
