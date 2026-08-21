import type { SubtitleMode, TranscribedWord, TranscriptionResult, TranscriptionSegment } from '../../shared/types';

export interface SubtitleCue { start: number; end: number; text: string; words?: TranscribedWord[] }

function groupWords(words: TranscribedWord[], size: number): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  let group: TranscribedWord[] = [];
  const flush = () => {
    if (!group.length) return;
    cues.push({ start: group[0].start, end: group.at(-1)?.end ?? group[0].end, text: group.map((word) => word.text).join(' '), words: group });
    group = [];
  };
  for (const word of words) {
    const previous = group.at(-1);
    if (previous && (word.start - previous.end > 0.55 || word.end - group[0].start > 3.2)) flush();
    group.push(word);
    if (group.length >= size || (group.length >= 2 && /[.!?…]$/.test(word.text))) flush();
  }
  flush();
  return cues;
}

export function createSubtitleCues(result: TranscriptionResult, mode: SubtitleMode, wordsPerGroup: number): SubtitleCue[] {
  if (mode === 'classic') return result.segments.map((segment) => ({ start: segment.start, end: segment.end, text: segment.text, words: segment.words }));
  const realWords = result.segments.flatMap((segment) => segment.words);
  if (realWords.length) return groupWords(realWords, Math.max(2, Math.min(5, wordsPerGroup)));
  return result.segments.map((segment: TranscriptionSegment) => ({ start: segment.start, end: segment.end, text: segment.text }));
}
