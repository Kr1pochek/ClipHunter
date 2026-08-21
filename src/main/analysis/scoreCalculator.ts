import type { AppSettings, HeatmapPoint, MomentCandidate, MomentSignal } from '../../shared/types';
import { CONTENT_WITH_HEATMAP_WEIGHT, HEATMAP_WEIGHT, MIN_PEAK_DISTANCE_SECONDS } from '../../shared/constants';
import { getContentPreset } from './presets';

interface ScoredWindow extends MomentCandidate { rawIndex: number }

function overlapAverage(start: number, end: number, signals: Array<{ startTime: number; endTime: number; score: number }>): number | undefined {
  let weighted = 0;
  let weight = 0;
  for (const signal of signals) {
    const overlap = Math.max(0, Math.min(end, signal.endTime) - Math.max(start, signal.startTime));
    if (overlap <= 0) continue;
    weighted += signal.score * overlap;
    weight += overlap;
  }
  return weight > 0 ? weighted / weight : undefined;
}

function presetRange(preset: AppSettings['clipLengthPreset']): [number, number] {
  if (preset === 'short') return [15, 30];
  if (preset === 'long') return [60, 90];
  return [30, 60];
}

function defaultBoundaries(peak: number, duration: number, settings: AppSettings): [number, number] {
  const [minimum, maximum] = presetRange(settings.clipLengthPreset);
  let before = settings.contextBefore;
  let after = settings.contextAfter;
  const desired = Math.max(minimum, Math.min(maximum, before + after));
  const ratio = before + after > 0 ? before / (before + after) : 0.43;
  before = desired * ratio;
  after = desired - before;
  let start = Math.max(0, peak - before);
  let end = Math.min(duration, peak + after);
  const missing = Math.min(minimum, duration) - (end - start);
  if (missing > 0) {
    const addLeft = Math.min(start, missing);
    start -= addLeft;
    end = Math.min(duration, end + missing - addLeft);
  }
  return [start, end];
}

function refinedBoundaries(peak: number, duration: number, settings: AppSettings, signals: MomentSignal[]): [number, number] {
  const [minimum, maximum] = presetRange(settings.clipLengthPreset);
  const episode = signals
    .filter((signal) => (signal.source === 'speech' || signal.source === 'semantic') && signal.startTime <= peak + 12 && signal.endTime >= peak - 12)
    .sort((a, b) => b.score - a.score)[0];
  if (!episode) return defaultBoundaries(peak, duration, settings);
  let start = Math.max(0, episode.startTime - 2);
  let end = Math.min(duration, episode.endTime + 2);
  if (end - start > maximum) { start = Math.max(0, peak - maximum * 0.45); end = Math.min(duration, start + maximum); }
  if (end - start < minimum) {
    const missing = minimum - (end - start);
    start = Math.max(0, start - missing * 0.45);
    end = Math.min(duration, end + missing * 0.55);
    if (end - start < minimum) start = Math.max(0, end - minimum);
  }
  return [start, end];
}

export function calculateMoments(duration: number, heatmap: HeatmapPoint[], signals: MomentSignal[], settings: AppSettings, limit: number = settings.clipCount): MomentCandidate[] {
  const windowSize = 5;
  const preset = getContentPreset(settings.contentType);
  const bySource = {
    audio: signals.filter((signal) => signal.source === 'audio'), scene: signals.filter((signal) => signal.source === 'scene'),
    speech: signals.filter((signal) => signal.source === 'speech'), semantic: signals.filter((signal) => signal.source === 'semantic'),
  };
  const windows: ScoredWindow[] = [];
  for (let start = 0, rawIndex = 0; start < duration; start += windowSize, rawIndex += 1) {
    const end = Math.min(duration, start + windowSize);
    const audioScore = overlapAverage(start, end, bySource.audio);
    const sceneScore = overlapAverage(start, end, bySource.scene);
    const speechScore = overlapAverage(start, end, bySource.speech);
    const semanticScore = overlapAverage(start, end, bySource.semantic);
    const parts = [
      [audioScore, preset.audioWeight], [sceneScore, preset.sceneWeight],
      [speechScore, preset.speechWeight], [semanticScore, preset.semanticWeight],
    ] as const;
    const availableWeight = parts.reduce((sum, [score, weight]) => sum + (score === undefined ? 0 : weight), 0);
    const contentScore = availableWeight > 0 ? parts.reduce((sum, [score, weight]) => sum + (score ?? 0) * weight, 0) / availableWeight : 0;
    const heatmapScore = overlapAverage(start, end, heatmap);
    const finalScore = heatmapScore === undefined ? contentScore : heatmapScore * HEATMAP_WEIGHT + contentScore * CONTENT_WITH_HEATMAP_WEIGHT;
    windows.push({ rawIndex, startTime: start, endTime: end, peakTime: (start + end) / 2, heatmapScore, audioScore, sceneScore, speechScore, semanticScore, contentScore, finalScore });
  }
  const smoothed = windows.map((window, index) => ({
    ...window,
    finalScore: (windows[index - 1]?.finalScore ?? window.finalScore) * 0.2 + window.finalScore * 0.6 + (windows[index + 1]?.finalScore ?? window.finalScore) * 0.2,
  }));
  const local = smoothed.filter((window, index) => window.finalScore >= (smoothed[index - 1]?.finalScore ?? -1) && window.finalScore >= (smoothed[index + 1]?.finalScore ?? -1));
  const ranked = [...local, ...smoothed.filter((window) => !local.includes(window))].sort((a, b) => b.finalScore - a.finalScore);
  const selected: MomentCandidate[] = [];
  for (const window of ranked) {
    if (selected.some((candidate) => Math.abs(candidate.peakTime - window.peakTime) < MIN_PEAK_DISTANCE_SECONDS)) continue;
    const [start, end] = refinedBoundaries(window.peakTime, duration, settings, signals);
    if (selected.some((candidate) => start < candidate.endTime && end > candidate.startTime)) continue;
    selected.push({ ...window, startTime: Math.round(start * 10) / 10, endTime: Math.round(end * 10) / 10 });
    if (selected.length >= limit) break;
  }
  return selected.sort((a, b) => b.finalScore - a.finalScore);
}
