import { Download, X } from 'lucide-react';
import type { ModelDownloadProgress, ModelInfo, WhisperModel } from '../../shared/types';
import { formatBytes } from '../utils/format';

export function ModelDownloadDialog({ models, selected, progress, error, onSelect, onDownload, onCancel, onClose }: { models: ModelInfo[]; selected: WhisperModel; progress?: ModelDownloadProgress; error?: string; onSelect: (id: WhisperModel) => void; onDownload: () => void; onCancel: () => void; onClose: () => void }) {
  const active = models.find((model) => model.id === selected)!;
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-6 backdrop-blur-sm"><div className="card w-full max-w-xl p-7 shadow-2xl"><div className="flex justify-between"><div><h2 className="text-xl font-semibold">Модель распознавания</h2><p className="mt-1 text-sm text-slate-500">Нужна один раз для локальных автоматических субтитров.</p></div>{!progress ? <button className="icon-button" onClick={onClose}><X size={17} /></button> : null}</div>
    <div className="mt-6 grid grid-cols-3 gap-3">{models.map((model) => <button disabled={Boolean(progress)} onClick={() => onSelect(model.id)} key={model.id} className={`rounded-xl border p-3 text-left transition ${selected === model.id ? 'border-violet-400 bg-violet-500/10' : 'border-white/[0.07] bg-black/20 hover:border-white/20'}`}><div className="text-sm font-medium">{model.id[0].toUpperCase() + model.id.slice(1)}</div><div className="mt-1 text-xs text-slate-500">{formatBytes(model.size)}</div>{model.installed ? <div className="mt-2 text-[10px] font-bold uppercase text-emerald-400">Установлена</div> : null}</button>)}</div>
    <div className="mt-5 rounded-xl bg-black/20 p-4"><div className="font-medium">{active.name}</div><div className="mt-1 text-sm text-slate-500">{active.description}</div></div>
    {progress ? <div className="mt-5"><div className="mb-2 flex justify-between text-xs text-slate-400"><span>Загрузка модели</span><span>{formatBytes(progress.received)}{progress.total ? ` / ${formatBytes(progress.total)}` : ''}</span></div><div className="progress-track"><div style={{ width: `${progress.progress ?? 10}%` }} /></div><button onClick={onCancel} className="secondary-button mt-4 w-full">Отменить</button></div> : <button disabled={active.installed} onClick={onDownload} className="primary-button mt-5 w-full"><Download size={17} />{active.installed ? 'Модель уже установлена' : 'Скачать модель'}</button>}
    {error ? <div className="error-box mt-4">{error}</div> : null}
  </div></div>;
}
