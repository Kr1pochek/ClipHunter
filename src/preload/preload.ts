import { contextBridge, ipcRenderer } from 'electron';
import type { AnalysisProgress, AppSettings, ChannelGroup, ClipEditRequest, ClipHunterApi, ModelDownloadProgress, ProcessRequest, ProcessingProgress, UploadProgress, UploadRequest, WhisperModel } from '../shared/types';
import { IPC } from '../shared/constants';

const api: ClipHunterApi = {
  analyzeVideo: (url: string, settings: AppSettings) => ipcRenderer.invoke(IPC.analyze, url, settings),
  selectOutputFolder: () => ipcRenderer.invoke(IPC.selectOutputFolder),
  startProcessing: (request: ProcessRequest) => ipcRenderer.invoke(IPC.process, request),
  cancelProcessing: (jobId?: string) => ipcRenderer.invoke(IPC.cancelProcess, jobId),
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  updateSettings: (settings: Partial<AppSettings>) => ipcRenderer.invoke(IPC.updateSettings, settings),
  getWhisperModels: () => ipcRenderer.invoke(IPC.getModels),
  downloadWhisperModel: (model: WhisperModel) => ipcRenderer.invoke(IPC.downloadModel, model),
  cancelModelDownload: () => ipcRenderer.invoke(IPC.cancelModelDownload),
  openFile: (path: string) => ipcRenderer.invoke(IPC.openFile, path),
  showItemInFolder: (path: string) => ipcRenderer.invoke(IPC.showItem, path),
  openOutputFolder: (path?: string) => ipcRenderer.invoke(IPC.openOutput, path),
  previewOriginal: (url: string, startTime: number) => ipcRenderer.invoke(IPC.previewOriginal, url, startTime),
  getClipEditData: (projectId: string) => ipcRenderer.invoke(IPC.getClipEditData, projectId),
  renderClipEdit: (request: ClipEditRequest) => ipcRenderer.invoke(IPC.renderClipEdit, request),
  onProcessingProgress: (listener: (progress: ProcessingProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: ProcessingProgress) => listener(progress);
    ipcRenderer.on(IPC.processingProgress, handler);
    return () => ipcRenderer.removeListener(IPC.processingProgress, handler);
  },
  onModelDownloadProgress: (listener: (progress: ModelDownloadProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: ModelDownloadProgress) => listener(progress);
    ipcRenderer.on(IPC.modelProgress, handler);
    return () => ipcRenderer.removeListener(IPC.modelProgress, handler);
  },
  onAnalysisProgress: (listener: (progress: AnalysisProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: AnalysisProgress) => listener(progress);
    ipcRenderer.on(IPC.analysisProgress, handler);
    return () => ipcRenderer.removeListener(IPC.analysisProgress, handler);
  },
  getYouTubeOAuthStatus: () => ipcRenderer.invoke(IPC.youtubeOAuthStatus),
  configureYouTubeOAuth: () => ipcRenderer.invoke(IPC.configureYoutubeOAuth),
  getYouTubeAccounts: () => ipcRenderer.invoke(IPC.getYoutubeAccounts),
  connectYouTubeAccount: () => ipcRenderer.invoke(IPC.connectYoutubeAccount),
  disconnectYouTubeAccount: (accountId: string) => ipcRenderer.invoke(IPC.disconnectYoutubeAccount, accountId),
  getChannelGroups: () => ipcRenderer.invoke(IPC.getChannelGroups),
  saveChannelGroup: (group: Omit<ChannelGroup, 'id'> & { id?: string }) => ipcRenderer.invoke(IPC.saveChannelGroup, group),
  deleteChannelGroup: (groupId: string) => ipcRenderer.invoke(IPC.deleteChannelGroup, groupId),
  checkPublicationDuplicates: (clipId: string, accountIds: string[]) => ipcRenderer.invoke(IPC.checkPublicationDuplicates, clipId, accountIds),
  startUpload: (request: UploadRequest) => ipcRenderer.invoke(IPC.startUpload, request),
  cancelUpload: (jobId?: string) => ipcRenderer.invoke(IPC.cancelUpload, jobId),
  getPublicationHistory: () => ipcRenderer.invoke(IPC.publicationHistory),
  onUploadProgress: (listener: (progress: UploadProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: UploadProgress) => listener(progress);
    ipcRenderer.on(IPC.uploadProgress, handler);
    return () => ipcRenderer.removeListener(IPC.uploadProgress, handler);
  },
};

contextBridge.exposeInMainWorld('cliphunter', api);
