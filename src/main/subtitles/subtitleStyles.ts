import type { SubtitleStyle } from '../../shared/types';

export interface VideoSize { videoWidth: number; videoHeight: number }

export function assStyle(style: SubtitleStyle, size: VideoSize): string {
  const portrait = size.videoHeight > size.videoWidth;
  const scale = Math.max(0.65, Math.min(1.15, portrait ? size.videoWidth / 1080 : size.videoHeight / 1080));
  const fontSize = Math.round((style === 'minimal' ? 42 : style === 'classic' ? 48 : 62) * scale);
  const margin = Math.round(size.videoHeight * (portrait ? 0.2 : 0.09));
  const bold = style === 'minimal' ? 0 : 1;
  const primary = style === 'karaoke' || style === 'shorts' ? '&H0000D7FF' : '&H00FFFFFF';
  const outline = style === 'minimal' ? 2 : 4;
  return `Style: Default,Arial,${fontSize},${primary},&H00FFFFFF,&H00000000,&H80000000,${bold},0,0,0,100,100,0,0,1,${outline},1,2,40,40,${margin},1`;
}
