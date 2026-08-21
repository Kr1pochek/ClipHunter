import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { AppError } from '../errors';
import { getBinaryPath } from '../filesystem/paths';
import type { CancellationContext } from '../jobs/cancellation';
import { assertBinary, runProcess } from '../jobs/processRunner';

export async function downloadVideo(url: string, directory: string, cancellation: CancellationContext, onProgress: (value: number) => void): Promise<string> {
  const binary = getBinaryPath('yt-dlp.exe');
  const deno = getBinaryPath('deno.exe');
  await assertBinary(binary, 'yt-dlp');
  await assertBinary(deno, 'JavaScript runtime');
  const template = path.join(directory, 'source.%(ext)s');
  await runProcess(binary, [
    '--js-runtimes', `deno:${deno}`, '--no-playlist', '--newline', '--progress-template', 'download:%(progress._percent_str)s',
    '-f', 'bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080][ext=mp4]/bv*[height<=1080]+ba/b[height<=1080]', '--merge-output-format', 'mp4',
    '-o', template, url,
  ], {
    cancellation, userError: 'Не удалось скачать видео.',
    onStdout: (chunk) => {
      for (const match of chunk.matchAll(/download:\s*([\d.]+)%/g)) onProgress(Math.max(0, Math.min(100, Number(match[1]))));
    },
  });
  const files = await readdir(directory);
  const source = files.find((file) => /^source\.[^.]+$/i.test(file));
  if (!source) throw new AppError('Не удалось найти скачанное видео.');
  return path.join(directory, source);
}
