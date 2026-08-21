import { Search, Youtube } from 'lucide-react';

export function VideoUrlInput({ value, onChange, onSubmit, loading }: { value: string; onChange: (value: string) => void; onSubmit: () => void; loading: boolean }) {
  return <div className="card p-2">
    <div className="flex items-center gap-3 rounded-xl bg-[#090c14] px-4">
      <Youtube className="shrink-0 text-red-400" size={22} />
      <input aria-label="Ссылка YouTube" value={value} disabled={loading} onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') onSubmit(); }} placeholder="https://youtube.com/watch?v=..." className="h-14 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-600" />
      <button onClick={onSubmit} disabled={loading || !value.trim()} className="primary-button min-w-36"><Search size={17} />{loading ? 'Анализ…' : 'Анализировать'}</button>
    </div>
  </div>;
}
