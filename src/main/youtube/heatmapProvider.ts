import type { HeatmapPoint } from '../../shared/types';

export interface HeatmapProvider { getHeatmap(videoId: string, url: string): Promise<HeatmapPoint[]> }

export interface YtDlpHeatmapPoint { start_time?: number; end_time?: number; value?: number }

export class YtDlpHeatmapProvider implements HeatmapProvider {
  constructor(private readonly rawHeatmap: YtDlpHeatmapPoint[] | undefined) {}
  async getHeatmap(_videoId: string, _url: string): Promise<HeatmapPoint[]> {
    const valid = (this.rawHeatmap ?? []).filter((point) =>
      Number.isFinite(point.start_time) && Number.isFinite(point.end_time) && Number.isFinite(point.value));
    if (!valid.length) return [];
    const values = valid.map((point) => Number(point.value));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min;
    return valid.map((point) => ({
      startTime: Math.max(0, Number(point.start_time)),
      endTime: Math.max(0, Number(point.end_time)),
      score: span > 0 ? (Number(point.value) - min) / span : Math.max(0, Math.min(1, Number(point.value))),
    }));
  }
}
