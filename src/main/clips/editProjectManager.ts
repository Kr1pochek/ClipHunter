import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ClipEditData, ClipEditRequest, OutputClip, SubtitleMode, SubtitleStyle } from '../../shared/types';
import type { SubtitleCue } from '../subtitles/subtitleGenerator';
import { getEditProjectsDirectory } from '../filesystem/paths';
import { AppError } from '../errors';
import { probeVideo } from '../ffmpeg/ffprobe';
import { CancellationContext } from '../jobs/cancellation';
import { cutClip } from './clipGenerator';
import { generateAss } from '../subtitles/assGenerator';
import { burnSubtitles } from '../subtitles/subtitleRenderer';
import { uniquePath } from '../filesystem/outputManager';

interface EditProjectFile {
  id: string;
  sourcePath: string;
  outputPath: string;
  duration: number;
  subtitleText: string;
  originalSubtitleText: string;
  cues: SubtitleCue[];
  subtitleStyle: SubtitleStyle;
  subtitleMode: SubtitleMode;
}

function projectDirectory(id: string): string { return path.join(getEditProjectsDirectory(), id); }
function metadataPath(id: string): string { return path.join(projectDirectory(id), 'project.json'); }

async function loadProject(id: string): Promise<EditProjectFile> {
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw new AppError('Некорректный идентификатор проекта клипа.');
  try { return JSON.parse(await readFile(metadataPath(id), 'utf8')) as EditProjectFile; }
  catch { throw new AppError('Данные редактирования клипа не найдены. Возможно, они были удалены.'); }
}

export async function createEditProject(source: string, outputPath: string, duration: number, subtitleText: string, cues: SubtitleCue[], subtitleStyle: SubtitleStyle, subtitleMode: SubtitleMode): Promise<string> {
  const id = randomUUID();
  const directory = projectDirectory(id);
  await mkdir(directory, { recursive: true });
  const sourcePath = path.join(directory, 'source.mp4');
  await copyFile(source, sourcePath);
  const project: EditProjectFile = { id, sourcePath, outputPath, duration, subtitleText, originalSubtitleText: subtitleText, cues, subtitleStyle, subtitleMode };
  await writeFile(metadataPath(id), JSON.stringify(project), 'utf8');
  return id;
}

export async function getClipEditData(id: string): Promise<ClipEditData> {
  const project = await loadProject(id);
  return { projectId: project.id, duration: project.duration, subtitleText: project.subtitleText, originalSubtitleText: project.originalSubtitleText, subtitleStyle: project.subtitleStyle, subtitleMode: project.subtitleMode, hasSubtitles: Boolean(project.cues.length) };
}

function parseSrtTime(value: string): number {
  const match = value.trim().match(/^(\d+):(\d+):(\d+)[,.](\d+)$/);
  if (!match) throw new AppError(`Некорректное время субтитров: ${value}`);
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(`0.${match[4].padEnd(3, '0').slice(0, 3)}`);
}

function parseSrt(value: string): SubtitleCue[] {
  if (!value.trim()) return [];
  const blocks = value.trim().split(/\r?\n\s*\r?\n/);
  const cues = blocks.flatMap((block) => {
    const lines = block.split(/\r?\n/);
    const timeIndex = lines.findIndex((line) => line.includes('-->'));
    if (timeIndex < 0) return [];
    const [startValue, endValue] = lines[timeIndex].split('-->').map((part) => part.trim());
    const text = lines.slice(timeIndex + 1).join('\n').trim();
    const start = parseSrtTime(startValue); const end = parseSrtTime(endValue);
    if (!text || end <= start) throw new AppError('В SRT найден пустой текст или неверный диапазон времени.');
    return [{ start, end, text }];
  });
  if (!cues.length) throw new AppError('Не удалось прочитать SRT. Проверьте таймкоды и пустые строки.');
  return cues;
}

export async function renderClipEdit(request: ClipEditRequest): Promise<OutputClip> {
  const project = await loadProject(request.projectId);
  const trimStart = Math.max(0, request.trimStart);
  const trimEnd = Math.min(project.duration, request.trimEnd);
  if (trimEnd - trimStart < 1) throw new AppError('После изменения границ клип должен быть не короче одной секунды.');
  const directory = projectDirectory(project.id);
  const trimmedPath = path.join(directory, `trimmed-${Date.now()}.mp4`);
  const cancellation = new CancellationContext();
  await cutClip(project.sourcePath, trimmedPath, trimStart, trimEnd, cancellation);
  const outputDirectory = path.dirname(project.outputPath);
  const base = `${path.basename(project.outputPath, path.extname(project.outputPath))}_edited`;
  const outputPath = await uniquePath(outputDirectory, base, '.mp4');
  const editedText = request.subtitleText.trim();
  if (!editedText || !project.cues.length) {
    await copyFile(trimmedPath, outputPath);
  } else {
    const textChanged = editedText !== project.originalSubtitleText.trim();
    if (textChanged && request.subtitleMode === 'wordHighlight') throw new AppError('После ручной правки текста режим Word Highlight недоступен: для новых слов нет реальных Whisper-таймингов. Выберите Classic или Dynamic.');
    const inputCues = textChanged ? parseSrt(editedText) : project.cues;
    const cues = inputCues.filter((cue) => cue.end > trimStart && cue.start < trimEnd).map((cue) => ({
      ...cue,
      start: Math.max(0, cue.start - trimStart),
      end: Math.min(trimEnd - trimStart, cue.end - trimStart),
      words: textChanged ? undefined : cue.words?.filter((word) => word.end > trimStart && word.start < trimEnd).map((word) => ({ ...word, start: Math.max(0, word.start - trimStart), end: Math.min(trimEnd - trimStart, word.end - trimStart) })),
    }));
    const dimensions = await probeVideo(trimmedPath, cancellation);
    const assPath = path.join(directory, `edited-${Date.now()}.ass`);
    await writeFile(assPath, generateAss(cues, request.subtitleMode, request.subtitleStyle, { videoWidth: dimensions.width, videoHeight: dimensions.height }), 'utf8');
    await burnSubtitles(trimmedPath, assPath, outputPath, cancellation, dimensions.duration);
  }
  await writeFile(metadataPath(project.id), JSON.stringify({ ...project, outputPath, subtitleText: editedText, subtitleStyle: request.subtitleStyle, subtitleMode: request.subtitleMode }), 'utf8');
  return { path: outputPath, name: path.basename(outputPath), success: true, editProjectId: project.id };
}
