import { safeStorage } from 'electron';
import { AppError } from '../errors';

export function isSecureStorageAvailable(): boolean { return safeStorage.isEncryptionAvailable(); }

export function encryptSecret(value: string): string {
  if (!isSecureStorageAvailable()) throw new AppError('Системное шифрование Windows недоступно. Нельзя безопасно сохранить YouTube credentials.');
  return safeStorage.encryptString(value).toString('base64');
}

export function decryptSecret(value: string): string {
  if (!isSecureStorageAvailable()) throw new AppError('Системное шифрование Windows недоступно.');
  try { return safeStorage.decryptString(Buffer.from(value, 'base64')); }
  catch (error) { throw new AppError('Не удалось расшифровать YouTube credentials. Подключите аккаунт повторно.', String(error)); }
}
