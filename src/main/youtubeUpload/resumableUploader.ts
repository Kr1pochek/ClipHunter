import { open, stat } from 'node:fs/promises';
import type { PublicationMetadata } from '../../shared/types';
import { AppError } from '../errors';

const CHUNK_SIZE = 8 * 1024 * 1024;

interface VideoResponse { id?: string; error?: { message?: string } }

function validateMetadata(metadata: PublicationMetadata): void {
  const title = metadata.title.trim();
  if (!title || title.length > 100) throw new AppError('Название YouTube должно содержать от 1 до 100 символов.');
  if (metadata.description.length > 5000) throw new AppError('Описание YouTube не должно превышать 5000 символов.');
  if (!['private', 'unlisted', 'public'].includes(metadata.privacyStatus)) throw new AppError('Некорректный статус доступа YouTube.');
  if (!/^\d+$/.test(metadata.categoryId)) throw new AppError('Некорректная категория YouTube.');
}

async function initiateSession(accessToken: string, total: number, metadata: PublicationMetadata, signal: AbortSignal): Promise<string> {
  validateMetadata(metadata);
  const response = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST', signal,
    headers: {
      Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(total), 'X-Upload-Content-Type': 'video/mp4',
    },
    body: JSON.stringify({
      snippet: { title: metadata.title.trim(), description: metadata.description, tags: metadata.tags, categoryId: metadata.categoryId },
      status: { privacyStatus: metadata.privacyStatus, selfDeclaredMadeForKids: false },
    }),
  });
  const location = response.headers.get('location');
  if (!response.ok || !location) {
    const detail = await response.text();
    throw new AppError('YouTube отклонил начало загрузки.', detail);
  }
  return location;
}

export async function uploadVideo(file: string, accessToken: string, metadata: PublicationMetadata, signal: AbortSignal, onProgress: (uploaded: number, total: number) => void): Promise<string> {
  const info = await stat(file);
  if (!info.isFile() || info.size <= 0) throw new AppError('Файл клипа не найден или пуст.');
  const total = info.size;
  const uploadUrl = await initiateSession(accessToken, total, metadata, signal);
  const handle = await open(file, 'r');
  let offset = 0;
  try {
    while (offset < total) {
      if (signal.aborted) throw new AppError('Загрузка отменена.');
      const length = Math.min(CHUNK_SIZE, total - offset);
      const buffer = Buffer.allocUnsafe(length);
      const { bytesRead } = await handle.read(buffer, 0, length, offset);
      if (!bytesRead) throw new AppError('Не удалось прочитать файл клипа.');
      const end = offset + bytesRead - 1;
      let response: Response;
      try {
        response = await fetch(uploadUrl, {
          method: 'PUT', signal,
          headers: {
            Authorization: `Bearer ${accessToken}`, 'Content-Type': 'video/mp4',
            'Content-Length': String(bytesRead), 'Content-Range': `bytes ${offset}-${end}/${total}`,
          }, body: buffer.subarray(0, bytesRead),
        });
      } catch (error) {
        if (signal.aborted) throw new AppError('Загрузка отменена.');
        throw new AppError('Сетевой сбой во время загрузки YouTube.', String(error));
      }
      if (response.status === 308) {
        const range = response.headers.get('range')?.match(/bytes=0-(\d+)/);
        offset = range ? Number(range[1]) + 1 : offset + bytesRead;
        onProgress(offset, total);
        continue;
      }
      const result = await response.json().catch(() => ({})) as VideoResponse;
      if (!response.ok || !result.id) throw new AppError('YouTube не завершил загрузку видео.', result.error?.message ?? `HTTP ${response.status}`);
      onProgress(total, total);
      return result.id;
    }
    throw new AppError('YouTube upload завершился без video ID.');
  } finally { await handle.close(); }
}
