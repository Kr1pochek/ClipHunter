import Store from 'electron-store';
import type { PublicationRecord } from '../../shared/types';

interface HistorySchema { records: PublicationRecord[] }
const store = new Store<HistorySchema>({ name: 'publication-history', defaults: { records: [] } });

export function getPublicationHistory(): PublicationRecord[] { return store.get('records'); }
export function savePublicationRecord(record: PublicationRecord): void {
  const records = getPublicationHistory().filter((item) => !(item.clipId === record.clipId && item.accountId === record.accountId));
  store.set('records', [record, ...records].slice(0, 2000));
}
export function completedDuplicates(clipId: string, accountIds: string[]): string[] {
  const selected = new Set(accountIds);
  return getPublicationHistory().filter((record) => record.clipId === clipId && record.status === 'completed' && selected.has(record.accountId)).map((record) => record.accountId);
}
