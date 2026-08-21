import { createWriteStream } from 'node:fs';
import { access, mkdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ModelDownloadProgress, ModelInfo, WhisperModel } from '../../shared/types';
import { AppError } from '../errors';
import { getModelsDirectory } from '../filesystem/paths';

const MODELS: Record<WhisperModel, Omit<ModelInfo, 'installed' | 'downloading'>> = {
  tiny: { id: 'tiny', name: 'Быстро · Tiny', description: 'Минимальная модель для быстрых черновиков', size: 77_691_713 },
  base: { id: 'base', name: 'Оптимально · Base', description: 'Оптимальный баланс скорости и качества', size: 147_951_465 },
  small: { id: 'small', name: 'Точнее · Small', description: 'Более точная, но заметно медленнее', size: 487_601_967 },
};

let activeDownload: { model: WhisperModel; controller: AbortController } | undefined;

export function getModelPath(model: WhisperModel): string { return path.join(getModelsDirectory(), `ggml-${model}.bin`); }

async function isInstalled(model: WhisperModel): Promise<boolean> {
  try { const info = await stat(getModelPath(model)); return info.size >= MODELS[model].size * 0.95; }
  catch { return false; }
}

export async function getModels(): Promise<ModelInfo[]> {
  return Promise.all((Object.keys(MODELS) as WhisperModel[]).map(async (id) => ({
    ...MODELS[id], installed: await isInstalled(id), downloading: activeDownload?.model === id,
  })));
}

export function cancelModelDownload(): void { activeDownload?.controller.abort(); }

export async function downloadModel(model: WhisperModel, onProgress: (progress: ModelDownloadProgress) => void): Promise<ModelInfo[]> {
  if (activeDownload) throw new AppError('Уже идёт загрузка модели.');
  if (await isInstalled(model)) return getModels();
  await mkdir(getModelsDirectory(), { recursive: true });
  const finalPath = getModelPath(model);
  const partialPath = `${finalPath}.partial`;
  await rm(partialPath, { force: true });
  const controller = new AbortController();
  activeDownload = { model, controller };
  try {
    const url = `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-${model}.bin`;
    const response = await fetch(url, { signal: controller.signal, redirect: 'follow' });
    if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
    const total = Number(response.headers.get('content-length')) || MODELS[model].size;
    let received = 0;
    const source = Readable.fromWeb(response.body as import('node:stream/web').ReadableStream<Uint8Array>);
    source.on('data', (chunk: Buffer) => {
      received += chunk.length;
      onProgress({ model, received, total, progress: total ? Math.min(100, received / total * 100) : undefined });
    });
    await pipeline(source, createWriteStream(partialPath, { flags: 'wx' }));
    const downloaded = await stat(partialPath);
    if (downloaded.size < MODELS[model].size * 0.95 || (total && downloaded.size !== total)) throw new Error(`Unexpected model size ${downloaded.size}`);
    await rename(partialPath, finalPath);
    return getModels();
  } catch (error) {
    await rm(partialPath, { force: true });
    if (controller.signal.aborted) throw new AppError('Загрузка модели отменена.');
    throw new AppError('Не удалось скачать модель Whisper. Проверьте подключение к интернету.', String(error));
  } finally { activeDownload = undefined; }
}
