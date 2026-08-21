import { readdir } from 'node:fs/promises';
import path from 'node:path';
import type { CancellationContext } from '../jobs/cancellation';
import { getBinaryPath } from '../filesystem/paths';
import { assertBinary, runProcess } from '../jobs/processRunner';
import { AppError } from '../errors';

export async function downloadAnalysisProxy(url: string, directory: string, cancellation: CancellationContext, onProgress: (progress: number) => void): Promise<string> {
  const ytDlp = getBinaryPath('yt-dlp.exe');
  const deno = getBinaryPath('deno.exe');
  await Promise.all([assertBinary(ytDlp, 'yt-dlp'), assertBinary(deno, 'JavaScript runtime')]);
  await runProcess(ytDlp, [
    '--js-runtimes', `deno:${deno}`, '--no-playlist', '--newline',
    '--progress-template', 'download:%(progress._percent_str)s',
    '-f', 'wv*[height<=360]+wa/w[height<=360]/w', '--merge-output-format', 'mp4',
    '-o', path.join(directory, 'analysis-proxy.%(ext)s'), url,
  ], {
    cancellation, userError: 'Не удалось скачать прокси для анализа содержимого.',
    onStdout: (chunk) => {
      for (const match of chunk.matchAll(/download:\s*([\d.]+)%/g)) onProgress(Math.max(0, Math.min(100, Number(match[1]))));
    },
  });
  const file = (await readdir(directory)).find((name) => /^analysis-proxy\.[^.]+$/i.test(name));
  if (!file) throw new AppError('Не удалось подготовить видео для анализа содержимого.');
  return path.join(directory, file);
}
