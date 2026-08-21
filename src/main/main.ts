import { app, BrowserWindow, dialog } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JobManager } from './jobs/jobManager';
import { registerIpc, unregisterIpc } from './ipc/registerIpc';
import { cleanupOldJobs } from './filesystem/tempFiles';
import { initLogger, log } from './logger/logger';
import { UploadQueue } from './youtubeUpload/uploadQueue';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const jobs = new JobManager();
const uploads = new UploadQueue();
let mainWindow: BrowserWindow | undefined;
let forceClosing = false;

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1240, height: 820, minWidth: 960, minHeight: 680,
    backgroundColor: '#080b12', title: 'ClipHunter', autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(currentDirectory, 'preload.mjs'),
      nodeIntegration: false, contextIsolation: true, sandbox: true,
    },
  });
  registerIpc(mainWindow, jobs, uploads);
  mainWindow.on('close', (event) => {
    if ((!jobs.isBusy && !uploads.isBusy) || forceClosing) return;
    event.preventDefault();
    void dialog.showMessageBox(mainWindow!, {
      type: 'warning', title: 'Завершить ClipHunter?',
      message: 'Сейчас идёт обработка видео.',
      detail: 'Если закрыть ClipHunter, текущая задача будет отменена.',
      buttons: ['Отмена', 'Закрыть приложение'], defaultId: 0, cancelId: 0, noLink: true,
    }).then(({ response }) => {
      if (response === 1) { jobs.cancel(); uploads.cancel(); forceClosing = true; mainWindow?.destroy(); app.quit(); }
    });
  });
  mainWindow.on('closed', () => { unregisterIpc(); mainWindow = undefined; });
  if (process.env.VITE_DEV_SERVER_URL) await mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  else await mainWindow.loadFile(path.join(currentDirectory, '../dist/index.html'));
}

app.whenReady().then(async () => {
  await initLogger(); log('INFO', 'ClipHunter startup');
  await cleanupOldJobs().catch((error) => log('WARN', 'Old temp cleanup failed', error));
  await createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) void createWindow(); });
}).catch((error) => { log('ERROR', 'Application startup failed', error); dialog.showErrorBox('ClipHunter', 'Не удалось запустить приложение.'); app.quit(); });

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { jobs.cancel(); uploads.cancel(); });
