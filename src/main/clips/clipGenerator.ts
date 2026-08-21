import type { CancellationContext } from '../jobs/cancellation';
import { runFfmpeg } from '../ffmpeg/ffmpegRunner';
import type { VideoFit, VideoFormat } from '../../shared/types';
import { videoFilterArguments } from './videoFormat';

export async function cutClip(source: string, output: string, start: number, end: number, cancellation: CancellationContext, onProgress?: (progress: number) => void, format: VideoFormat = 'original', fit: VideoFit = 'blur'): Promise<void> {
  const duration = Math.max(0.1, end - start);
  await runFfmpeg([
    '-ss', start.toFixed(3), '-i', source, '-t', duration.toFixed(3),
    ...videoFilterArguments(format, fit), '-map', '0:a?', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-avoid_negative_ts', 'make_zero', output,
  ], cancellation, (seconds) => onProgress?.(Math.min(100, seconds / duration * 100)));
}
