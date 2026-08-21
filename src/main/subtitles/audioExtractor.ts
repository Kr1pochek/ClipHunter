import type { CancellationContext } from '../jobs/cancellation';
import { runFfmpeg } from '../ffmpeg/ffmpegRunner';

export async function extractAudio(clip: string, wav: string, cancellation: CancellationContext): Promise<void> {
  await runFfmpeg(['-i', clip, '-vn', '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav], cancellation);
}
