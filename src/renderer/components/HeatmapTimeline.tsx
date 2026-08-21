import type { ClipCandidate, HeatmapPoint } from '../../shared/types';
import { formatTime } from '../utils/format';

export function HeatmapTimeline({ duration, heatmap, clips }: { duration: number; heatmap: HeatmapPoint[]; clips: ClipCandidate[] }) {
  const bars = heatmap.length > 180 ? heatmap.filter((_, index) => index % Math.ceil(heatmap.length / 180) === 0) : heatmap;
  return <section className="card p-6"><div className="mb-5 flex items-center justify-between"><div><div className="label mb-1">Most Replayed</div><div className="text-sm text-slate-500">Интерес аудитории по времени видео</div></div><div className="text-xs text-slate-500">{heatmap.length} точек</div></div>
    <div className="relative h-28 overflow-hidden rounded-xl border border-white/[0.06] bg-[#080b12] px-3 pt-5">
      <div className="flex h-16 items-end gap-px">{bars.map((point, index) => <div key={`${point.startTime}-${index}`} className="min-w-px flex-1 rounded-t bg-gradient-to-t from-violet-700/60 to-fuchsia-400" style={{ height: `${Math.max(4, point.score * 100)}%`, opacity: 0.3 + point.score * 0.7 }} />)}</div>
      {clips.map((clip, index) => <div key={clip.id} className="absolute bottom-0 top-0 border-x border-emerald-400/50 bg-emerald-400/10" style={{ left: `${clip.startTime / duration * 100}%`, width: `${Math.max(0.3, (clip.endTime - clip.startTime) / duration * 100)}%` }}><span className="absolute left-1/2 top-1 -translate-x-1/2 text-[10px] font-bold text-emerald-300">#{index + 1}</span></div>)}
    </div><div className="mt-2 flex justify-between text-xs text-slate-600"><span>00:00</span><span>{formatTime(duration)}</span></div>
  </section>;
}
