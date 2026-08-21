import type { CancellationContext } from '../jobs/cancellation';
import { assertBinary, runProcess } from '../jobs/processRunner';
import { getBinaryPath } from '../filesystem/paths';

export async function runFfmpeg(args: string[], cancellation: CancellationContext, onProgress?: (seconds: number) => void): Promise<void> {
  const binary = getBinaryPath('ffmpeg.exe');
  await assertBinary(binary, 'FFmpeg');
  await runProcess(binary, ['-hide_banner', '-y', ...args], {
    cancellation, userError: 'Ошибка FFmpeg.',
    onStderr: (chunk) => {
      const matches = [...chunk.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
      const match = matches.at(-1);
      if (match) onProgress?.(Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]));
    },
  });
}
