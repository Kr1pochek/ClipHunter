import type { VideoFit, VideoFormat } from '../../shared/types';

export interface VideoTarget { width: number; height: number }

export function getVideoTarget(format: VideoFormat): VideoTarget | undefined {
  if (format === 'vertical') return { width: 1080, height: 1920 };
  if (format === 'portrait') return { width: 1080, height: 1350 };
  if (format === 'square') return { width: 1080, height: 1080 };
  if (format === 'landscape') return { width: 1920, height: 1080 };
  return undefined;
}

export function videoFilterArguments(format: VideoFormat, fit: VideoFit): string[] {
  const target = getVideoTarget(format);
  if (!target) return ['-map', '0:v:0'];
  const { width, height } = target;
  if (fit === 'crop') return [
    '-vf', `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1`,
    '-map', '0:v:0',
  ];
  return [
    '-filter_complex',
    `[0:v]split=2[bg][fg];[bg]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},gblur=sigma=24:steps=2[background];[fg]scale=${width}:${height}:force_original_aspect_ratio=decrease[foreground];[background][foreground]overlay=(W-w)/2:(H-h)/2:shortest=1,setsar=1[v]`,
    '-map', '[v]',
  ];
}
