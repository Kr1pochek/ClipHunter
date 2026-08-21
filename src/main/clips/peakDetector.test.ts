import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../shared/constants';
import { detectPeaks } from './peakDetector';

describe('detectPeaks', () => {
  it('turns adjacent strong points into one candidate', () => {
    const points = [
      { startTime: 0, endTime: 10, score: 0.1 }, { startTime: 10, endTime: 20, score: 0.9 },
      { startTime: 20, endTime: 30, score: 1 }, { startTime: 30, endTime: 40, score: 0.92 },
      { startTime: 40, endTime: 50, score: 0.1 },
    ];
    expect(detectPeaks(points, 100, DEFAULT_SETTINGS)).toHaveLength(1);
  });

  it('keeps boundaries inside the video', () => {
    const result = detectPeaks([{ startTime: 0, endTime: 5, score: 1 }], 20, DEFAULT_SETTINGS);
    expect(result[0].startTime).toBe(0);
    expect(result[0].endTime).toBeLessThanOrEqual(20);
  });
});
