import { randomUUID } from 'node:crypto';
import type { AccountPublicationMetadata, UploadProgress, UploadRequest, UploadResult } from '../../shared/types';
import { AppError } from '../errors';
import { log } from '../logger/logger';
import { getPublicAccounts } from '../youtubeAccounts/accountStore';
import { getAccessToken } from '../youtubeAccounts/oauthService';
import { completedDuplicates, savePublicationRecord } from './publicationHistory';
import { uploadVideo } from './resumableUploader';

type ProgressListener = (progress: UploadProgress) => void;

function metadataFor(accountId: string, request: UploadRequest) {
  return request.perAccountMetadata?.find((item: AccountPublicationMetadata) => item.accountId === accountId)?.metadata ?? request.sharedMetadata;
}

export class UploadQueue {
  private active?: { id: string; controller: AbortController };
  get isBusy(): boolean { return Boolean(this.active); }

  cancel(jobId?: string): void {
    if (this.active && (!jobId || jobId === this.active.id)) this.active.controller.abort();
  }

  async start(request: UploadRequest, emit: ProgressListener): Promise<UploadResult> {
    if (this.active) throw new AppError('Уже выполняется загрузка на YouTube.');
    if (!request.accountIds.length) throw new AppError('Выберите хотя бы один YouTube-канал.');
    const allowed = new Set(request.allowDuplicateAccountIds ?? []);
    const duplicates = completedDuplicates(request.clipId, request.accountIds).filter((accountId) => !allowed.has(accountId));
    if (duplicates.length) throw new AppError(`Клип уже опубликован на выбранных каналах: ${duplicates.join(', ')}`);
    const accounts = getPublicAccounts();
    const missing = request.accountIds.filter((id) => !accounts.some((account) => account.id === id && account.connected));
    if (missing.length) throw new AppError('Один или несколько YouTube-аккаунтов не подключены.');
    const id = randomUUID();
    const controller = new AbortController();
    this.active = { id, controller };
    const totals = new Map<string, UploadProgress>();
    for (const accountId of request.accountIds) {
      const waiting: UploadProgress = { jobId: id, accountId, status: 'waiting', uploadedBytes: 0, totalBytes: 0 };
      totals.set(accountId, waiting); emit(waiting);
    }
    try {
      for (const accountId of request.accountIds) {
        if (controller.signal.aborted) break;
        let current: UploadProgress = { jobId: id, accountId, status: 'authorizing', uploadedBytes: 0, totalBytes: 0 };
        totals.set(accountId, current); emit(current);
        try {
          const token = await getAccessToken(accountId);
          const videoId = await uploadVideo(request.filePath, token, metadataFor(accountId, request), controller.signal, (uploadedBytes, totalBytes) => {
            current = { jobId: id, accountId, status: 'uploading', uploadedBytes, totalBytes, progress: totalBytes ? uploadedBytes / totalBytes * 100 : undefined };
            totals.set(accountId, current); emit(current);
          });
          current = { ...current, status: 'processing', youtubeVideoId: videoId, progress: 100 };
          totals.set(accountId, current); emit(current);
          current = { ...current, status: 'completed' };
          totals.set(accountId, current); emit(current);
          savePublicationRecord({ clipId: request.clipId, accountId, youtubeVideoId: videoId, uploadedAt: Date.now(), status: 'completed' });
          log('INFO', `YouTube upload completed: account=${accountId}; video=${videoId}`);
        } catch (error) {
          const cancelled = controller.signal.aborted;
          current = { ...current, status: cancelled ? 'cancelled' : 'error', error: error instanceof AppError ? error.userMessage : 'Ошибка загрузки YouTube.' };
          totals.set(accountId, current); emit(current);
          savePublicationRecord({ clipId: request.clipId, accountId, status: current.status, error: current.error });
          log('ERROR', `YouTube upload failed: account=${accountId}`, error);
        }
      }
      if (controller.signal.aborted) {
        for (const accountId of request.accountIds) {
          const item = totals.get(accountId)!;
          if (item.status === 'waiting') { const cancelled = { ...item, status: 'cancelled' as const }; totals.set(accountId, cancelled); emit(cancelled); }
        }
      }
      const items = request.accountIds.map((accountId) => totals.get(accountId)!);
      return { jobId: id, items, completed: items.filter((item) => item.status === 'completed').length, failed: items.filter((item) => item.status === 'error').length, cancelled: controller.signal.aborted };
    } finally { this.active = undefined; }
  }
}
