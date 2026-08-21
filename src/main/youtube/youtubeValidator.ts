import { AppError } from '../errors';

const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);

export function validateYouTubeUrl(input: string): string {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('protocol');
    if (!HOSTS.has(url.hostname.toLowerCase())) throw new Error('host');
    const valid = url.hostname.toLowerCase() === 'youtu.be'
      ? url.pathname.length > 1
      : (url.pathname === '/watch' && Boolean(url.searchParams.get('v'))) || url.pathname.startsWith('/shorts/');
    if (!valid) throw new Error('shape');
    return url.toString();
  } catch {
    throw new AppError('Некорректная ссылка YouTube.');
  }
}
