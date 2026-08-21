import { Clapperboard, Home, Settings, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';

export type Page = 'home' | 'settings';

export function Layout({ page, setPage, busy, children }: { page: Page; setPage: (page: Page) => void; busy: boolean; children: ReactNode }) {
  return <div className="min-h-screen bg-[#070910] text-slate-100">
    <div className="fixed inset-y-0 left-0 w-64 border-r border-white/[0.07] bg-[#0a0d15]/95 px-4 py-6">
      <div className="mb-9 flex items-center gap-3 px-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-violet-900/30"><Clapperboard size={21} /></div>
        <div><div className="font-semibold tracking-tight">ClipHunter</div><div className="text-xs text-slate-500">Local video studio</div></div>
      </div>
      <nav className="space-y-1">
        <button disabled={busy} onClick={() => setPage('home')} className={`nav-button ${page === 'home' ? 'nav-active' : ''}`}><Home size={18} />Главная</button>
        <button disabled={busy} onClick={() => setPage('settings')} className={`nav-button ${page === 'settings' ? 'nav-active' : ''}`}><Settings size={18} />Настройки</button>
      </nav>
      <div className="absolute bottom-6 left-4 right-4 rounded-xl border border-violet-400/10 bg-violet-500/[0.06] p-3 text-xs leading-relaxed text-slate-400">
        <div className="mb-1 flex items-center gap-2 text-violet-300"><Sparkles size={14} /> Всё локально</div>
        Видео и речь обрабатываются на вашем компьютере.
      </div>
    </div>
    <main className="ml-64 min-h-screen"><div className="mx-auto max-w-6xl px-10 py-10">{children}</div></main>
  </div>;
}
