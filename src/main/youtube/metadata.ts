import type { HeatmapPoint, VideoInfo } from '../../shared/types';
import { getBinaryPath } from '../filesystem/paths';
import { AppError } from '../errors';
import { assertBinary, runProcess } from '../jobs/processRunner';
import { validateYouTubeUrl } from './youtubeValidator';
import { YtDlpHeatmapProvider, type YtDlpHeatmapPoint } from './heatmapProvider';

interface YtDlpInfo {
  id?: string; title?: string; channel?: string; uploader?: string; duration?: number;
  thumbnail?: string; webpage_url?: string; heatmap?: YtDlpHeatmapPoint[];
}

export async function getVideoMetadata(input: string): Promise<{ video: VideoInfo; heatmap: HeatmapPoint[] }> {
  const url = validateYouTubeUrl(input);
  const binary = getBinaryPath('yt-dlp.exe');
  const deno = getBinaryPath('deno.exe');
  await assertBinary(binary, 'yt-dlp');
  await assertBinary(deno, 'JavaScript runtime');
  const { stdout } = await runProcess(binary, ['--js-runtimes', `deno:${deno}`, '--dump-single-json', '--no-playlist', '--skip-download', '--no-warnings', url], { userError: 'Видео недоступно или не удалось получить информацию.' });
  let raw: YtDlpInfo;
  try { raw = JSON.parse(stdout) as YtDlpInfo; }
  catch { throw new AppError('Не удалось прочитать информацию о видео.', 'Invalid yt-dlp JSON'); }
  if (!raw.id || !raw.title || !Number.isFinite(raw.duration)) throw new AppError('Видео недоступно или содержит неполные данные.');
  const video: VideoInfo = {
    id: raw.id, title: raw.title, channel: raw.channel ?? raw.uploader,
    duration: Number(raw.duration), thumbnail: raw.thumbnail, url: raw.webpage_url ?? url,
  };
  const heatmap = await new YtDlpHeatmapProvider(raw.heatmap).getHeatmap(video.id, video.url);
  return { video, heatmap };
}
