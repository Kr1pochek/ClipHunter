import type { MomentSignal } from '../../shared/types';
import { getBinaryPath } from '../filesystem/paths';
import type { CancellationContext } from '../jobs/cancellation';
import { assertBinary, runProcess } from '../jobs/processRunner';

export async function analyzeScenes(input: string, duration: number, cancellation: CancellationContext): Promise<MomentSignal[]> {
  const ffmpeg = getBinaryPath('ffmpeg.exe');
  await assertBinary(ffmpeg, 'FFmpeg');
  const { stderr } = await runProcess(ffmpeg, [
    '-hide_banner', '-nostats', '-i', input, '-an',
    '-vf', "select='gt(scene,0.22)',showinfo", '-fps_mode', 'vfr', '-f', 'null', '-',
  ], { cancellation, userError: 'Не удалось проанализировать смены сцен.' });
  const changes = [...stderr.matchAll(/pts_time:([\d.]+)/g)].map((match) => Number(match[1])).filter(Number.isFinite);
  const windowSize = 10;
  const counts = new Map<number, number>();
  for (const time of changes) { const index = Math.floor(time / windowSize); counts.set(index, (counts.get(index) ?? 0) + 1); }
  const maximum = Math.max(1, ...counts.values());
  const signals: MomentSignal[] = [];
  for (let start = 0; start < duration; start += windowSize) {
    const count = counts.get(Math.floor(start / windowSize)) ?? 0;
    signals.push({ startTime: start, endTime: Math.min(duration, start + windowSize), score: Math.min(1, count / Math.max(3, maximum * 0.75)), source: 'scene' });
  }
  return signals;
}
