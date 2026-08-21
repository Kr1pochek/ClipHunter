import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { getJobDirectory, getJobsDirectory } from './paths';

export async function createJobDirectory(jobId: string): Promise<string> {
  const directory = getJobDirectory(jobId);
  await mkdir(directory, { recursive: true });
  return directory;
}

export async function removeJobDirectory(jobId: string): Promise<void> {
  await rm(getJobDirectory(jobId), { recursive: true, force: true });
}

export async function cleanupOldJobs(maxAgeMs = 24 * 60 * 60 * 1000): Promise<void> {
  const root = getJobsDirectory();
  await mkdir(root, { recursive: true });
  const entries = await readdir(root, { withFileTypes: true });
  const now = Date.now();
  await Promise.all(entries.filter((entry) => entry.isDirectory()).map(async (entry) => {
    const target = path.join(root, entry.name);
    const info = await stat(target);
    if (now - info.mtimeMs > maxAgeMs) await rm(target, { recursive: true, force: true });
  }));
}
