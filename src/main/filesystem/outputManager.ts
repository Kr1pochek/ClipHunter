import { access, constants, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { app } from 'electron';
import { AppError } from '../errors';

export async function ensureOutputDirectory(configured?: string): Promise<string> {
  const directory = configured || path.join(app.getPath('videos'), 'ClipHunter');
  try {
    await mkdir(directory, { recursive: true });
    await access(directory, constants.W_OK);
    return directory;
  } catch (error) {
    throw new AppError('Нет доступа к папке сохранения.', String(error));
  }
}

export function sanitizeFilename(value: string, maxLength = 90): string {
  const cleaned = value.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '').replace(/[. ]+$/g, '').replace(/\s+/g, ' ').trim();
  return (cleaned || 'Video').slice(0, maxLength).trim();
}

export async function uniquePath(directory: string, base: string, extension: string): Promise<string> {
  let candidate = path.join(directory, `${base}${extension}`);
  for (let counter = 2; ; counter += 1) {
    try { await access(candidate); candidate = path.join(directory, `${base}_${counter}${extension}`); }
    catch { return candidate; }
  }
}
