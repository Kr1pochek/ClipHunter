import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const executable = path.resolve(process.argv[2] ?? 'release/win-unpacked/ClipHunter.exe');
const outputDirectory = path.resolve(process.argv[3] ?? 'release/format-e2e-output');
const port = 9226;
await mkdir(outputDirectory, { recursive: true });
const environment = { ...process.env };
delete environment.ELECTRON_RUN_AS_NODE;
const application = spawn(executable, [`--remote-debugging-port=${port}`], { env: environment, windowsHide: true, stdio: 'ignore' });
let webSocketUrl;

async function findPage() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const pages = await fetch(`http://127.0.0.1:${port}/json`).then((response) => response.json());
      const page = pages.find((item) => item.type === 'page');
      if (page) return page;
    } catch { /* application is starting */ }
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
      if (message.result?.exceptionDetails) reject(new Error(message.result.exceptionDetails.text));
      else resolve(message.result?.result?.value);
    });
    socket.addEventListener('error', reject);
  });
}

try {
  const page = await findPage(); webSocketUrl = page.webSocketDebuggerUrl;
  await delay(1200);
  const settings = await evaluate('window.cliphunter.getSettings()');
  const request = {
    video: { id: 'OfMFF8jX0Gc', title: 'Dota 2 official video Русский перевод и озвучка', duration: 118, url: 'https://www.youtube.com/watch?v=OfMFF8jX0Gc' },
    clips: [{ id: 'format-test', peakTime: 20, startTime: 5, endTime: 30, score: 1, selected: true }],
    settings: { ...settings, outputDirectory, subtitlesEnabled: true, whisperModel: 'small', transcriptionLanguage: 'ru', subtitleStyle: 'shorts', subtitleMode: 'wordHighlight', wordsPerGroup: 3, keepSubtitleFiles: true, deleteTemporaryFiles: true, videoFormat: 'vertical', videoFit: 'blur' },
  };
  await evaluate(`window.__formatTest = {done:false}; window.cliphunter.startProcessing(${JSON.stringify(request)}).then((result) => { window.__formatTest = {done:true,result}; }).catch((error) => { window.__formatTest = {done:true,error:String(error)}; }); true`);
  let state;
  for (let elapsed = 0; elapsed < 600; elapsed += 2) {
    state = await evaluate('window.__formatTest');
    if (state?.done) break;
    await delay(2000);
  }
  if (!state?.done) throw new Error('Small/vertical pipeline timed out.');
  if (state.error) throw new Error(state.error);
  const output = state.result?.outputs?.find((item) => item.success);
  if (!output?.path || !output.subtitlePath) throw new Error(`No successful subtitled output: ${JSON.stringify(state.result)}`);
  console.log(JSON.stringify({ ok: true, model: 'small', language: 'ru', format: 'vertical', fit: 'blur', output: output.path, subtitle: output.subtitlePath }));
} finally {
  if (application.pid) spawn('taskkill', ['/PID', String(application.pid), '/T', '/F'], { windowsHide: true });
}
