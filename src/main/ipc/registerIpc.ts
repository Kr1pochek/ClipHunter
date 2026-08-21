import { dialog, ipcMain, shell, type BrowserWindow } from 'electron';
import { access } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { AppSettings, ChannelGroup, ClipCandidate, ClipEditRequest, ProcessRequest, UploadRequest, WhisperModel } from '../../shared/types';
import { IPC } from '../../shared/constants';
import { getVideoMetadata } from '../youtube/metadata';
import { getSettings, updateSettings } from '../settings';
import { JobManager } from '../jobs/jobManager';
import { cancelModelDownload, downloadModel, getModels } from '../subtitles/modelManager';
import { AppError, toUserMessage } from '../errors';
import { log } from '../logger/logger';
import { ensureOutputDirectory } from '../filesystem/outputManager';
import { validateYouTubeUrl } from '../youtube/youtubeValidator';
import { ContentAnalyzer } from '../analysis/ContentAnalyzer';
import { configureOAuthFromFile, connectAccount, disconnectAccount, getOAuthStatus } from '../youtubeAccounts/oauthService';
import { getGroups, getPublicAccounts, removeGroup, saveGroup } from '../youtubeAccounts/accountStore';
import { completedDuplicates, getPublicationHistory } from '../youtubeUpload/publicationHistory';
import { UploadQueue } from '../youtubeUpload/uploadQueue';
import { getClipEditData, renderClipEdit } from '../clips/editProjectManager';

export function registerIpc(window: BrowserWindow, jobs: JobManager, uploads: UploadQueue): void {
  let analyzing = false;
  const handle = <T extends unknown[], R>(channel: string, operation: (...args: T) => Promise<R> | R) => {
    ipcMain.handle(channel, async (_event, ...args: T) => {
      try { return await operation(...args); }
      catch (error) { log('ERROR', `IPC ${channel} failed`, error); throw new Error(toUserMessage(error)); }
    });
  };

  handle(IPC.analyze, async (url: string, settings: AppSettings) => {
    if (analyzing) throw new AppError('Анализ уже выполняется.');
    analyzing = true;
    try {
      const result = await getVideoMetadata(url);
      const content = await new ContentAnalyzer().analyze(result.video, result.heatmap, settings, (progress) => {
        if (!window.isDestroyed()) window.webContents.send(IPC.analysisProgress, progress);
      });
      const method = result.heatmap.length ? 'heatmap+content' as const : 'content' as const;
      const candidates: ClipCandidate[] = content.candidates.map((candidate, index) => ({
        id: `clip-${index + 1}-${Math.round(candidate.peakTime)}`,
        peakTime: candidate.peakTime, startTime: candidate.startTime, endTime: candidate.endTime,
        score: candidate.finalScore, selected: true, source: method,
        heatmapScore: candidate.heatmapScore, contentScore: candidate.contentScore,
        speechScore: candidate.speechScore, audioScore: candidate.audioScore,
        sceneScore: candidate.sceneScore, semanticScore: candidate.semanticScore,
      }));
      log('INFO', `Analysis complete: ${result.video.id}; heatmap=${result.heatmap.length}; signals=${content.signals.length}; peaks=${candidates.length}`);
      return {
        ...result, candidates, method, contentSignals: content.signals.length,
        notice: result.heatmap.length ? undefined : 'Most Replayed недоступен. Используем анализ содержимого для поиска интересных моментов.',
      };
    } finally { analyzing = false; }
  });
  handle(IPC.selectOutputFolder, async () => {
    const result = await dialog.showOpenDialog(window, { title: 'Выберите папку сохранения', properties: ['openDirectory', 'createDirectory'] });
    if (result.canceled || !result.filePaths[0]) return undefined;
    updateSettings({ outputDirectory: result.filePaths[0] });
    return result.filePaths[0];
  });
  handle(IPC.process, (request: ProcessRequest) => jobs.process(request, (progress) => {
    if (!window.isDestroyed()) window.webContents.send(IPC.processingProgress, progress);
  }));
  handle(IPC.cancelProcess, (jobId?: string) => jobs.cancel(jobId));
  handle(IPC.getSettings, () => getSettings());
  handle(IPC.updateSettings, (settings: Partial<AppSettings>) => updateSettings(settings));
  handle(IPC.getModels, () => getModels());
  handle(IPC.downloadModel, (model: WhisperModel) => downloadModel(model, (progress) => {
    if (!window.isDestroyed()) window.webContents.send(IPC.modelProgress, progress);
  }));
  handle(IPC.cancelModelDownload, () => cancelModelDownload());
  handle(IPC.openFile, async (file: string) => { await access(file); return shell.openPath(file); });
  handle(IPC.showItem, async (file: string) => { await access(file); shell.showItemInFolder(file); });
  handle(IPC.openOutput, async (directory?: string) => {
    const target = await ensureOutputDirectory(directory ?? getSettings().outputDirectory);
    const error = await shell.openPath(target);
    if (error) throw new AppError('Не удалось открыть папку.', error);
  });
  handle(IPC.previewOriginal, async (url: string, startTime: number) => {
    const target = new URL(validateYouTubeUrl(url));
    target.searchParams.set('t', `${Math.max(0, Math.floor(startTime))}s`);
    await shell.openExternal(target.toString());
  });
  handle(IPC.getClipEditData, (projectId: string) => getClipEditData(projectId));
  handle(IPC.renderClipEdit, (request: ClipEditRequest) => renderClipEdit(request));
  handle(IPC.youtubeOAuthStatus, () => getOAuthStatus());
  handle(IPC.configureYoutubeOAuth, async () => {
    const result = await dialog.showOpenDialog(window, { title: 'Выберите OAuth Client JSON типа Desktop app', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (result.canceled || !result.filePaths[0]) return getOAuthStatus();
    return configureOAuthFromFile(result.filePaths[0]);
  });
  handle(IPC.getYoutubeAccounts, () => getPublicAccounts());
  handle(IPC.connectYoutubeAccount, () => connectAccount());
  handle(IPC.disconnectYoutubeAccount, (accountId: string) => disconnectAccount(accountId));
  handle(IPC.getChannelGroups, () => getGroups());
  handle(IPC.saveChannelGroup, (group: Omit<ChannelGroup, 'id'> & { id?: string }) => saveGroup({ id: group.id ?? randomUUID(), name: group.name.trim(), accountIds: group.accountIds }));
  handle(IPC.deleteChannelGroup, (groupId: string) => removeGroup(groupId));
  handle(IPC.checkPublicationDuplicates, (clipId: string, accountIds: string[]) => completedDuplicates(clipId, accountIds));
  handle(IPC.startUpload, (request: UploadRequest) => uploads.start(request, (progress) => {
    if (!window.isDestroyed()) window.webContents.send(IPC.uploadProgress, progress);
  }));
  handle(IPC.cancelUpload, (jobId?: string) => uploads.cancel(jobId));
  handle(IPC.publicationHistory, () => getPublicationHistory());
}

export function unregisterIpc(): void {
  Object.values(IPC).forEach((channel) => { if (!channel.endsWith(':progress')) ipcMain.removeHandler(channel); });
}
