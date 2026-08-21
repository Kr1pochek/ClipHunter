import { Captions, FolderOpen } from 'lucide-react';
import type { AppSettings, ModelInfo } from '../../shared/types';
import { SubtitlePreview } from './SubtitlePreview';

export function SubtitleSettings({ settings, models, onChange, onChooseFolder }: { settings: AppSettings; models: ModelInfo[]; onChange: (patch: Partial<AppSettings>) => void; onChooseFolder: () => void }) {
  const model = models.find((item) => item.id === settings.whisperModel);
  return <section className="card p-6"><div className="mb-5 flex items-center justify-between"><div className="flex items-center gap-3"><Captions className="text-violet-400" size={20} /><div><div className="font-medium">Автоматические субтитры</div><div className="text-xs text-slate-500">Речь распознаётся локально</div></div></div><button onClick={() => onChange({ subtitlesEnabled: !settings.subtitlesEnabled })} className={`toggle ${settings.subtitlesEnabled ? 'toggle-on' : ''}`}><span /></button></div>
    {settings.subtitlesEnabled ? <div className="grid gap-4 border-t border-white/[0.06] pt-5 md:grid-cols-3">
      <Field label="Режим"><select value={settings.subtitleMode} onChange={(e) => onChange({ subtitleMode: e.target.value as AppSettings['subtitleMode'] })}><option value="classic">Classic</option><option value="dynamic">Dynamic</option><option value="wordHighlight">Word Highlight</option></select></Field>
      <Field label="Стиль"><select value={settings.subtitleStyle} onChange={(e) => onChange({ subtitleStyle: e.target.value as AppSettings['subtitleStyle'] })}><option value="shorts">Shorts</option><option value="classic">Classic</option><option value="minimal">Minimal</option><option value="bold">Bold</option><option value="karaoke">Karaoke</option></select></Field>
      <Field label="Язык"><select value={settings.transcriptionLanguage} onChange={(e) => onChange({ transcriptionLanguage: e.target.value as AppSettings['transcriptionLanguage'] })}><option value="auto">Auto</option><option value="ru">Русский</option><option value="en">English</option><option value="kk">Қазақша</option></select></Field>
      <div className="md:col-span-3 rounded-xl border border-white/[0.06] bg-black/20 p-4 text-sm"><div className="flex justify-between"><span className="text-slate-400">Whisper: {model?.name ?? settings.whisperModel}</span><span className={model?.installed ? 'text-emerald-400' : 'text-amber-400'}>{model?.installed ? 'Модель готова' : 'Требуется загрузка'}</span></div><SubtitlePreview settings={settings} /></div>
    </div> : null}
    <div className="mt-5 border-t border-white/[0.06] pt-5"><div className="label">Папка сохранения</div><button onClick={onChooseFolder} className="flex w-full items-center gap-3 rounded-xl border border-white/[0.07] bg-black/20 px-4 py-3 text-left text-sm text-slate-300 transition hover:border-violet-400/30"><FolderOpen size={17} className="text-violet-400" /><span className="min-w-0 flex-1 truncate">{settings.outputDirectory || 'Видео\\ClipHunter'}</span><span className="text-xs text-violet-300">Изменить</span></button></div>
  </section>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label><span className="label">{label}</span>{children}</label>; }
