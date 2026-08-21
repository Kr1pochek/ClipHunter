import type { AppSettings } from '../../shared/types';

export function SubtitlePreview({ settings }: { settings: AppSettings }) {
  const dynamic = settings.subtitleMode !== 'classic';
  const portrait = settings.videoFormat === 'vertical' || settings.videoFormat === 'portrait';
  const ratio = settings.videoFormat === 'vertical' ? 'aspect-[9/16]' : settings.videoFormat === 'portrait' ? 'aspect-[4/5]' : settings.videoFormat === 'square' ? 'aspect-square' : 'aspect-video';
  return <div className={`relative mx-auto mt-4 max-h-64 overflow-hidden rounded-xl border border-white/[0.07] bg-gradient-to-b from-slate-800 to-slate-950 ${ratio} ${portrait ? 'w-36' : 'w-full'}`}>
    <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 30% 30%, #8b5cf6 0, transparent 35%)' }} />
    <div className={`absolute ${portrait ? 'bottom-[20%]' : 'bottom-[12%]'} left-1/2 w-[86%] -translate-x-1/2 text-center font-bold [text-shadow:0_2px_5px_#000,0_0_2px_#000] ${settings.subtitleStyle === 'minimal' ? 'text-base font-medium' : portrait ? 'text-base' : 'text-xl'} ${dynamic ? 'uppercase' : ''}`}>
      {settings.subtitleMode === 'wordHighlight' ? <><span className="text-amber-300">Лучшие</span> моменты видео</> : dynamic ? 'ЛУЧШИЕ МОМЕНТЫ' : 'Лучшие моменты видео автоматически'}</div>
    <div className="absolute left-3 top-3 rounded bg-black/40 px-2 py-1 text-[9px] uppercase tracking-wider text-slate-400">Предпросмотр стиля</div>
  </div>;
}
