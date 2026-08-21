import type { AppSettings, ClipCount, ClipLengthPreset } from '../../shared/types';

const COUNTS: ClipCount[] = [3, 5, 10];
const LENGTHS: Array<{ id: ClipLengthPreset; label: string }> = [{ id: 'short', label: '15–30 сек' }, { id: 'medium', label: '30–60 сек' }, { id: 'long', label: '60–90 сек' }];

export function AnalysisSettings({ settings, onChange, disabled }: { settings: AppSettings; onChange: (patch: Partial<AppSettings>) => void; disabled?: boolean }) {
  return <div className="grid gap-4 md:grid-cols-3">
    <section className="card p-5"><div className="label">Количество моментов</div><div className="segmented">{COUNTS.map((count) => <button disabled={disabled} key={count} className={settings.clipCount === count ? 'selected' : ''} onClick={() => onChange({ clipCount: count })}>{count}</button>)}</div></section>
    <section className="card p-5"><div className="label">Длина клипа</div><div className="segmented">{LENGTHS.map((item) => <button disabled={disabled} key={item.id} className={settings.clipLengthPreset === item.id ? 'selected' : ''} onClick={() => onChange({ clipLengthPreset: item.id })}>{item.label}</button>)}</div></section>
    <section className="card p-5"><div className="label">Тип контента</div><select disabled={disabled} value={settings.contentType} onChange={(event) => onChange({ contentType: event.target.value as AppSettings['contentType'] })}><option value="auto">Auto</option><option value="gaming">Gaming</option><option value="dota2">Dota 2</option><option value="podcast">Podcast</option><option value="interview">Interview</option></select></section>
  </div>;
}
