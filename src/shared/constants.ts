import type { AppSettings } from './types';

export const DEFAULT_SETTINGS: AppSettings = {
  clipCount: 5,
  clipLengthPreset: 'medium',
  contextBefore: 15,
  contextAfter: 20,
  subtitlesEnabled: true,
  whisperModel: 'base',
  transcriptionLanguage: 'auto',
  subtitleStyle: 'shorts',
  subtitleMode: 'wordHighlight',
  wordsPerGroup: 3,
  keepSubtitleFiles: false,
  deleteTemporaryFiles: true,
  contentType: 'auto',
  videoFormat: 'original',
  videoFit: 'blur',
};

export const CONTENT_SCORE_WEIGHTS = { semantic: 0.40, audio: 0.25, speech: 0.20, scene: 0.15 } as const;
export const HEATMAP_WEIGHT = 0.55;
export const CONTENT_WITH_HEATMAP_WEIGHT = 0.45;

export const IPC = {
  analyze: 'youtube:analyze', selectOutputFolder: 'filesystem:select-output',
  process: 'clips:process', cancelProcess: 'clips:cancel', processingProgress: 'clips:progress',
  getSettings: 'settings:get', updateSettings: 'settings:update',
  getModels: 'models:get', downloadModel: 'models:download', cancelModelDownload: 'models:cancel', modelProgress: 'models:progress',
  openFile: 'filesystem:open-file', showItem: 'filesystem:show-item', openOutput: 'filesystem:open-output',
  previewOriginal: 'youtube:preview',
  getClipEditData: 'clip-edit:get', renderClipEdit: 'clip-edit:render',
  analysisProgress: 'analysis:progress',
  youtubeOAuthStatus: 'youtube-accounts:oauth-status', configureYoutubeOAuth: 'youtube-accounts:configure-oauth',
  getYoutubeAccounts: 'youtube-accounts:list', connectYoutubeAccount: 'youtube-accounts:connect', disconnectYoutubeAccount: 'youtube-accounts:disconnect',
  getChannelGroups: 'youtube-groups:list', saveChannelGroup: 'youtube-groups:save', deleteChannelGroup: 'youtube-groups:delete',
  checkPublicationDuplicates: 'youtube-upload:duplicates', startUpload: 'youtube-upload:start', cancelUpload: 'youtube-upload:cancel',
  uploadProgress: 'youtube-upload:progress', publicationHistory: 'youtube-upload:history',
} as const;

export const MIN_PEAK_DISTANCE_SECONDS = 30;
