import { useEffect, useState } from 'react';
import { CheckCircle2, Link2, Plus, Trash2, Youtube } from 'lucide-react';
import type { ChannelGroup, YouTubeAccountPublic, YouTubeOAuthStatus } from '../../shared/types';
import { readableError } from '../utils/format';

export function YouTubeAccountsSettings() {
  const [status, setStatus] = useState<YouTubeOAuthStatus>();
  const [accounts, setAccounts] = useState<YouTubeAccountPublic[]>([]);
  const [groups, setGroups] = useState<ChannelGroup[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [groupName, setGroupName] = useState('');
  const [groupAccounts, setGroupAccounts] = useState<string[]>([]);

  async function refresh() {
    const [oauth, nextAccounts, nextGroups] = await Promise.all([window.cliphunter.getYouTubeOAuthStatus(), window.cliphunter.getYouTubeAccounts(), window.cliphunter.getChannelGroups()]);
    setStatus(oauth); setAccounts(nextAccounts); setGroups(nextGroups);
  }
  useEffect(() => { void refresh().catch((reason) => setError(readableError(reason))); }, []);

  async function run(operation: () => Promise<unknown>) {
    setBusy(true); setError(undefined);
    try { await operation(); await refresh(); } catch (reason) { setError(readableError(reason)); }
    finally { setBusy(false); }
  }

  return <div><h2 className="section-title">YouTube-аккаунты</h2><div className="card p-5">
    <div className="flex items-center justify-between"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-red-500/10 text-red-400"><Youtube size={20} /></div><div><div className="font-medium">YouTube Data API</div><div className="text-xs text-slate-500">OAuth tokens защищены Windows safeStorage</div></div></div><span className={`text-xs ${status?.configured ? 'text-emerald-400' : 'text-amber-400'}`}>{status?.configured ? `OAuth настроен · ${status.clientIdHint}` : 'Требуется OAuth Client JSON'}</span></div>
    {!status?.configured ? <div className="mt-5 rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-4 text-sm text-slate-400"><p>Создайте OAuth Client типа <b className="text-slate-200">Desktop app</b> в Google Cloud, включите YouTube Data API и импортируйте JSON.</p><button disabled={busy || !status?.secureStorageAvailable} onClick={() => void run(() => window.cliphunter.configureYouTubeOAuth())} className="secondary-button mt-3"><Link2 size={15} />Импортировать OAuth JSON</button></div> : <button disabled={busy} onClick={() => void run(() => window.cliphunter.connectYouTubeAccount())} className="primary-button mt-5"><Plus size={16} />Подключить канал</button>}
    <div className="mt-5 space-y-3">{accounts.map((account) => <div key={account.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-black/20 p-3">{account.thumbnail ? <img src={account.thumbnail} className="h-10 w-10 rounded-full" alt="" /> : <div className="h-10 w-10 rounded-full bg-slate-800" />}<div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{account.channelTitle}</div><div className="text-xs text-slate-500">{account.handle || account.channelId}</div></div><div className={`flex items-center gap-1 text-xs ${account.connected ? 'text-emerald-400' : 'text-amber-400'}`}><CheckCircle2 size={14} />{account.connected ? 'Подключено' : 'Нужен повторный вход'}</div><button className="icon-button" title="Отключить" onClick={() => { if (confirm(`Отключить ${account.channelTitle}? Видео на YouTube удалены не будут.`)) void run(() => window.cliphunter.disconnectYouTubeAccount(account.id)); }}><Trash2 size={14} /></button></div>)}</div>
    {accounts.length > 1 ? <div className="mt-6 border-t border-white/[0.06] pt-5"><div className="label">Новая группа каналов</div><input value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Все Dota каналы" className="h-10 w-full rounded-xl border border-white/[0.07] bg-black/20 px-3 text-sm outline-none" /><div className="mt-3 flex flex-wrap gap-2">{accounts.map((account) => <button key={account.id} onClick={() => setGroupAccounts((current) => current.includes(account.id) ? current.filter((id) => id !== account.id) : [...current, account.id])} className={`rounded-lg border px-3 py-2 text-xs ${groupAccounts.includes(account.id) ? 'border-violet-400 bg-violet-500/10 text-violet-300' : 'border-white/[0.07] text-slate-500'}`}>{account.channelTitle}</button>)}</div><button disabled={!groupName.trim() || !groupAccounts.length || busy} onClick={() => void run(async () => { await window.cliphunter.saveChannelGroup({ name: groupName, accountIds: groupAccounts }); setGroupName(''); setGroupAccounts([]); })} className="secondary-button mt-3">Сохранить группу</button></div> : null}
    {groups.length ? <div className="mt-4 flex flex-wrap gap-2">{groups.map((group) => <span key={group.id} className="inline-flex items-center gap-2 rounded-lg bg-white/[0.04] px-3 py-2 text-xs text-slate-400">{group.name} · {group.accountIds.length}<button onClick={() => void run(() => window.cliphunter.deleteChannelGroup(group.id))}><Trash2 size={12} /></button></span>)}</div> : null}
    {error ? <div className="error-box mt-4">{error}</div> : null}
  </div></div>;
}
