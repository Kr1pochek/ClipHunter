import type { VideoInfo } from '../../shared/types';
import { sanitizeFilename } from '../filesystem/outputManager';

function timeToken(seconds: number): string {
  const value = Math.max(0, Math.round(seconds));
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const secs = value % 60;
  return [hours > 0 ? String(hours).padStart(2, '0') : undefined, String(minutes).padStart(2, '0'), String(secs).padStart(2, '0')].filter(Boolean).join('-');
}

export function makeClipBaseName(video: VideoInfo, index: number, start: number, end: number): string {
  return sanitizeFilename(`${video.title}_clip_${String(index + 1).padStart(2, '0')}_${timeToken(start)}_${timeToken(end)}`, 130);
}
