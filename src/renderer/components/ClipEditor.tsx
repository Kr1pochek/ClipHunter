import { useEffect, useState } from 'react';
import { ArrowLeft, FolderOpen, Save, Send, Trash2 } from 'lucide-react';
import type { ClipEditData, OutputClip, SubtitleMode, SubtitleStyle } from '../../shared/types';
import { readableError } from '../utils/format';

function fileUrl(path: string): string { return encodeURI(`file:///${path.replace(/\\/g, '/')}`); }

export function ClipEditor({ clip, onBack, onSaved, onDiscard, onPublish }: { clip: OutputClip; onBack: () => void; onSaved: (clip: OutputClip) => void; onDiscard: () => void; onPublish: (clip: OutputClip) => void }) {
  const [data, setData] = useState<ClipEditData>();
  const [current, setCurrent] = useState(clip);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [subtitleText, setSubtitleText] = useState('');
  const [style, setStyle] = useState<SubtitleStyle>('shorts');
  const [mode, setMode] = useState<SubtitleMode>('wordHighlight');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!clip.editProjectId) { setError('Для этого клипа не сохранились данные редактирования. Сам MP4 остаётся доступен.'); return; }
    void window.cliphunter.getClipEditData(clip.editProjectId).then((next) => {
      setData(next); setTrimEnd(next.duration); setSubtitleText(next.subtitleText); setStyle(next.subtitleStyle); setMode(next.subtitleMode);
    }).catch((reason) => setError(readableError(reason)));
  }, [clip.editProjectId]);

  async function save() {
    if (!data) return;
    setBusy(true); setError(undefined); setSavedNotice(false);
    try {
      const next = await window.cliphunter.renderClipEdit({ projectId: data.projectId, trimStart, trimEnd, subtitleText, subtitleStyle: style, subtitleMode: mode });
      setCurrent(next); setSavedNotice(true); onSaved(next);
    } catch (reason) { setError(readableError(reason)); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-5xl"><button className="secondary-button mb-5" onClick={onBack} disabled={busy}><ArrowLeft size={15} />Все клипы</button>
    <div className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]"><section className="space-y-5"><div className="card overflow-hidden"><video key={current.path} src={fileUrl(current.path)} controls autoPlay={false} preload="metadata" className="aspect-video w-full bg-black object-contain" /><div className="flex items-center justify-between gap-3 p-4"><div className="min-w-0"><div className="truncate text-sm font-medium">{current.name}</div><div className="mt-1 text-xs text-slate-500">Готовый MP4 · H.264 / AAC</div></div><button className="secondary-button" onClick={() => void window.cliphunter.showItemInFolder(current.path)}><FolderOpen size={14} />На диске</button></div></div>
      <div className="card p-5"><h2 className="font-semibold">Границы клипа</h2><p className="mt-1 text-xs text-slate-500">Можно укоротить готовый фрагмент. Сохранение создаёт новый MP4 и не перезаписывает исходный.</p><div className="mt-4 grid grid-cols-2 gap-3"><label><span className="label">Начало, сек</span><input className="field" type="number" min={0} max={Math.max(0, (data?.duration ?? 1) - 1)} step="0.1" value={trimStart} onChange={(event) => setTrimStart(Number(event.target.value))} /></label><label><span className="label">Конец, сек</span><input className="field" type="number" min={1} max={data?.duration ?? 1} step="0.1" value={trimEnd} onChange={(event) => setTrimEnd(Number(event.target.value))} /></label></div></div>
    </section><section className="space-y-5"><div className="card p-5"><h2 className="font-semibold">Субтитры</h2>{data?.hasSubtitles ? <><p className="mt-1 text-xs text-slate-500">Исправляйте текст в формате SRT, сохраняя таймкоды.</p><textarea rows={13} className="field mt-4 resize-y py-3 font-mono text-xs" value={subtitleText} onChange={(event) => setSubtitleText(event.target.value)} /><div className="mt-4 grid grid-cols-2 gap-3"><label><span className="label">Стиль</span><select value={style} onChange={(event) => setStyle(event.target.value as SubtitleStyle)}><option value="classic">Classic</option><option value="shorts">Shorts</option><option value="minimal">Minimal</option><option value="bold">Bold</option><option value="karaoke">Karaoke</option></select></label><label><span className="label">Режим</span><select value={mode} onChange={(event) => setMode(event.target.value as SubtitleMode)}><option value="classic">Classic</option><option value="dynamic">Dynamic</option><option value="wordHighlight">Word Highlight</option></select></label></div><p className="mt-3 text-[11px] leading-relaxed text-slate-600">Word Highlight использует только реальные тайминги Whisper. После изменения слов выберите Classic или Dynamic.</p></> : <p className="mt-4 rounded-xl border border-white/[0.06] p-4 text-sm text-slate-500">Клип создан без распознанной речи. Можно изменить его границы.</p>}</div>
      {error ? <div className="error-box">{error}</div> : null}{savedNotice ? <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-3 text-sm text-emerald-300">Новая версия сохранена рядом с исходным клипом.</div> : null}
      <div className="card p-4"><button disabled={!data || busy} className="primary-button w-full" onClick={() => void save()}><Save size={16} />{busy ? 'Рендеринг…' : 'Сохранить изменения'}</button><button disabled={busy} className="secondary-button mt-3 w-full" onClick={() => onPublish(current)}><Send size={15} />Подготовить к публикации</button><button disabled={busy} className="mt-3 inline-flex w-full items-center justify-center gap-2 py-2 text-xs text-red-300/70 hover:text-red-300" onClick={() => { if (confirm('Убрать клип из текущих результатов? Файл на диске удалён не будет.')) onDiscard(); }}><Trash2 size={14} />Отказаться от клипа</button></div>
    </section></div>
  </div>;
}
