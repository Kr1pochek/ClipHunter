import { createServer } from 'node:http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { shell } from 'electron';
import type { YouTubeAccountPublic, YouTubeOAuthStatus } from '../../shared/types';
import { AppError } from '../errors';
import { log } from '../logger/logger';
import { decryptSecret, encryptSecret, isSecureStorageAvailable } from './secureStorage';
import { getAccountRecords, getEncryptedCredentials, getPublicAccounts, removeAccount, saveAccount, setEncryptedCredentials, updateAccount, type YouTubeAccountRecord } from './accountStore';

interface OAuthCredentials { clientId: string; clientSecret: string }
interface GoogleCredentialFile { installed?: { client_id?: string; client_secret?: string } }
interface TokenResponse { access_token?: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string }
interface ChannelResponse { items?: Array<{ id?: string; snippet?: { title?: string; customUrl?: string; thumbnails?: { default?: { url?: string } } } }> }

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPES = ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly'];

function credentials(): OAuthCredentials {
  const encrypted = getEncryptedCredentials();
  if (!encrypted) throw new AppError('Сначала настройте YouTube OAuth Client ID.');
  return JSON.parse(decryptSecret(encrypted)) as OAuthCredentials;
}

export async function configureOAuthFromFile(file: string): Promise<YouTubeOAuthStatus> {
  let parsed: GoogleCredentialFile;
  try { parsed = JSON.parse(await readFile(file, 'utf8')) as GoogleCredentialFile; }
  catch (error) { throw new AppError('Не удалось прочитать OAuth credentials JSON.', String(error)); }
  const clientId = parsed.installed?.client_id;
  const clientSecret = parsed.installed?.client_secret;
  if (!clientId || !clientSecret) throw new AppError('Выберите OAuth Client JSON типа Desktop app.');
  setEncryptedCredentials(encryptSecret(JSON.stringify({ clientId, clientSecret })));
  return getOAuthStatus();
}

export function getOAuthStatus(): YouTubeOAuthStatus {
  const encrypted = getEncryptedCredentials();
  if (!encrypted) return { configured: false, secureStorageAvailable: isSecureStorageAvailable() };
  try {
    const value = JSON.parse(decryptSecret(encrypted)) as OAuthCredentials;
    return { configured: true, secureStorageAvailable: isSecureStorageAvailable(), clientIdHint: `${value.clientId.slice(0, 12)}…` };
  } catch { return { configured: false, secureStorageAvailable: isSecureStorageAvailable() }; }
}

async function waitForAuthorizationCode(redirectPort: number, expectedState: string): Promise<{ code: string; redirectUri: string }> {
  const redirectUri = `http://127.0.0.1:${redirectPort}/oauth/callback`;
  return new Promise((resolve, reject) => {
    const server = createServer((request, response) => {
      const url = new URL(request.url ?? '/', redirectUri);
      if (url.pathname !== '/oauth/callback') { response.writeHead(404).end(); return; }
      const error = url.searchParams.get('error');
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      response.writeHead(error || !code || state !== expectedState ? 400 : 200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(error || !code || state !== expectedState
        ? '<h2>Авторизация не завершена</h2><p>Вернитесь в ClipHunter и повторите попытку.</p>'
        : '<h2>YouTube подключён</h2><p>Можно закрыть эту вкладку и вернуться в ClipHunter.</p>');
      server.close(); clearTimeout(timer);
      if (error) reject(new AppError(`Google OAuth: ${error}`));
      else if (!code || state !== expectedState) reject(new AppError('OAuth state не совпадает. Авторизация отменена для безопасности.'));
      else resolve({ code, redirectUri });
    });
    const timer = setTimeout(() => { server.close(); reject(new AppError('Время ожидания авторизации истекло.')); }, 180_000);
    server.on('error', (error) => { clearTimeout(timer); reject(new AppError('Не удалось запустить локальный OAuth callback.', error.message)); });
    server.listen(redirectPort, '127.0.0.1');
  });
}

async function exchangeCode(code: string, redirectUri: string, verifier: string): Promise<TokenResponse> {
  const oauth = credentials();
  const response = await fetch(TOKEN_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: oauth.clientId, client_secret: oauth.clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code', code_verifier: verifier }),
  });
  const token = await response.json() as TokenResponse;
  if (!response.ok || !token.access_token) throw new AppError('Google не выдал access token.', token.error_description ?? token.error);
  return token;
}

async function fetchChannel(accessToken: string): Promise<{ channelId: string; channelTitle: string; handle?: string; thumbnail?: string }> {
  const response = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: `Bearer ${accessToken}` } });
  const data = await response.json() as ChannelResponse;
  const channel = data.items?.[0];
  if (!response.ok || !channel?.id || !channel.snippet?.title) throw new AppError('Не удалось получить YouTube-канал. У аккаунта может не быть канала.');
  return { channelId: channel.id, channelTitle: channel.snippet.title, handle: channel.snippet.customUrl, thumbnail: channel.snippet.thumbnails?.default?.url };
}

export async function connectAccount(): Promise<YouTubeAccountPublic> {
  const oauth = credentials();
  const state = randomBytes(24).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const probe = createServer();
  await new Promise<void>((resolve, reject) => { probe.once('error', reject); probe.listen(0, '127.0.0.1', () => resolve()); });
  const address = probe.address();
  if (!address || typeof address === 'string') { probe.close(); throw new AppError('Не удалось выбрать OAuth callback port.'); }
  const port = address.port;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  const redirectUri = `http://127.0.0.1:${port}/oauth/callback`;
  const authorization = new URL(AUTH_URL);
  authorization.search = new URLSearchParams({
    client_id: oauth.clientId, redirect_uri: redirectUri, response_type: 'code', scope: SCOPES.join(' '),
    access_type: 'offline', prompt: 'consent select_account', state, code_challenge: challenge, code_challenge_method: 'S256',
  }).toString();
  const codePromise = waitForAuthorizationCode(port, state);
  await shell.openExternal(authorization.toString());
  const callback = await codePromise;
  const token = await exchangeCode(callback.code, callback.redirectUri, verifier);
  if (!token.refresh_token) throw new AppError('Google не выдал refresh token. Удалите доступ ClipHunter в Google Account и подключите канал повторно.');
  const channel = await fetchChannel(token.access_token!);
  const existing = getAccountRecords().find((account) => account.channelId === channel.channelId);
  const record: YouTubeAccountRecord = {
    id: existing?.id ?? randomUUID(), ...channel, connectedAt: Date.now(), connected: true,
    requiresReauth: false, encryptedRefreshToken: encryptSecret(token.refresh_token),
  };
  saveAccount(record);
  log('INFO', `YouTube channel connected: ${record.channelId}`);
  return getPublicAccounts().find((account) => account.id === record.id)!;
}

export function disconnectAccount(accountId: string): void { removeAccount(accountId); log('INFO', `YouTube account disconnected: ${accountId}`); }

export async function getAccessToken(accountId: string): Promise<string> {
  const account = getAccountRecords().find((item) => item.id === accountId);
  if (!account) throw new AppError('YouTube-аккаунт не найден.');
  const oauth = credentials();
  const response = await fetch(TOKEN_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: oauth.clientId, client_secret: oauth.clientSecret, refresh_token: decryptSecret(account.encryptedRefreshToken), grant_type: 'refresh_token' }),
  });
  const token = await response.json() as TokenResponse;
  if (!response.ok || !token.access_token) {
    updateAccount(accountId, { connected: false, requiresReauth: true });
    throw new AppError('Требуется повторный вход в YouTube.', token.error_description ?? token.error);
  }
  if (!account.connected || account.requiresReauth) updateAccount(accountId, { connected: true, requiresReauth: false });
  return token.access_token;
}
