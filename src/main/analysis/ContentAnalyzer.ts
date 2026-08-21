import { access, copyFile, link, rm } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AnalysisProgress, AppSettings, HeatmapPoint, MomentCandidate, MomentSignal, VideoInfo } from '../../shared/types';
import { CancellationContext } from '../jobs/cancellation';
import { createJobDirectory, removeJobDirectory } from '../filesystem/tempFiles';
import { getModelPath } from '../subtitles/modelManager';
import { runFfmpeg } from '../ffmpeg/ffmpegRunner';
import { WhisperCppProvider } from '../subtitles/WhisperCppProvider';
import { log } from '../logger/logger';
import { downloadAnalysisProxy } from './analysisProxy';
import { analyzeAudio } from './audioAnalyzer';
import { analyzeScenes } from './sceneAnalyzer';
import { analyzeSpeech } from './speechAnalyzer';
import { calculateMoments } from './scoreCalculator';

type ProgressListener = (progress: AnalysisProgress) => void;

export interface ContentAnalysisResult { signals: MomentSignal[]; candidates: MomentCandidate[] }

export class ContentAnalyzer {
  async analyze(video: VideoInfo, heatmap: HeatmapPoint[], settings: AppSettings, emit: ProgressListener): Promise<ContentAnalysisResult> {
    const jobId = `analysis-${randomUUID()}`;
    const cancellation = new CancellationContext();
    const directory = await createJobDirectory(jobId);
    try {
      emit({ stage: 'downloadingProxy', message: 'Подготовка видео для анализа содержимого…', progress: 0 });
      const proxy = await downloadAnalysisProxy(video.url, directory, cancellation, (progress) => emit({ stage: 'downloadingProxy', message: 'Загрузка облегчённой копии видео…', progress }));
      emit({ stage: 'audio', message: 'Анализ громкости и аудиоэнергии…' });
      const audioPromise = analyzeAudio(proxy, cancellation);
      emit({ stage: 'scene', message: 'Анализ смен сцен…' });
      const scenePromise = analyzeScenes(proxy, video.duration, cancellation);
      const [audioSignals, sceneSignals] = await Promise.all([audioPromise, scenePromise]);
      const baseSignals = [...audioSignals, ...sceneSignals];
      const preliminary = calculateMoments(video.duration, heatmap, baseSignals, settings, Math.min(10, settings.clipCount * 2));
      const speechSignals = await this.analyzeSpeechSamples(proxy, preliminary, directory, settings, cancellation, emit);
      const signals = [...baseSignals, ...speechSignals];
      emit({ stage: 'scoring', message: 'Объединение сигналов и выбор лучших моментов…' });
      return { signals, candidates: calculateMoments(video.duration, heatmap, signals, settings) };
    } finally {
      await removeJobDirectory(jobId).catch((error) => log('WARN', 'Could not cleanup content analysis directory', error));
    }
  }

  private async analyzeSpeechSamples(proxy: string, candidates: MomentCandidate[], directory: string, settings: AppSettings, cancellation: CancellationContext, emit: ProgressListener): Promise<MomentSignal[]> {
    const model = getModelPath(settings.whisperModel);
    try { await access(model); } catch { log('INFO', 'Content speech analysis skipped: Whisper model is not installed'); return []; }
    const staged = path.join(directory, 'analysis-model.bin');
    try { await link(model, staged); } catch { await copyFile(model, staged); }
    const output: MomentSignal[] = [];
    for (let index = 0; index < candidates.length; index += 1) {
      cancellation.throwIfCancelled();
      const candidate = candidates[index];
      const start = Math.max(0, candidate.peakTime - 22.5);
      const duration = Math.min(45, Math.max(1, candidate.endTime + 10 - start));
      const wav = path.join(directory, `speech-${index}.wav`);
      emit({ stage: 'speech', message: `Анализ речи: фрагмент ${index + 1} из ${candidates.length}…`, progress: index / Math.max(1, candidates.length) * 100 });
      try {
        await runFfmpeg(['-ss', start.toFixed(3), '-i', proxy, '-t', duration.toFixed(3), '-vn', '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav], cancellation);
        const result = await new WhisperCppProvider().transcribe(wav, { language: settings.transcriptionLanguage, modelPath: staged, outputDirectory: directory }, cancellation);
        output.push(...analyzeSpeech(result, start, settings.contentType));
      } catch (error) { log('WARN', `Speech sample ${index + 1} analysis failed; continuing with other signals`, error); }
      finally { await rm(wav, { force: true }); }
    }
    return output;
  }
}
