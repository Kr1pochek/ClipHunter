import type { CancellationContext } from '../jobs/cancellation';
import { runFfmpeg } from '../ffmpeg/ffmpegRunner';

function filterPath(file: string): string { return file.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'"); }

export async function burnSubtitles(input: string, assPath: string, output: string, cancellation: CancellationContext, duration: number, onProgress?: (progress: number) => void): Promise<void> {
  await runFfmpeg([
    '-i', input, '-vf', `ass='${filterPath(assPath)}'`, '-map', '0:v:0', '-map', '0:a?',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-c:a', 'copy', '-movflags', '+faststart', output,
  ], cancellation, (seconds) => onProgress?.(Math.min(100, seconds / Math.max(0.1, duration) * 100)));
}
