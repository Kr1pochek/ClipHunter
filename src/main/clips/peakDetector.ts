import type { AppSettings, ClipCandidate, HeatmapPoint } from '../../shared/types';
import { MIN_PEAK_DISTANCE_SECONDS } from '../../shared/constants';

interface Peak { time: number; score: number }

function smooth(points: HeatmapPoint[]): number[] {
  return points.map((point, index) => {
    const previous = points[index - 1]?.score ?? point.score;
    const next = points[index + 1]?.score ?? point.score;
    return previous * 0.2 + point.score * 0.6 + next * 0.2;
  });
}

function localMaxima(points: HeatmapPoint[]): Peak[] {
  if (!points.length) return [];
  const values = smooth(points);
  const peaks: Peak[] = [];
  let index = 0;
  while (index < values.length) {
    let plateauEnd = index;
    while (plateauEnd + 1 < values.length && Math.abs(values[plateauEnd + 1] - values[index]) < 0.0001) plateauEnd += 1;
    const left = index > 0 ? values[index - 1] : -Infinity;
    const right = plateauEnd + 1 < values.length ? values[plateauEnd + 1] : -Infinity;
    if (values[index] >= left && values[plateauEnd] >= right) {
      let strongest = index;
      for (let cursor = index + 1; cursor <= plateauEnd; cursor += 1) if (points[cursor].score > points[strongest].score) strongest = cursor;
      peaks.push({ time: (points[strongest].startTime + points[strongest].endTime) / 2, score: Math.max(values[strongest], points[strongest].score) });
    }
    index = plateauEnd + 1;
  }
  return peaks;
}

function presetRange(preset: AppSettings['clipLengthPreset']): [number, number] {
  if (preset === 'short') return [15, 30];
  if (preset === 'long') return [60, 90];
  return [30, 60];
}

function boundaries(peak: number, duration: number, settings: AppSettings): [number, number] {
  const [minimum, maximum] = presetRange(settings.clipLengthPreset);
  let before = settings.contextBefore;
  let after = settings.contextAfter;
  const current = before + after;
  if (current < minimum) { const extra = minimum - current; before += extra * 0.43; after += extra * 0.57; }
  if (before + after > maximum) { const ratio = maximum / (before + after); before *= ratio; after *= ratio; }
  let start = Math.max(0, peak - before);
  let end = Math.min(duration, peak + after);
  const missing = Math.min(minimum, duration) - (end - start);
  if (missing > 0) {
    const addLeft = Math.min(start, missing);
    start -= addLeft;
    end = Math.min(duration, end + missing - addLeft);
  }
  return [Math.round(start * 10) / 10, Math.round(end * 10) / 10];
}

export function detectPeaks(points: HeatmapPoint[], duration: number, settings: AppSettings): ClipCandidate[] {
  const sorted = [...points].sort((a, b) => a.startTime - b.startTime);
  const ranked = localMaxima(sorted).sort((a, b) => b.score - a.score);
  const chosen: ClipCandidate[] = [];
  for (const peak of ranked) {
    if (chosen.some((item) => Math.abs(item.peakTime - peak.time) < MIN_PEAK_DISTANCE_SECONDS)) continue;
    const [startTime, endTime] = boundaries(peak.time, duration, settings);
    if (chosen.some((item) => startTime < item.endTime && endTime > item.startTime)) continue;
    chosen.push({ id: `clip-${chosen.length + 1}-${Math.round(peak.time)}`, peakTime: peak.time, startTime, endTime, score: Math.max(0, Math.min(1, peak.score)), selected: true });
    if (chosen.length >= settings.clipCount) break;
  }
  return chosen.sort((a, b) => b.score - a.score).map((item, index) => ({ ...item, id: `clip-${index + 1}-${Math.round(item.peakTime)}` }));
}
