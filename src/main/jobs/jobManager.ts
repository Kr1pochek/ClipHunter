import { access, copyFile, link, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { OutputClip, ProcessRequest, ProcessResult, ProcessingProgress } from '../../shared/types';
import { AppError } from '../errors';
import { createJobDirectory, removeJobDirectory } from '../filesystem/tempFiles';
import { ensureOutputDirectory, uniquePath } from '../filesystem/outputManager';
import { CancellationContext, CancellationError } from './cancellation';
import { downloadVideo } from '../youtube/downloader';
import { makeClipBaseName } from '../clips/clipNaming';
import { cutClip } from '../clips/clipGenerator';
import { extractAudio } from '../subtitles/audioExtractor';
import { getModelPath } from '../subtitles/modelManager';
import { WhisperCppProvider } from '../subtitles/WhisperCppProvider';
import { createSubtitleCues } from '../subtitles/subtitleGenerator';
import { generateSrt } from '../subtitles/srtGenerator';
import { generateAss } from '../subtitles/assGenerator';
import { probeVideo } from '../ffmpeg/ffprobe';
import { burnSubtitles } from '../subtitles/subtitleRenderer';
import { log } from '../logger/logger';
import { createEditProject } from '../clips/editProjectManager';

type ProgressListener = (progress: ProcessingProgress) => void;

export class JobManager {
  private active?: { id: string; cancellation: CancellationContext };
  get isBusy(): boolean { return Boolean(this.active); }

  cancel(jobId?: string): void {
    if (this.active && (!jobId || this.active.id === jobId)) {
      log('INFO', `Cancelling job ${this.active.id}`);
      this.active.cancellation.cancel();
    }
  }

  async process(request: ProcessRequest, emit: ProgressListener): Promise<ProcessResult> {
    if (this.active) throw new AppError('Уже идёт обработка видео.');
    const selected = request.clips.filter((clip) => clip.selected);
    if (!selected.length) throw new AppError('Выберите хотя бы один клип.');
    const id = randomUUID();
    const cancellation = new CancellationContext();
    this.active = { id, cancellation };
    const progress = (value: Omit<ProcessingProgress, 'jobId'>) => emit({ jobId: id, ...value });
    const outputs: OutputClip[] = [];
    let directory = '';
    let stagedModelPath: string | undefined;
    try {
      progress({ stage: 'preparing', message: 'Подготовка временных файлов…' });
      directory = await createJobDirectory(id);
      const outputDirectory = await ensureOutputDirectory(request.settings.outputDirectory);
      if (request.settings.subtitlesEnabled) {
        const modelPath = getModelPath(request.settings.whisperModel);
        try { await access(modelPath); }
        catch { throw new AppError('Модель Whisper не найдена. Скачайте её перед обработкой.'); }
        stagedModelPath = path.join(directory, 'whisper-model.bin');
        try { await link(modelPath, stagedModelPath); }
        catch { await copyFile(modelPath, stagedModelPath); }
      }
      progress({ stage: 'downloading', progress: 0, message: 'Загрузка исходного видео…' });
      const source = await downloadVideo(request.video.url, directory, cancellation, (percent) => progress({ stage: 'downloading', progress: percent, message: 'Загрузка исходного видео…' }));
      for (let index = 0; index < selected.length; index += 1) {
        cancellation.throwIfCancelled();
        const clip = selected[index];
        const common = { clipIndex: index + 1, totalClips: selected.length };
        const base = makeClipBaseName(request.video, index, clip.startTime, clip.endTime);
        const rawPath = path.join(directory, `${base}.mp4`);
        progress({ ...common, stage: 'cutting', progress: 0, message: `Нарезка клипа ${index + 1} из ${selected.length}…` });
        try {
          await cutClip(source, rawPath, clip.startTime, clip.endTime, cancellation, (percent) => progress({ ...common, stage: 'cutting', progress: percent, message: `Нарезка клипа ${index + 1} из ${selected.length}…` }), request.settings.videoFormat, request.settings.videoFit);
          if (!request.settings.subtitlesEnabled) {
            const finalPath = await uniquePath(outputDirectory, base, '.mp4');
            await copyFile(rawPath, finalPath);
            const dimensions = await probeVideo(rawPath, cancellation);
            const editProjectId = await createEditProject(rawPath, finalPath, dimensions.duration, '', [], request.settings.subtitleStyle, request.settings.subtitleMode);
            outputs.push({ path: finalPath, name: path.basename(finalPath), success: true, editProjectId });
            continue;
          }

          const wavPath = path.join(directory, `${base}.wav`);
          progress({ ...common, stage: 'extractingAudio', message: 'Извлечение аудио…' });
          await extractAudio(rawPath, wavPath, cancellation);
          progress({ ...common, stage: 'transcribing', message: 'Распознавание речи…' });
          const transcription = await new WhisperCppProvider().transcribe(wavPath, {
            language: request.settings.transcriptionLanguage,
            modelPath: stagedModelPath!, outputDirectory: directory,
          }, cancellation);
          progress({ ...common, stage: 'generatingSubtitles', message: 'Создание субтитров…' });
          const cues = createSubtitleCues(transcription, request.settings.subtitleMode, request.settings.wordsPerGroup);
          const dimensions = await probeVideo(rawPath, cancellation);
          const srt = generateSrt(cues);
          const ass = generateAss(cues, request.settings.subtitleMode, request.settings.subtitleStyle, { videoWidth: dimensions.width, videoHeight: dimensions.height });
          const tempSrt = path.join(directory, `${base}.srt`);
          const tempAss = path.join(directory, `${base}.ass`);
          await Promise.all([writeFile(tempSrt, srt, 'utf8'), writeFile(tempAss, ass, 'utf8')]);
          const finalPath = await uniquePath(outputDirectory, `${base}_subtitled`, '.mp4');
          progress({ ...common, stage: 'renderingSubtitles', progress: 0, message: 'Вшивание субтитров…' });
          await burnSubtitles(rawPath, tempAss, finalPath, cancellation, dimensions.duration, (percent) => progress({ ...common, stage: 'renderingSubtitles', progress: percent, message: 'Вшивание субтитров…' }));
          let subtitlePath: string | undefined;
          if (request.settings.keepSubtitleFiles) {
            subtitlePath = await uniquePath(outputDirectory, base, '.srt');
            const savedAss = await uniquePath(outputDirectory, base, '.ass');
            await Promise.all([copyFile(tempSrt, subtitlePath), copyFile(tempAss, savedAss)]);
          }
          const editProjectId = await createEditProject(rawPath, finalPath, dimensions.duration, srt, cues, request.settings.subtitleStyle, request.settings.subtitleMode);
          outputs.push({ path: finalPath, name: path.basename(finalPath), subtitlePath, success: true, editProjectId });
          await rm(wavPath, { force: true });
        } catch (error) {
          if (cancellation.isCancelled || error instanceof CancellationError || (error instanceof Error && error.message === 'Operation cancelled')) throw new CancellationError();
          log('ERROR', `Clip ${index + 1} failed`, error);
          if (request.settings.subtitlesEnabled && error instanceof AppError && error.userMessage.includes('не удалось обнаружить речь')) {
            const fallbackPath = await uniquePath(outputDirectory, base, '.mp4');
            await copyFile(rawPath, fallbackPath);
            const dimensions = await probeVideo(rawPath, cancellation);
            const editProjectId = await createEditProject(rawPath, fallbackPath, dimensions.duration, '', [], request.settings.subtitleStyle, request.settings.subtitleMode);
            outputs.push({ path: fallbackPath, name: path.basename(fallbackPath), success: true, editProjectId, error: 'Речь не обнаружена — клип создан без субтитров.' });
          } else outputs.push({ path: '', name: base, success: false, error: error instanceof AppError ? error.userMessage : 'Не удалось создать клип.' });
        }
      }
      progress({ stage: 'completed', progress: 100, message: `Готово: создано ${outputs.filter((item) => item.success).length} клипов.` });
      return { jobId: id, outputs, cancelled: false };
    } catch (error) {
      if (cancellation.isCancelled || error instanceof CancellationError || (error instanceof Error && error.message === 'Operation cancelled')) {
        progress({ stage: 'cancelled', message: 'Операция отменена.' });
        return { jobId: id, outputs, cancelled: true };
      }
      progress({ stage: 'error', message: error instanceof AppError ? error.userMessage : 'Ошибка обработки.' });
      throw error;
    } finally {
      if (directory && request.settings.deleteTemporaryFiles) await removeJobDirectory(id).catch((error) => log('WARN', 'Could not remove job directory', error));
      this.active = undefined;
    }
  }
}
