export type ClipCount = 3 | 5 | 10;
export type ClipLengthPreset = 'short' | 'medium' | 'long';
export type WhisperModel = 'tiny' | 'base' | 'small';
export type TranscriptionLanguage = 'auto' | 'ru' | 'en' | 'kk';
export type SubtitleStyle = 'classic' | 'shorts' | 'minimal' | 'bold' | 'karaoke';
export type SubtitleMode = 'classic' | 'dynamic' | 'wordHighlight';
export type ContentType = 'auto' | 'gaming' | 'dota2' | 'podcast' | 'interview';
export type VideoFormat = 'original' | 'vertical' | 'portrait' | 'square' | 'landscape';
export type VideoFit = 'blur' | 'crop';
export type MomentSignalSource = 'heatmap' | 'speech' | 'audio' | 'scene' | 'semantic';

export interface VideoInfo {
  id: string;
  title: string;
  channel?: string;
  duration: number;
  thumbnail?: string;
  url: string;
}

export interface HeatmapPoint { startTime: number; endTime: number; score: number }

export interface MomentSignal {
  startTime: number;
  endTime: number;
  score: number;
  source: MomentSignalSource;
}

export interface MomentCandidate {
  startTime: number;
  endTime: number;
  peakTime: number;
  heatmapScore?: number;
  speechScore?: number;
  audioScore?: number;
  sceneScore?: number;
  semanticScore?: number;
  contentScore: number;
  finalScore: number;
}

export interface ClipCandidate {
  id: string;
  peakTime: number;
  startTime: number;
  endTime: number;
  score: number;
  selected: boolean;
  source?: 'heatmap+content' | 'content';
  heatmapScore?: number;
  contentScore?: number;
  speechScore?: number;
  audioScore?: number;
  sceneScore?: number;
  semanticScore?: number;
}

export interface AppSettings {
  outputDirectory?: string;
  clipCount: ClipCount;
  clipLengthPreset: ClipLengthPreset;
  contextBefore: number;
  contextAfter: number;
  subtitlesEnabled: boolean;
  whisperModel: WhisperModel;
  transcriptionLanguage: TranscriptionLanguage;
  subtitleStyle: SubtitleStyle;
  subtitleMode: SubtitleMode;
  wordsPerGroup: number;
  keepSubtitleFiles: boolean;
  deleteTemporaryFiles: boolean;
  contentType: ContentType;
  videoFormat: VideoFormat;
  videoFit: VideoFit;
}

export interface AnalysisResult {
  video: VideoInfo;
  heatmap: HeatmapPoint[];
  candidates: ClipCandidate[];
  method: 'heatmap+content' | 'content';
  contentSignals: number;
  notice?: string;
}

export interface AnalysisProgress { stage: 'downloadingProxy' | 'audio' | 'scene' | 'speech' | 'scoring'; message: string; progress?: number }

export interface TranscribedWord { text: string; start: number; end: number; confidence?: number }
export interface TranscriptionSegment { text: string; start: number; end: number; words: TranscribedWord[] }
export interface TranscriptionResult { language?: string; duration: number; segments: TranscriptionSegment[] }

export type ProcessingStatus =
  | 'idle' | 'preparing' | 'downloading' | 'cutting' | 'extractingAudio'
  | 'transcribing' | 'generatingSubtitles' | 'renderingSubtitles'
  | 'completed' | 'cancelled' | 'error';

export interface ProcessingProgress {
  jobId: string;
  stage: ProcessingStatus;
  clipIndex?: number;
  totalClips?: number;
  progress?: number;
  message: string;
}

export interface ProcessRequest { video: VideoInfo; clips: ClipCandidate[]; settings: AppSettings }
export interface OutputClip { path: string; name: string; success: boolean; error?: string; subtitlePath?: string; editProjectId?: string }
export interface ProcessResult { jobId: string; outputs: OutputClip[]; cancelled: boolean }

export interface ClipEditData {
  projectId: string;
  duration: number;
  subtitleText: string;
  originalSubtitleText: string;
  subtitleStyle: SubtitleStyle;
  subtitleMode: SubtitleMode;
  hasSubtitles: boolean;
}
export interface ClipEditRequest {
  projectId: string;
  trimStart: number;
  trimEnd: number;
  subtitleText: string;
  subtitleStyle: SubtitleStyle;
  subtitleMode: SubtitleMode;
}

export interface ModelInfo { id: WhisperModel; name: string; description: string; size: number; installed: boolean; downloading: boolean }
export interface ModelDownloadProgress { model: WhisperModel; received: number; total?: number; progress?: number }

export interface YouTubeAccountPublic {
  id: string;
  channelId: string;
  channelTitle: string;
  handle?: string;
  thumbnail?: string;
  connectedAt: number;
  connected: boolean;
  requiresReauth?: boolean;
}

export interface YouTubeOAuthStatus { configured: boolean; clientIdHint?: string; secureStorageAvailable: boolean }
export interface ChannelGroup { id: string; name: string; accountIds: string[] }
export type UploadStatus = 'waiting' | 'authorizing' | 'uploading' | 'processing' | 'completed' | 'error' | 'cancelled';
export type PrivacyStatus = 'private' | 'unlisted' | 'public';
export interface PublicationMetadata { title: string; description: string; tags: string[]; categoryId: string; privacyStatus: PrivacyStatus }
export interface AccountPublicationMetadata { accountId: string; metadata: PublicationMetadata }
export interface UploadRequest {
  clipId: string;
  filePath: string;
  accountIds: string[];
  sharedMetadata: PublicationMetadata;
  perAccountMetadata?: AccountPublicationMetadata[];
  allowDuplicateAccountIds?: string[];
}
export interface UploadProgress {
  jobId: string;
  accountId: string;
  status: UploadStatus;
  uploadedBytes: number;
  totalBytes: number;
  progress?: number;
  youtubeVideoId?: string;
  error?: string;
}
export interface UploadResult { jobId: string; items: UploadProgress[]; completed: number; failed: number; cancelled: boolean }
export interface PublicationRecord { clipId: string; accountId: string; youtubeVideoId?: string; uploadedAt?: number; status: UploadStatus; error?: string }

export interface ClipHunterApi {
  analyzeVideo(url: string, settings: AppSettings): Promise<AnalysisResult>;
  selectOutputFolder(): Promise<string | undefined>;
  startProcessing(request: ProcessRequest): Promise<ProcessResult>;
  cancelProcessing(jobId?: string): Promise<void>;
  getSettings(): Promise<AppSettings>;
  updateSettings(settings: Partial<AppSettings>): Promise<AppSettings>;
  getWhisperModels(): Promise<ModelInfo[]>;
  downloadWhisperModel(model: WhisperModel): Promise<ModelInfo[]>;
  cancelModelDownload(): Promise<void>;
  openFile(path: string): Promise<string>;
  showItemInFolder(path: string): Promise<void>;
  openOutputFolder(path?: string): Promise<void>;
  previewOriginal(url: string, startTime: number): Promise<void>;
  getClipEditData(projectId: string): Promise<ClipEditData>;
  renderClipEdit(request: ClipEditRequest): Promise<OutputClip>;
  onProcessingProgress(listener: (progress: ProcessingProgress) => void): () => void;
  onModelDownloadProgress(listener: (progress: ModelDownloadProgress) => void): () => void;
  onAnalysisProgress(listener: (progress: AnalysisProgress) => void): () => void;
  getYouTubeOAuthStatus(): Promise<YouTubeOAuthStatus>;
  configureYouTubeOAuth(): Promise<YouTubeOAuthStatus>;
  getYouTubeAccounts(): Promise<YouTubeAccountPublic[]>;
  connectYouTubeAccount(): Promise<YouTubeAccountPublic>;
  disconnectYouTubeAccount(accountId: string): Promise<void>;
  getChannelGroups(): Promise<ChannelGroup[]>;
  saveChannelGroup(group: Omit<ChannelGroup, 'id'> & { id?: string }): Promise<ChannelGroup[]>;
  deleteChannelGroup(groupId: string): Promise<ChannelGroup[]>;
  checkPublicationDuplicates(clipId: string, accountIds: string[]): Promise<string[]>;
  startUpload(request: UploadRequest): Promise<UploadResult>;
  cancelUpload(jobId?: string): Promise<void>;
  getPublicationHistory(): Promise<PublicationRecord[]>;
  onUploadProgress(listener: (progress: UploadProgress) => void): () => void;
}

declare global { interface Window { cliphunter: ClipHunterApi } }
