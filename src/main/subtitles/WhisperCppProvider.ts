import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { TranscribedWord, TranscriptionResult, TranscriptionSegment } from '../../shared/types';
import { AppError } from '../errors';
import { getBinaryPath } from '../filesystem/paths';
import type { CancellationContext } from '../jobs/cancellation';
import { assertBinary, runProcess } from '../jobs/processRunner';
import type { SpeechRecognitionProvider, TranscriptionOptions } from './SpeechRecognitionProvider';

interface WhisperTime { from?: string; to?: string }
interface WhisperToken { text?: string; word?: string; timestamps?: WhisperTime; p?: number; probability?: number }
interface WhisperSegment { text?: string; timestamps?: WhisperTime; tokens?: WhisperToken[] }
interface WhisperJson { result?: { language?: string }; transcription?: WhisperSegment[]; segments?: WhisperSegment[] }

function isNonSpeechLabel(text: string): boolean {
  return /^\[(?:музыка|music|аплодисменты|applause|смех|laughter|шум|noise|тишина|silence)\]$/i.test(text.trim());
}

function parseTimestamp(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const match = value.match(/(\d+):(\d+):(\d+)[,.](\d+)/);
  if (!match) return undefined;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(`0.${match[4]}`);
}

export function parseWords(tokens: WhisperToken[] | undefined): TranscribedWord[] {
  const words: Array<TranscribedWord & { confidenceSum?: number; confidenceCount: number }> = [];
  for (const token of tokens ?? []) {
    const rawText = token.text ?? token.word ?? '';
    const text = rawText.trim();
    const start = parseTimestamp(token.timestamps?.from);
    const end = parseTimestamp(token.timestamps?.to);
    if (!text || /^\[\[.*\]\]$/.test(text) || /^<\|.*\|>$/.test(text) || start === undefined || end === undefined || end <= start) continue;
    const confidence = token.p ?? token.probability;
    const punctuation = /^[,.;:!?…%)\]}]+$/.test(text);
    const contraction = /^['’](?:s|t|re|ve|ll|d|m)$/i.test(text);
    const startsWord = /^\s/.test(rawText) && !punctuation && !contraction;
    const current = words.at(-1);
    if (!current || startsWord) {
      words.push({ text, start, end, confidence, confidenceSum: confidence, confidenceCount: confidence === undefined ? 0 : 1 });
    } else {
      current.text += text;
      current.end = Math.max(current.end, end);
      if (confidence !== undefined) { current.confidenceSum = (current.confidenceSum ?? 0) + confidence; current.confidenceCount += 1; }
      current.confidence = current.confidenceCount ? (current.confidenceSum ?? 0) / current.confidenceCount : undefined;
    }
  }
  return words.map(({ confidenceSum: _sum, confidenceCount: _count, ...word }) => word).filter((word) => !isNonSpeechLabel(word.text));
}

function parseWhisperJson(raw: WhisperJson): TranscriptionResult {
  const input = raw.transcription ?? raw.segments ?? [];
  const segments: TranscriptionSegment[] = input.flatMap((segment) => {
    const text = (segment.text ?? '').trim();
    const start = parseTimestamp(segment.timestamps?.from);
    const end = parseTimestamp(segment.timestamps?.to);
    const words = parseWords(segment.tokens);
    const actualStart = start ?? words[0]?.start;
    const actualEnd = end ?? words.at(-1)?.end;
    if (!text || isNonSpeechLabel(text) || actualStart === undefined || actualEnd === undefined) return [];
    return [{ text, start: actualStart, end: actualEnd, words }];
  });
  return { language: raw.result?.language, duration: segments.at(-1)?.end ?? 0, segments };
}

export class WhisperCppProvider implements SpeechRecognitionProvider {
  async transcribe(audioPath: string, options: TranscriptionOptions, cancellation: CancellationContext): Promise<TranscriptionResult> {
    const binary = getBinaryPath('whisper.exe');
    await assertBinary(binary, 'Whisper');
    const prefix = path.join(options.outputDirectory, `transcription-${Date.now()}`);
    const language = options.language === 'auto' ? 'auto' : options.language;
    await runProcess(binary, [
      '--model', options.modelPath, '--file', audioPath, '--language', language,
      '--output-json-full', '--output-file', prefix, '--split-on-word', '--max-len', '48', '--suppress-nst', '--no-prints',
    ], { cancellation, userError: 'Не удалось распознать речь.' });
    let content: string;
    try { content = await readFile(`${prefix}.json`, 'utf8'); }
    catch { throw new AppError('Whisper не создал результат распознавания.'); }
    try {
      const result = parseWhisperJson(JSON.parse(content) as WhisperJson);
      if (!result.segments.length) throw new AppError('В этом фрагменте не удалось обнаружить речь.');
      return result;
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError('Не удалось прочитать результат распознавания.', String(error));
    }
  }
}
