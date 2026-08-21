import { getBinaryPath } from '../filesystem/paths';
import type { CancellationContext } from '../jobs/cancellation';
import { assertBinary, runProcess } from '../jobs/processRunner';

export interface VideoDimensions { width: number; height: number; duration: number }

export async function probeVideo(input: string, cancellation: CancellationContext): Promise<VideoDimensions> {
  const binary = getBinaryPath('ffprobe.exe');
  await assertBinary(binary, 'FFprobe');
  const { stdout } = await runProcess(binary, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', input], { cancellation, userError: 'Не удалось прочитать параметры видео.' });
  const raw = JSON.parse(stdout) as { streams?: Array<{ width?: number; height?: number }>; format?: { duration?: string } };
  return { width: raw.streams?.[0]?.width ?? 1920, height: raw.streams?.[0]?.height ?? 1080, duration: Number(raw.format?.duration ?? 0) };
}
