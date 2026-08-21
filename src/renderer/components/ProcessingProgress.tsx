import { LoaderCircle, Square } from 'lucide-react';
import type { ProcessingProgress as Progress } from '../../shared/types';

const STAGES = ['Загрузка', 'Нарезка', 'Речь', 'Субтитры', 'Рендер'];

export function ProcessingProgress({ progress, onCancel }: { progress?: Progress; onCancel: () => void }) {
  return <div className="mx-auto max-w-2xl pt-20 text-center"><div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-violet-500/10 text-violet-400"><LoaderCircle size={38} className="animate-spin" /></div><div className="mt-8 text-xs font-semibold uppercase tracking-[.2em] text-violet-400">Обработка видео</div><h1 className="mt-3 text-3xl font-semibold">{progress?.message || 'Подготовка…'}</h1>{progress?.clipIndex ? <p className="mt-3 text-slate-500">Клип {progress.clipIndex} из {progress.totalClips}</p> : null}
    <div className="card mt-10 p-6 text-left"><div className="mb-3 flex justify-between text-sm"><span className="text-slate-400">Текущий этап</span><span>{progress?.progress !== undefined ? `${Math.round(progress.progress)}%` : 'Выполняется'}</span></div><div className={`progress-track ${progress?.progress === undefined ? 'indeterminate' : ''}`}><div style={progress?.progress !== undefined ? { width: `${progress.progress}%` } : undefined} /></div><div className="mt-6 grid grid-cols-5 gap-2">{STAGES.map((stage) => <div key={stage} className="rounded-lg border border-white/[0.05] bg-black/20 py-2 text-center text-[10px] text-slate-500">{stage}</div>)}</div></div>
    <button onClick={onCancel} className="secondary-button mt-7"><Square size={15} />Отменить задачу</button><p className="mt-4 text-xs text-slate-600">Не закрывайте приложение до завершения обработки.</p>
  </div>;
}
