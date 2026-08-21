import type { TranscriptionLanguage, TranscriptionResult } from '../../shared/types';
import type { CancellationContext } from '../jobs/cancellation';

export interface TranscriptionOptions { language: TranscriptionLanguage; modelPath: string; outputDirectory: string }
export interface SpeechRecognitionProvider {
  transcribe(audioPath: string, options: TranscriptionOptions, cancellation: CancellationContext): Promise<TranscriptionResult>;
}
