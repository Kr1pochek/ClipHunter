import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { app } from 'electron';

let logPath: string | undefined;

export async function initLogger(): Promise<void> {
  const directory = app.getPath('userData');
  await mkdir(directory, { recursive: true });
  logPath = path.join(directory, 'cliphunter.log');
}

export function log(level: 'INFO' | 'WARN' | 'ERROR', message: string, detail?: unknown): void {
  const suffix = detail instanceof Error ? `${detail.name}: ${detail.message}\n${detail.stack ?? ''}` : detail ? String(detail) : '';
  const line = `[${new Date().toISOString()}] [${level}] ${message}${suffix ? ` | ${suffix}` : ''}\n`;
  if (logPath) void appendFile(logPath, line, 'utf8').catch(() => undefined);
  if (!app.isPackaged) console[level === 'ERROR' ? 'error' : level === 'WARN' ? 'warn' : 'info'](line.trim());
}
