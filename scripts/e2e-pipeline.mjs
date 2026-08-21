import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const executable = path.resolve(process.argv[2] ?? 'release/win-unpacked/ClipHunter.exe');
const outputDirectory = path.resolve(process.argv[3] ?? 'release/e2e-output');
const port = 9224;
const environment = { ...process.env };
delete environment.ELECTRON_RUN_AS_NODE;
const application = spawn(executable, [`--remote-debugging-port=${port}`], { env: environment, windowsHide: true, stdio: 'ignore' });
let webSocketUrl;
let originalSettings;

async function findPage() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const pages = await fetch(`http://127.0.0.1:${port}/json`).then((response) => response.json());
      const page = pages.find((item) => item.type === 'page');
      if (page) return page;
    } catch { /* application is still starting */ }
    await delay(500);
  }
  throw new Error('Renderer did not become ready.');
}

async function evaluate(expression) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(webSocketUrl);
    const timer = setTimeout(() => reject(new Error('Renderer evaluation timed out.')), 15_000);
    socket.addEventListener('open', () => socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } })));
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== 1) return;
      clearTimeout(timer); socket.close();
      const exception = message.result?.exceptionDetails;
      if (exception) reject(new Error(exception.text)); else resolve(message.result?.result?.value);
    });
    socket.addEventListener('error', reject);
  });
}

async function waitForText(expected, timeoutSeconds) {
  for (let elapsed = 0; elapsed < timeoutSeconds; elapsed += 1) {
    const text = await evaluate('document.body.innerText');
    if (text.toLocaleLowerCase('ru').includes(expected.toLocaleLowerCase('ru'))) return text;
    if (text.includes('Ошибка обработки') || text.includes('Не удалось скачать') || text.includes('Модель Whisper не найдена')) throw new Error(text.slice(-1500));
    await delay(1000);
  }
  throw new Error(`Timed out waiting for: ${expected}`);
}

try {
  const page = await findPage();
  webSocketUrl = page.webSocketDebuggerUrl;
  await delay(1000);
  originalSettings = await evaluate('window.cliphunter.getSettings()');
  const tinyInstalled = await evaluate('window.cliphunter.getWhisperModels().then((items) => items.some((item) => item.id === "tiny" && item.installed))');
  if (!tinyInstalled) {
    await evaluate('window.__modelDownloadError = undefined; window.cliphunter.downloadWhisperModel("tiny").catch((error) => { window.__modelDownloadError = String(error); }); true');
    for (let elapsed = 0; elapsed < 240; elapsed += 2) {
      const state = await evaluate('Promise.all([window.cliphunter.getWhisperModels(), Promise.resolve(window.__modelDownloadError)]).then(([items,error]) => ({installed:items.some((item) => item.id === "tiny" && item.installed),error}))');
      if (state.error) throw new Error(`Whisper model download failed: ${state.error}`);
      if (state.installed) break;
      await delay(2000);
      if (elapsed === 238) throw new Error('Whisper Tiny model download timed out.');
    }
  }
  const escapedOutput = JSON.stringify(outputDirectory);
  await evaluate(`window.cliphunter.updateSettings({whisperModel:'tiny',outputDirectory:${escapedOutput},clipCount:3,subtitlesEnabled:true,subtitleMode:'wordHighlight',subtitleStyle:'karaoke',keepSubtitleFiles:true,deleteTemporaryFiles:true})`);
  await evaluate('location.reload(); true');
  await delay(1800);
  const refreshed = await findPage();
  webSocketUrl = refreshed.webSocketDebuggerUrl;
  await evaluate(`(() => { const input = document.querySelector('input[aria-label="Ссылка YouTube"]'); const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(input, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'); input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await delay(100);
  await evaluate(`(() => { [...document.querySelectorAll('button')].find((item) => item.textContent.includes('Анализировать')).click(); return true; })()`);
  await waitForText('Rick Astley', 60);
  await evaluate(`(() => { [...document.querySelectorAll('article')].forEach((card, index) => { if (index !== 1) card.querySelector('button').click(); }); return true; })()`);
  await delay(250);
  await evaluate(`(() => { [...document.querySelectorAll('button')].find((item) => item.textContent.includes('Создать клипы')).click(); return true; })()`);
  const finalText = await waitForText('Готовый MP4', 600);
  if (!finalText.includes('Субтитры')) throw new Error(`Unexpected clip editor: ${finalText.slice(-1000)}`);
  const hasPreview = await evaluate('Boolean(document.querySelector("video"))');
  if (!hasPreview) throw new Error('Processed clip preview was not rendered.');
  await evaluate(`(() => { const button = [...document.querySelectorAll('button')].find((item) => item.textContent.includes('Сохранить изменения')); button.click(); return true; })()`);
  await waitForText('Новая версия сохранена', 600);
  console.log(JSON.stringify({ ok: true, completePipeline: true, subtitles: 'wordHighlight', preview: true, realEditRerender: true, outputDirectory }));
} finally {
  if (webSocketUrl && originalSettings) {
    try { await evaluate(`window.cliphunter.updateSettings(${JSON.stringify(originalSettings)})`); } catch { /* app may have exited */ }
  }
  if (application.pid) {
    if (process.platform === 'win32') spawn('taskkill', ['/PID', String(application.pid), '/T', '/F'], { windowsHide: true });
    else application.kill('SIGTERM');
  }
}
