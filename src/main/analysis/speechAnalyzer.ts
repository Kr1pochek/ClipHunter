import type { ContentType, MomentSignal, TranscriptionResult, TranscriptionSegment } from '../../shared/types';
import { getContentPreset } from './presets';

interface Episode { start: number; end: number; segments: TranscriptionSegment[] }

function episodes(result: TranscriptionResult): Episode[] {
  const output: Episode[] = [];
  for (const segment of result.segments) {
    const current = output.at(-1);
    if (!current || segment.start - current.end > 1.2 || segment.end - current.start > 20) output.push({ start: segment.start, end: segment.end, segments: [segment] });
    else { current.end = segment.end; current.segments.push(segment); }
  }
  return output;
}

export function analyzeSpeech(result: TranscriptionResult, offset: number, contentType: ContentType): MomentSignal[] {
  const preset = getContentPreset(contentType);
  const output: MomentSignal[] = [];
  for (const episode of episodes(result)) {
    const text = episode.segments.map((segment) => segment.text).join(' ').trim();
    const normalized = text.toLocaleLowerCase();
    const words = episode.segments.flatMap((segment) => segment.words);
    const duration = Math.max(0.5, episode.end - episode.start);
    const density = Math.min(1, words.length / duration / 3.2);
    const punctuation = Math.min(1, (text.match(/[!?]/g)?.length ?? 0) / 2);
    const repeated = new Set(normalized.split(/\s+/)).size < normalized.split(/\s+/).length * 0.72 ? 0.5 : 0;
    const speechScore = Math.min(1, density * 0.65 + punctuation * 0.25 + repeated * 0.10);
    const keywordHits = preset.semanticKeywords.filter((keyword) => normalized.includes(keyword)).length;
    const concise = text.length >= 18 && text.length <= 180 ? 0.25 : 0.08;
    const semanticScore = Math.min(1, concise + Math.min(0.55, keywordHits * 0.18) + punctuation * 0.2);
    const startTime = offset + episode.start;
    const endTime = offset + episode.end;
    output.push({ startTime, endTime, score: speechScore, source: 'speech' });
    output.push({ startTime, endTime, score: semanticScore, source: 'semantic' });
  }
  return output;
}
