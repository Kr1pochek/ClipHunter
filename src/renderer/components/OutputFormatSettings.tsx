import { Crop, Frame, Smartphone } from 'lucide-react';
import type { AppSettings, VideoFormat } from '../../shared/types';

const FORMATS: Array<{ id: VideoFormat; label: string; detail: string; ratio: string }> = [
  { id: 'original', label: 'Оригинал', detail: 'Без изменения', ratio: 'aspect-video' },
  { id: 'vertical', label: 'Shorts / Reels', detail: '1080 × 1920 · 9:16', ratio: 'aspect-[9/16]' },
  { id: 'portrait', label: 'Портрет', detail: '1080 × 1350 · 4:5', ratio: 'aspect-[4/5]' },
  { id: 'square', label: 'Квадрат', detail: '1080 × 1080 · 1:1', ratio: 'aspect-square' },
  { id: 'landscape', label: 'YouTube', detail: '1920 × 1080 · 16:9', ratio: 'aspect-video' },
];

export function OutputFormatSettings({ settings, onChange }: { settings: AppSettings; onChange: (patch: Partial<AppSettings>) => void }) {
  return <section className="card p-6"><div className="mb-5 flex items-center gap-3"><Smartphone className="text-violet-400" size={20} /><div><div className="font-medium">Формат готового видео</div><div className="text-xs text-slate-500">Реальное разрешение и соотношение сторон MP4</div></div></div>
    <div className="grid grid-cols-5 gap-3">{FORMATS.map((format) => <button key={format.id} onClick={() => onChange({ videoFormat: format.id })} className={`flex min-h-28 flex-col items-center justify-center rounded-xl border p-3 text-center transition ${settings.videoFormat === format.id ? 'border-violet-400/60 bg-violet-500/10 text-violet-200' : 'border-white/[0.06] bg-black/20 text-slate-500 hover:border-white/[0.12]'}`}><span className={`mb-2 block max-h-12 w-8 rounded border ${format.ratio} ${settings.videoFormat === format.id ? 'border-violet-300 bg-violet-400/15' : 'border-slate-700 bg-slate-800'}`} /><span className="text-xs font-medium">{format.label}</span><span className="mt-1 text-[10px] opacity-65">{format.detail}</span></button>)}</div>
    {settings.videoFormat !== 'original' ? <div className="mt-4 grid grid-cols-2 gap-3"><button onClick={() => onChange({ videoFit: 'blur' })} className={`rounded-xl border p-3 text-left text-xs ${settings.videoFit === 'blur' ? 'border-violet-400/50 bg-violet-500/[0.07] text-violet-200' : 'border-white/[0.06] text-slate-500'}`}><span className="flex items-center gap-2 font-medium"><Frame size={15} />Вписать целиком</span><span className="mt-1 block opacity-65">Видео полностью в кадре, свободное место заполняется размытым фоном.</span></button><button onClick={() => onChange({ videoFit: 'crop' })} className={`rounded-xl border p-3 text-left text-xs ${settings.videoFit === 'crop' ? 'border-violet-400/50 bg-violet-500/[0.07] text-violet-200' : 'border-white/[0.06] text-slate-500'}`}><span className="flex items-center gap-2 font-medium"><Crop size={15} />Заполнить кадр</span><span className="mt-1 block opacity-65">Без полей, но края исходного видео будут обрезаны по центру.</span></button></div> : null}
  </section>;
}
