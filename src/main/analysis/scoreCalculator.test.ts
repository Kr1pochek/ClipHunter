import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../shared/constants';
import { calculateMoments } from './scoreCalculator';

describe('content score calculator', () => {
  const audio = Array.from({ length: 600 }, (_, index) => ({ startTime: index, endTime: index + 1, score: (Math.sin(index / 17) + 1) / 2, source: 'audio' as const }));
  const scenes = Array.from({ length: 60 }, (_, index) => ({ startTime: index * 10, endTime: index * 10 + 10, score: index % 7 === 0 ? 1 : 0.2, source: 'scene' as const }));

  it('returns TOP-5 without heatmap from measured content signals', () => {
    const result = calculateMoments(600, [], [...audio, ...scenes], DEFAULT_SETTINGS);
    expect(result).toHaveLength(5);
    expect(result.every((candidate) => candidate.heatmapScore === undefined)).toBe(true);
  });

  it('keeps selected moments separated and inside video bounds', () => {
    const result = calculateMoments(600, [], [...audio, ...scenes], { ...DEFAULT_SETTINGS, clipCount: 10 });
    expect(result).toHaveLength(10);
    for (const candidate of result) {
      expect(candidate.startTime).toBeGreaterThanOrEqual(0);
      expect(candidate.endTime).toBeLessThanOrEqual(600);
    }
    for (let left = 0; left < result.length; left += 1) for (let right = left + 1; right < result.length; right += 1) {
      expect(result[left].startTime < result[right].endTime && result[left].endTime > result[right].startTime).toBe(false);
    }
  });
});
