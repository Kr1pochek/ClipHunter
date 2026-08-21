import Store from 'electron-store';
import type { ChannelGroup, YouTubeAccountPublic } from '../../shared/types';

export interface YouTubeAccountRecord extends YouTubeAccountPublic { encryptedRefreshToken: string }

interface AccountStoreSchema {
  accounts: YouTubeAccountRecord[];
  groups: ChannelGroup[];
  encryptedOAuthCredentials?: string;
}

const store = new Store<AccountStoreSchema>({ name: 'youtube-accounts', defaults: { accounts: [], groups: [] } });

export function getAccountRecords(): YouTubeAccountRecord[] { return store.get('accounts'); }
export function getPublicAccounts(): YouTubeAccountPublic[] { return getAccountRecords().map(({ encryptedRefreshToken: _secret, ...account }) => account); }
export function saveAccount(record: YouTubeAccountRecord): void {
  const accounts = getAccountRecords().filter((account) => account.id !== record.id && account.channelId !== record.channelId);
  store.set('accounts', [...accounts, record]);
}
export function updateAccount(accountId: string, patch: Partial<YouTubeAccountRecord>): void {
  store.set('accounts', getAccountRecords().map((account) => account.id === accountId ? { ...account, ...patch } : account));
}
export function removeAccount(accountId: string): void {
  store.set('accounts', getAccountRecords().filter((account) => account.id !== accountId));
  store.set('groups', getGroups().map((group) => ({ ...group, accountIds: group.accountIds.filter((id) => id !== accountId) })));
}
export function getEncryptedCredentials(): string | undefined { return store.get('encryptedOAuthCredentials'); }
export function setEncryptedCredentials(value: string): void { store.set('encryptedOAuthCredentials', value); }
export function getGroups(): ChannelGroup[] { return store.get('groups'); }
export function saveGroup(group: ChannelGroup): ChannelGroup[] {
  store.set('groups', [...getGroups().filter((item) => item.id !== group.id), group]);
  return getGroups();
}
export function removeGroup(groupId: string): ChannelGroup[] { store.set('groups', getGroups().filter((group) => group.id !== groupId)); return getGroups(); }
