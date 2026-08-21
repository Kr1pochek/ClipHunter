import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clapperboard, WandSparkles } from 'lucide-react';
import type { AnalysisProgress, AnalysisResult, AppSettings, ClipCandidate, ModelDownloadProgress, ModelInfo, OutputClip, ProcessResult, ProcessingProgress, WhisperModel } from '../shared/types';
import { DEFAULT_SETTINGS } from '../shared/constants';
import { Layout, type Page } from './components/Layout';
import { VideoUrlInput } from './components/VideoUrlInput';
import { AnalysisSettings } from './components/AnalysisSettings';
import { VideoInfoCard } from './components/VideoInfoCard';
import { HeatmapTimeline } from './components/HeatmapTimeline';
import { ClipCandidateCard } from './components/ClipCandidateCard';
import { SubtitleSettings } from './components/SubtitleSettings';
import { ModelDownloadDialog } from './components/ModelDownloadDialog';
import { ProcessingProgress as ProcessingView } from './components/ProcessingProgress';
import { ResultsList } from './components/ResultsList';
import { SettingsPanel } from './components/SettingsPanel';
import { PublicationPanel } from './components/PublicationPanel';
import { ClipEditor } from './components/ClipEditor';
import { OutputFormatSettings } from './components/OutputFormatSettings';
import { readableError } from './utils/format';

type View = 'editor' | 'processing' | 'results' | 'clipEditor' | 'publication';

export default function App() {
  const [page, setPage] = useState<Page>('home');
  const [view, setView] = useState<View>('editor');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [url, setUrl] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisResult>();
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<ProcessingProgress>();
  const [result, setResult] = useState<ProcessResult>();
  const [error, setError] = useState<string>();
  const [modelDialog, setModelDialog] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<ModelDownloadProgress>();
  const [downloadError, setDownloadError] = useState<string>();
  const [analysisProgress, setAnalysisProgress] = useState<AnalysisProgress>();
  const [publicationClip, setPublicationClip] = useState<OutputClip>();
  const [editingClip, setEditingClip] = useState<OutputClip>();

  useEffect(() => {
    void Promise.all([window.cliphunter.getSettings(), window.cliphunter.getWhisperModels()]).then(([saved, available]) => { setSettings(saved); setModels(available); }).catch((reason) => setError(readableError(reason)));
    const removeProgress = window.cliphunter.onProcessingProgress(setProgress);
    const removeDownload = window.cliphunter.onModelDownloadProgress(setDownloadProgress);
    const removeAnalysis = window.cliphunter.onAnalysisProgress(setAnalysisProgress);
    return () => { removeProgress(); removeDownload(); removeAnalysis(); };
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => setSettings((current) => ({ ...current, ...patch })), []);
  const selectedCount = useMemo(() => analysis?.candidates.filter((clip) => clip.selected).length ?? 0, [analysis]);

  async function analyzeVideo() {
    if (analyzing) return;
    setAnalyzing(true); setError(undefined); setAnalysis(undefined); setAnalysisProgress(undefined);
    try {
      const data = await window.cliphunter.analyzeVideo(url, settings);
      setAnalysis(data);
      if (!data.candidates.length) setError('Не удалось выделить достаточно раздельных моментов из содержимого видео.');
    } catch (reason) { setError(readableError(reason)); }
    finally { setAnalyzing(false); }
  }

  function updateCandidate(next: ClipCandidate) {
    setAnalysis((current) => current ? { ...current, candidates: current.candidates.map((clip) => clip.id === next.id ? next : clip) } : current);
  }

  async function chooseFolder() {
    const directory = await window.cliphunter.selectOutputFolder();
    if (directory) updateSettings({ outputDirectory: directory });
  }

  async function beginProcessing() {
    if (!analysis || selectedCount === 0) return;
    const model = models.find((item) => item.id === settings.whisperModel);
    if (settings.subtitlesEnabled && !model?.installed) { setModelDialog(true); return; }
    setError(undefined); setProgress(undefined); setView('processing');
    try {
      const completed = await window.cliphunter.startProcessing({ video: analysis.video, clips: analysis.candidates, settings });
      if (completed.cancelled) { setView('editor'); return; }
      setResult(completed);
      const first = completed.outputs.find((item) => item.success);
      if (first) { setEditingClip(first); setView('clipEditor'); } else setView('results');
    } catch (reason) { setError(readableError(reason)); setView('editor'); }
  }

  async function downloadModel(model: WhisperModel) {
    setDownloadError(undefined); setDownloadProgress({ model, received: 0, progress: 0 });
    try {
      const next = await window.cliphunter.downloadWhisperModel(model);
      setModels(next); setDownloadProgress(undefined); setModelDialog(false);
      updateSettings({ whisperModel: model });
      await beginProcessingAfterModel(model, next);
    } catch (reason) { setDownloadError(readableError(reason)); setDownloadProgress(undefined); setModels(await window.cliphunter.getWhisperModels()); }
  }

  async function beginProcessingAfterModel(model: WhisperModel, nextModels: ModelInfo[]) {
    if (!analysis || !nextModels.find((item) => item.id === model)?.installed) return;
    const nextSettings = { ...settings, whisperModel: model };
    setError(undefined); setView('processing');
    try {
      const completed = await window.cliphunter.startProcessing({ video: analysis.video, clips: analysis.candidates, settings: nextSettings });
      if (completed.cancelled) setView('editor'); else { setResult(completed); const first = completed.outputs.find((item) => item.success); if (first) { setEditingClip(first); setView('clipEditor'); } else setView('results'); }
    } catch (reason) { setError(readableError(reason)); setView('editor'); }
  }

  const busy = view === 'processing' || analyzing;
  return <Layout page={page} setPage={setPage} busy={busy}>
    {page === 'settings' ? <SettingsPanel settings={settings} models={models} onChange={updateSettings} onChooseFolder={() => void chooseFolder()} onSave={() => { void window.cliphunter.updateSettings(settings).then(setSettings).catch((reason) => setError(readableError(reason))); setPage('home'); }} />
      : view === 'processing' ? <ProcessingView progress={progress} onCancel={() => void window.cliphunter.cancelProcessing(progress?.jobId)} />
      : view === 'publication' && publicationClip ? <PublicationPanel clip={publicationClip} onBack={() => setView('results')} />
      : view === 'clipEditor' && editingClip ? <ClipEditor clip={editingClip} onBack={() => setView('results')} onPublish={(clip) => { setPublicationClip(clip); setView('publication'); }} onSaved={(clip) => { setEditingClip(clip); setResult((current) => current ? { ...current, outputs: current.outputs.map((item) => item.editProjectId && item.editProjectId === clip.editProjectId ? clip : item) } : current); }} onDiscard={() => { setResult((current) => current ? { ...current, outputs: current.outputs.filter((item) => item.editProjectId !== editingClip.editProjectId) } : current); setEditingClip(undefined); setView('results'); }} />
      : view === 'results' && result ? <ResultsList result={result} outputDirectory={settings.outputDirectory} onEdit={(clip) => { setEditingClip(clip); setView('clipEditor'); }} onPublish={(clip) => { setPublicationClip(clip); setView('publication'); }} onAgain={() => { setAnalysis(undefined); setResult(undefined); setEditingClip(undefined); setPublicationClip(undefined); setUrl(''); setView('editor'); }} />
      : <div><header className="mb-8"><div className="eyebrow"><WandSparkles size={14} /> Умный поиск моментов</div><h1 className="mt-3 text-4xl font-semibold tracking-tight">Найди лучшие моменты<br /><span className="text-gradient">видео автоматически</span></h1><p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-500">Вставьте YouTube-ссылку. ClipHunter найдёт пики Most Replayed, нарежет выбранные фрагменты и добавит синхронные субтитры.</p></header>
        <div className="space-y-5"><VideoUrlInput value={url} onChange={setUrl} onSubmit={() => void analyzeVideo()} loading={analyzing} /><AnalysisSettings settings={settings} onChange={updateSettings} disabled={analyzing || Boolean(analysis)} />
          {analyzing && analysisProgress ? <div className="card p-4"><div className="flex justify-between text-sm"><span>{analysisProgress.message}</span><span className="text-violet-300">{analysisProgress.progress !== undefined ? `${Math.round(analysisProgress.progress)}%` : 'Выполняется'}</span></div><div className={`progress-track mt-3 ${analysisProgress.progress === undefined ? 'indeterminate' : ''}`}><div style={analysisProgress.progress !== undefined ? { width: `${analysisProgress.progress}%` } : undefined} /></div></div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {analysis ? <><VideoInfoCard video={analysis.video} />{analysis.notice ? <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.07] px-5 py-4 text-sm text-amber-100"><div className="font-medium">Most Replayed недоступен</div><div className="mt-1 text-amber-200/70">Использован локальный анализ речи, аудио и активности сцен.</div></div> : null}{analysis.heatmap.length ? <HeatmapTimeline duration={analysis.video.duration} heatmap={analysis.heatmap} clips={analysis.candidates} /> : null}
            {analysis.candidates.length ? <section><div className="mb-4 flex items-end justify-between"><div><div className="label">Лучшие фрагменты</div><h2 className="text-xl font-semibold">Найдено {analysis.candidates.length} моментов</h2></div><div className="text-sm text-slate-500">Выбрано: <span className="text-white">{selectedCount}</span></div></div><div className="grid gap-4 lg:grid-cols-2">{analysis.candidates.map((clip, index) => <ClipCandidateCard key={clip.id} clip={clip} index={index} duration={analysis.video.duration} onChange={updateCandidate} onPreview={() => void window.cliphunter.previewOriginal(analysis.video.url, clip.startTime)} />)}</div></section> : null}
            {analysis.candidates.length ? <OutputFormatSettings settings={settings} onChange={updateSettings} /> : null}
            {analysis.candidates.length ? <SubtitleSettings settings={settings} models={models} onChange={updateSettings} onChooseFolder={() => void chooseFolder()} /> : null}
            {analysis.candidates.length ? <div className="sticky bottom-5 z-20 card flex items-center justify-between p-4 shadow-2xl shadow-black/50"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-300"><Clapperboard size={19} /></div><div><div className="text-sm font-medium">Готово к обработке</div><div className="text-xs text-slate-500">{selectedCount} клипов · {settings.subtitlesEnabled ? 'с субтитрами' : 'без субтитров'}</div></div></div><button disabled={!selectedCount} onClick={() => void beginProcessing()} className="primary-button">Создать клипы <ArrowRight size={17} /></button></div> : null}
          </> : null}</div>
      </div>}
    {modelDialog ? <ModelDownloadDialog models={models} selected={settings.whisperModel} progress={downloadProgress} error={downloadError} onSelect={(model) => updateSettings({ whisperModel: model })} onDownload={() => void downloadModel(settings.whisperModel)} onCancel={() => void window.cliphunter.cancelModelDownload()} onClose={() => setModelDialog(false)} /> : null}
  </Layout>;
}
