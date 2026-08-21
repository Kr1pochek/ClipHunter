import Store from 'electron-store';
import type { AppSettings } from '../shared/types';
import { DEFAULT_SETTINGS } from '../shared/constants';

const store = new Store<AppSettings>({ name: 'settings', defaults: DEFAULT_SETTINGS });

export function getSettings(): AppSettings { return { ...DEFAULT_SETTINGS, ...store.store }; }
export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const next = { ...getSettings(), ...patch };
  store.store = next;
  return next;
}
