import { app } from 'electron';
import path from 'node:path';

export type BinaryName = 'yt-dlp.exe' | 'ffmpeg.exe' | 'ffprobe.exe' | 'whisper.exe' | 'deno.exe';

export function getBinaryPath(binaryName: BinaryName): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'bin', binaryName)
    : path.join(app.getAppPath(), 'resources', 'bin', binaryName);
}

export function getModelsDirectory(): string { return path.join(app.getPath('userData'), 'models'); }
export function getJobsDirectory(): string { return path.join(app.getPath('temp'), 'ClipHunter'); }
export function getJobDirectory(jobId: string): string { return path.join(getJobsDirectory(), jobId); }
export function getEditProjectsDirectory(): string { return path.join(app.getPath('userData'), 'edit-projects'); }
