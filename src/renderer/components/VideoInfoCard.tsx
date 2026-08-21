import { Clock3, UserRound } from 'lucide-react';
import type { VideoInfo } from '../../shared/types';
import { formatTime } from '../utils/format';

export function VideoInfoCard({ video }: { video: VideoInfo }) {
  return <section className="card overflow-hidden"><div className="flex min-h-44">
    <div className="w-72 shrink-0 bg-slate-900">{video.thumbnail ? <img src={video.thumbnail} alt="Превью видео" className="h-full w-full object-cover" /> : null}</div>
    <div className="flex min-w-0 flex-col justify-center p-6"><div className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-violet-400">Видео найдено</div><h2 className="line-clamp-2 text-xl font-semibold leading-snug">{video.title}</h2><div className="mt-5 flex gap-5 text-sm text-slate-400"><span className="flex items-center gap-2"><UserRound size={15} />{video.channel || 'Неизвестный канал'}</span><span className="flex items-center gap-2"><Clock3 size={15} />{formatTime(video.duration)}</span></div></div>
  </div></section>;
}
