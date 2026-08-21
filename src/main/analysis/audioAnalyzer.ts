import type { MomentSignal } from '../../shared/types';
import { getBinaryPath } from '../filesystem/paths';
import type { CancellationContext } from '../jobs/cancellation';
import { assertBinary, runProcess } from '../jobs/processRunner';

interface LoudnessPoint { time: number; db: number }

function percentile(values: number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * fraction)))] ?? -60;
}

function parseLoudness(output: string): LoudnessPoint[] {
  const lines = output.split(/\r?\n/);
  const points: LoudnessPoint[] = [];
  let time: number | undefined;
  for (const line of lines) {
    const timeMatch = line.match(/pts_time:([\d.]+)/);
    if (timeMatch) time = Number(timeMatch[1]);
    const valueMatch = line.match(/lavfi\.astats\.Overall\.RMS_level=(-?[\d.]+)/);
    if (valueMatch && time !== undefined) points.push({ time, db: Number(valueMatch[1]) });
  }
  return points.filter((point) => Number.isFinite(point.time) && Number.isFinite(point.db));
}

export async function analyzeAudio(input: string, cancellation: CancellationContext): Promise<MomentSignal[]> {
  const ffmpeg = getBinaryPath('ffmpeg.exe');
  await assertBinary(ffmpeg, 'FFmpeg');
  const { stderr } = await runProcess(ffmpeg, [
    '-hide_banner', '-nostats', '-i', input, '-vn',
    '-af', 'asetnsamples=n=16000:p=0,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level',
    '-f', 'null', '-',
  ], { cancellation, userError: 'Не удалось проанализировать аудио.' });
  const points = parseLoudness(stderr);
  if (!points.length) return [];
  const floor = percentile(points.map((point) => point.db), 0.1);
  const ceiling = percentile(points.map((point) => point.db), 0.95);
  const span = Math.max(6, ceiling - floor);
  return points.map((point, index) => {
    const energy = Math.max(0, Math.min(1, (point.db - floor) / span));
    const previous = points[Math.max(0, index - 3)]?.db ?? point.db;
    const rise = Math.max(0, Math.min(1, (point.db - previous) / 12));
    return { startTime: point.time, endTime: point.time + 1, score: energy * 0.75 + rise * 0.25, source: 'audio' };
  });
}
