import { Check, ExternalLink, Minus, Plus } from 'lucide-react';
import type { ClipCandidate } from '../../shared/types';
import { formatTime } from '../utils/format';

export function ClipCandidateCard({ clip, index, duration, onChange, onPreview }: { clip: ClipCandidate; index: number; duration: number; onChange: (clip: ClipCandidate) => void; onPreview: () => void }) {
  const adjust = (side: 'start' | 'end', delta: number) => {
    const startTime = side === 'start' ? Math.max(0, Math.min(clip.endTime - 1, clip.startTime + delta)) : clip.startTime;
    const endTime = side === 'end' ? Math.min(duration, Math.max(clip.startTime + 1, clip.endTime + delta)) : clip.endTime;
    onChange({ ...clip, startTime, endTime });
  };
  return <article className={`card p-5 transition ${clip.selected ? '' : 'opacity-55'}`}>
    <div className="flex items-start justify-between"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-violet-500/15 text-sm font-bold text-violet-300">#{index + 1}</div><div><div className="font-mono text-sm text-slate-200">{formatTime(clip.startTime)} — {formatTime(clip.endTime)}</div><div className="mt-1 text-xs text-slate-500">Интерес: <span className="text-emerald-400">{Math.round(clip.score * 100)}%</span></div></div></div>
      <button onClick={() => onChange({ ...clip, selected: !clip.selected })} className={`grid h-7 w-7 place-items-center rounded-lg border ${clip.selected ? 'border-violet-400 bg-violet-500 text-white' : 'border-slate-700'}`}>{clip.selected ? <Check size={15} /> : null}</button>
    </div>
    <div className="mt-3 flex gap-2 text-[10px] text-slate-500">{clip.heatmapScore !== undefined ? <span className="rounded bg-white/[0.04] px-2 py-1">Most Replayed {Math.round(clip.heatmapScore * 100)}%</span> : <span className="rounded bg-white/[0.04] px-2 py-1">Анализ содержимого</span>}{clip.contentScore !== undefined ? <span className="rounded bg-white/[0.04] px-2 py-1">Контент {Math.round(clip.contentScore * 100)}%</span> : null}</div>
    <div className="mt-5 grid grid-cols-2 gap-3"><TimeEditor label="Начало" value={formatTime(clip.startTime)} minus={() => adjust('start', -5)} plus={() => adjust('start', 5)} /><TimeEditor label="Конец" value={formatTime(clip.endTime)} minus={() => adjust('end', -5)} plus={() => adjust('end', 5)} /></div>
    <button onClick={onPreview} className="secondary-button mt-4 w-full"><ExternalLink size={15} />Предпросмотр в YouTube</button>
  </article>;
}

function TimeEditor({ label, value, minus, plus }: { label: string; value: string; minus: () => void; plus: () => void }) {
  return <div className="rounded-lg border border-white/[0.06] bg-black/20 p-2"><div className="mb-1 text-[10px] uppercase tracking-wider text-slate-600">{label}</div><div className="flex items-center justify-between"><button onClick={minus} className="icon-button"><Minus size={13} /></button><span className="font-mono text-xs">{value}</span><button onClick={plus} className="icon-button"><Plus size={13} /></button></div></div>;
}
