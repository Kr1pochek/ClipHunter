import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, LoaderCircle, RotateCcw, Send, StopCircle, Youtube } from 'lucide-react';
import type { ChannelGroup, OutputClip, PublicationMetadata, UploadProgress, UploadRequest, UploadResult, YouTubeAccountPublic } from '../../shared/types';
import { readableError } from '../utils/format';

const DEFAULT_METADATA: PublicationMetadata = {
  title: '', description: '', tags: [], categoryId: '22', privacyStatus: 'private',
};

function fileUrl(path: string): string {
  return encodeURI(`file:///${path.replace(/\\/g, '/')}`);
}

function MetadataEditor({ value, onChange, compact = false }: { value: PublicationMetadata; onChange: (value: PublicationMetadata) => void; compact?: boolean }) {
  return <div className="space-y-3">
    <label className="block"><span className="label">Название</span><input maxLength={100} value={value.title} onChange={(event) => onChange({ ...value, title: event.target.value })} className="field" placeholder="Название ролика" /><span className="mt-1 block text-right text-[10px] text-slate-600">{value.title.length}/100</span></label>
    <label className="block"><span className="label">Описание</span><textarea maxLength={5000} rows={compact ? 3 : 6} value={value.description} onChange={(event) => onChange({ ...value, description: event.target.value })} className="field resize-y py-3" placeholder="Описание для YouTube" /></label>
    <label className="block"><span className="label">Теги через запятую</span><input value={value.tags.join(', ')} onChange={(event) => onChange({ ...value, tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean) })} className="field" placeholder="shorts, gaming, dota 2" /></label>
    <div className="grid grid-cols-2 gap-3"><label><span className="label">Категория</span><select value={value.categoryId} onChange={(event) => onChange({ ...value, categoryId: event.target.value })} className="field"><option value="20">Компьютерные игры</option><option value="22">Люди и блоги</option><option value="24">Развлечения</option><option value="25">Новости и политика</option><option value="27">Образование</option><option value="28">Наука и технологии</option></select></label><label><span className="label">Доступ</span><select value={value.privacyStatus} onChange={(event) => onChange({ ...value, privacyStatus: event.target.value as PublicationMetadata['privacyStatus'] })} className="field"><option value="private">Приватное</option><option value="unlisted">По ссылке</option><option value="public">Публичное</option></select></label></div>
  </div>;
}

export function PublicationPanel({ clip, onBack }: { clip: OutputClip; onBack: () => void }) {
  const [accounts, setAccounts] = useState<YouTubeAccountPublic[]>([]);
  const [groups, setGroups] = useState<ChannelGroup[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [metadata, setMetadata] = useState<PublicationMetadata>({ ...DEFAULT_METADATA, title: clip.name.replace(/\.mp4$/i, '') });
  const [customized, setCustomized] = useState<string[]>([]);
  const [perAccount, setPerAccount] = useState<Record<string, PublicationMetadata>>({});
  const [items, setItems] = useState<Record<string, UploadProgress>>({});
  const [result, setResult] = useState<UploadResult>();
  const [busy, setBusy] = useState(false);
  const [jobId, setJobId] = useState<string>();
  const [error, setError] = useState<string>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [duplicates, setDuplicates] = useState<string[]>([]);
  const [allowDuplicates, setAllowDuplicates] = useState(false);

  useEffect(() => {
    void Promise.all([window.cliphunter.getYouTubeAccounts(), window.cliphunter.getChannelGroups()]).then(([nextAccounts, nextGroups]) => {
      setAccounts(nextAccounts); setGroups(nextGroups);
    }).catch((reason) => setError(readableError(reason)));
    return window.cliphunter.onUploadProgress((progress) => {
      setJobId(progress.jobId);
      setItems((current) => ({ ...current, [progress.accountId]: progress }));
    });
  }, []);

  const selectedAccounts = useMemo(() => accounts.filter((account) => selected.includes(account.id)), [accounts, selected]);
  const failedIds = useMemo(() => Object.values(items).filter((item) => item.status === 'error').map((item) => item.accountId), [items]);

  function toggleAccount(accountId: string) {
    setSelected((current) => current.includes(accountId) ? current.filter((id) => id !== accountId) : [...current, accountId]);
  }

  async function prepareConfirmation() {
    setError(undefined);
    if (!metadata.title.trim()) { setError('Введите название видео.'); return; }
    if (!selected.length) { setError('Выберите хотя бы один подключённый канал.'); return; }
    try {
      setDuplicates(await window.cliphunter.checkPublicationDuplicates(clip.path, selected));
      setAllowDuplicates(false); setConfirmed(false); setConfirmOpen(true);
    } catch (reason) { setError(readableError(reason)); }
  }

  async function upload(accountIds = selected) {
    setConfirmOpen(false); setBusy(true); setError(undefined); setResult(undefined); setItems({});
    const request: UploadRequest = {
      clipId: clip.path,
      filePath: clip.path,
      accountIds,
      sharedMetadata: metadata,
      perAccountMetadata: accountIds.filter((id) => customized.includes(id)).map((accountId) => ({ accountId, metadata: perAccount[accountId] ?? metadata })),
      allowDuplicateAccountIds: allowDuplicates ? duplicates : [],
    };
    try { setResult(await window.cliphunter.startUpload(request)); }
    catch (reason) { setError(readableError(reason)); }
    finally { setBusy(false); }
  }

  async function retryFailed() {
    setSelected(failedIds); setDuplicates([]); setAllowDuplicates(false); setConfirmed(false); setConfirmOpen(true);
  }

  return <div className="mx-auto max-w-5xl">
    <button className="secondary-button mb-5" onClick={onBack} disabled={busy}><ArrowLeft size={15} />К результатам</button>
    <div className="grid gap-5 lg:grid-cols-[1.05fr_.95fr]">
      <section className="space-y-5"><div className="card overflow-hidden"><video src={fileUrl(clip.path)} controls preload="metadata" className="aspect-video w-full bg-black object-contain" /><div className="flex items-center justify-between p-4"><div className="min-w-0"><div className="truncate text-sm font-medium">{clip.name}</div><div className="mt-1 text-xs text-slate-500">Файл будет загружен без дополнительного перекодирования</div></div></div></div>
        <div className="card p-5"><div className="mb-4 flex items-center gap-3"><Youtube className="text-red-400" size={20} /><div><h2 className="font-semibold">Каналы публикации</h2><p className="text-xs text-slate-500">Загрузка выполняется по одному каналу за раз</p></div></div>
          {!accounts.length ? <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-4 text-sm text-amber-100">Подключите YouTube-канал в Настройках приложения.</div> : null}
          {groups.length ? <div className="mb-3 flex flex-wrap gap-2">{groups.map((group) => <button key={group.id} disabled={busy} className="rounded-lg border border-white/[0.07] px-3 py-2 text-xs text-slate-400 hover:border-violet-400/50" onClick={() => setSelected(Array.from(new Set([...selected, ...group.accountIds.filter((id) => accounts.some((account) => account.id === id && account.connected))])))}>{group.name} · {group.accountIds.length}</button>)}</div> : null}
          <div className="space-y-2">{accounts.map((account) => { const progress = items[account.id]; return <div key={account.id} className={`rounded-xl border p-3 ${selected.includes(account.id) ? 'border-violet-400/50 bg-violet-500/[0.06]' : 'border-white/[0.06] bg-black/20'}`}><div className="flex items-center gap-3"><button disabled={busy || !account.connected} onClick={() => toggleAccount(account.id)} className={`h-5 w-5 rounded border ${selected.includes(account.id) ? 'border-violet-400 bg-violet-500' : 'border-slate-700'}`}>{selected.includes(account.id) ? '✓' : ''}</button>{account.thumbnail ? <img src={account.thumbnail} className="h-9 w-9 rounded-full" alt="" /> : <div className="h-9 w-9 rounded-full bg-slate-800" />}<div className="min-w-0 flex-1"><div className="truncate text-sm">{account.channelTitle}</div><div className="text-[11px] text-slate-500">{statusText(progress, account.connected)}</div></div>{progress?.status === 'completed' ? <CheckCircle2 size={18} className="text-emerald-400" /> : progress?.status === 'uploading' || progress?.status === 'authorizing' ? <LoaderCircle size={18} className="animate-spin text-violet-300" /> : null}</div>{progress?.status === 'uploading' ? <div className="mt-3"><div className="progress-track"><div style={{ width: `${progress.progress ?? 0}%` }} /></div><div className="mt-1 text-right text-[10px] text-slate-500">{formatBytes(progress.uploadedBytes)} / {formatBytes(progress.totalBytes)}</div></div> : null}{progress?.error ? <div className="mt-2 text-xs text-red-400">{progress.error}</div> : null}</div>; })}</div>
        </div>
      </section>
      <section className="space-y-5"><div className="card p-5"><h2 className="mb-4 font-semibold">Данные публикации</h2><MetadataEditor value={metadata} onChange={setMetadata} /></div>
        {selectedAccounts.length > 1 ? <div className="card p-5"><h2 className="font-semibold">Отдельные данные по каналам</h2><p className="mt-1 text-xs text-slate-500">Необязательно: переопределите название, описание и доступ.</p><div className="mt-4 space-y-3">{selectedAccounts.map((account) => <div key={account.id} className="rounded-xl border border-white/[0.06] p-3"><label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={customized.includes(account.id)} onChange={() => { setCustomized((current) => current.includes(account.id) ? current.filter((id) => id !== account.id) : [...current, account.id]); setPerAccount((current) => ({ ...current, [account.id]: current[account.id] ?? { ...metadata } })); }} />Свои данные для {account.channelTitle}</label>{customized.includes(account.id) ? <div className="mt-4"><MetadataEditor compact value={perAccount[account.id] ?? metadata} onChange={(value) => setPerAccount((current) => ({ ...current, [account.id]: value }))} /></div> : null}</div>)}</div></div> : null}
        {error ? <div className="error-box">{error}</div> : null}
        {result ? <div className={`rounded-xl border p-4 text-sm ${result.failed ? 'border-amber-400/20 bg-amber-400/[0.06] text-amber-100' : 'border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-100'}`}>Завершено: {result.completed}. Ошибок: {result.failed}.{result.cancelled ? ' Очередь отменена.' : ''}{failedIds.length ? <button className="secondary-button mt-3 w-full" onClick={() => void retryFailed()}><RotateCcw size={15} />Повторить только ошибки</button> : null}</div> : null}
        <div className="sticky bottom-5 card p-4">{busy ? <button className="secondary-button w-full text-red-300" onClick={() => void window.cliphunter.cancelUpload(jobId)}><StopCircle size={16} />Отменить очередь</button> : <button className="primary-button w-full" disabled={!selected.length || !accounts.length} onClick={() => void prepareConfirmation()}><Send size={16} />Проверить и загрузить</button>}<p className="mt-2 text-center text-[10px] text-slate-600">ClipHunter никогда не начинает публикацию без вашего подтверждения.</p></div>
      </section>
    </div>
    {confirmOpen ? <div className="modal-backdrop"><div className="modal-panel max-w-lg"><div className="flex items-start gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-400/10 text-amber-300"><AlertTriangle size={20} /></div><div><h2 className="text-lg font-semibold">Подтвердите публикацию</h2><p className="mt-1 text-sm text-slate-400">Файл «{clip.name}» будет последовательно загружен на {selected.length} {selected.length === 1 ? 'канал' : 'канала(ов)'}. Доступ: {privacyLabel(metadata.privacyStatus)}.</p></div></div>
      {duplicates.length ? <label className="mt-4 block rounded-xl border border-red-400/20 bg-red-400/[0.06] p-3 text-sm text-red-100"><div>Клип уже публиковался на: {duplicates.map((id) => accounts.find((account) => account.id === id)?.channelTitle ?? id).join(', ')}.</div><span className="mt-3 flex items-center gap-2"><input type="checkbox" checked={allowDuplicates} onChange={(event) => setAllowDuplicates(event.target.checked)} />Всё равно загрузить повторно</span></label> : null}
      <label className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.06] p-3 text-sm text-slate-300"><input className="mt-1" type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>Я проверил название, настройки доступа и выбранные каналы. Начать реальную загрузку на YouTube.</span></label>
      <div className="mt-5 flex justify-end gap-3"><button className="secondary-button" onClick={() => setConfirmOpen(false)}>Назад</button><button className="primary-button" disabled={!confirmed || (duplicates.length > 0 && !allowDuplicates)} onClick={() => void upload()}><Send size={15} />Начать загрузку</button></div></div></div> : null}
  </div>;
}

function statusText(progress: UploadProgress | undefined, connected: boolean): string {
  if (!connected) return 'Требуется повторная авторизация';
  if (!progress) return 'Готов к загрузке';
  return ({ waiting: 'В очереди', authorizing: 'Обновление доступа', uploading: `Загрузка ${Math.round(progress.progress ?? 0)}%`, processing: 'YouTube обрабатывает видео', completed: 'Опубликовано', error: 'Ошибка', cancelled: 'Отменено' })[progress.status];
}
function formatBytes(value: number): string { return value >= 1024 ** 3 ? `${(value / 1024 ** 3).toFixed(2)} ГБ` : `${(value / 1024 ** 2).toFixed(1)} МБ`; }
function privacyLabel(value: PublicationMetadata['privacyStatus']): string { return value === 'public' ? 'публичное' : value === 'unlisted' ? 'по ссылке' : 'приватное'; }
