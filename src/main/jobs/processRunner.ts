import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import type { CancellationContext } from './cancellation';
import { AppError } from '../errors';
import { log } from '../logger/logger';

export interface RunOptions {
  cancellation?: CancellationContext;
  cwd?: string;
  onStderr?: (chunk: string) => void;
  onStdout?: (chunk: string) => void;
  userError?: string;
}

export async function assertBinary(binary: string, label: string): Promise<void> {
  try { await access(binary); }
  catch { throw new AppError(`${label} не найден. Переустановите ClipHunter.`, `Missing binary: ${binary}`); }
}

export async function runProcess(binary: string, args: string[], options: RunOptions = {}): Promise<{ stdout: string; stderr: string }> {
  options.cancellation?.throwIfCancelled();
  return new Promise((resolve, reject) => {
    log('INFO', `Starting process ${binary}`, args.join(' '));
    const child = spawn(binary, args, { cwd: options.cwd, windowsHide: true, shell: false });
    options.cancellation?.add(child);
    let stdout = '';
    let stderr = '';
    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    child.stdout?.on('data', (chunk: string) => { stdout += chunk; options.onStdout?.(chunk); });
    child.stderr?.on('data', (chunk: string) => { stderr += chunk; options.onStderr?.(chunk); });
    child.on('error', (error) => {
      options.cancellation?.remove(child);
      reject(new AppError(options.userError ?? 'Не удалось запустить внешний процесс.', error.message));
    });
    child.on('close', (code) => {
      options.cancellation?.remove(child);
      if (options.cancellation?.isCancelled) { reject(new Error('Operation cancelled')); return; }
      if (code === 0) { log('INFO', `Process finished ${binary}`); resolve({ stdout, stderr }); }
      else {
        log('ERROR', `Process failed ${binary} (${code})`, stderr.slice(-4000));
        const diskFull = /no space left|not enough space|disk full|enospc/i.test(stderr);
        reject(new AppError(diskFull ? 'Недостаточно места на диске.' : options.userError ?? 'Внешний процесс завершился с ошибкой.', stderr.slice(-4000)));
      }
    });
  });
}
