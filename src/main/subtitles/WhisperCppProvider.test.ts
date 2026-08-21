import { describe, expect, it } from 'vitest';
import { parseWords } from './WhisperCppProvider';

describe('Whisper token reconstruction', () => {
  it('joins Cyrillic BPE pieces and punctuation into real words', () => {
    const words = parseWords([
      { text: '[[_BEG_]]', timestamps: { from: '00:00:00,000', to: '00:00:00,000' } },
      { text: ' По', timestamps: { from: '00:00:00,030', to: '00:00:00,150' }, p: 0.9 },
      { text: 'этому', timestamps: { from: '00:00:00,150', to: '00:00:00,430' }, p: 0.8 },
      { text: ' чуть', timestamps: { from: '00:00:00,520', to: '00:00:00,750' } },
      { text: '-', timestamps: { from: '00:00:00,750', to: '00:00:00,810' } },
      { text: 'ч', timestamps: { from: '00:00:00,810', to: '00:00:00,870' } },
      { text: 'уть', timestamps: { from: '00:00:00,870', to: '00:00:01,070' } },
      { text: ',', timestamps: { from: '00:00:01,070', to: '00:00:01,100' } },
    ]);
    expect(words.map((word) => word.text)).toEqual(['Поэтому', 'чуть-чуть,']);
    expect(words[0]).toMatchObject({ start: 0.03, end: 0.43 });
    expect(words[0].confidence).toBeCloseTo(0.85);
    expect(words[1]).toMatchObject({ start: 0.52, end: 1.1 });
  });

  it('keeps English contractions attached', () => {
    expect(parseWords([
      { text: ' I', timestamps: { from: '00:00:00,100', to: '00:00:00,200' } },
      { text: " 'm", timestamps: { from: '00:00:00,200', to: '00:00:00,300' } },
      { text: ' ready', timestamps: { from: '00:00:00,300', to: '00:00:00,600' } },
    ]).map((word) => word.text)).toEqual(["I'm", 'ready']);
  });

  it('drops common non-speech captions', () => {
    expect(parseWords([
      { text: ' [', timestamps: { from: '00:00:00,100', to: '00:00:00,200' } },
      { text: 'Музыка', timestamps: { from: '00:00:00,200', to: '00:00:01,000' } },
      { text: ']', timestamps: { from: '00:00:01,000', to: '00:00:01,100' } },
    ])).toEqual([]);
  });
});
