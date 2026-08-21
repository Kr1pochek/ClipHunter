import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const executable = path.resolve(process.argv[2] ?? 'release/win-unpacked/ClipHunter.exe');
const videoUrl = process.argv[3] ?? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const expectedTitle = process.argv[4] ?? 'Rick Astley';
const expectFallback = process.argv[5] === 'fallback';
const port = 9223;
const environment = { ...process.env };
delete environment.ELECTRON_RUN_AS_NODE;
const application = spawn(executable, [`--remote-debugging-port=${port}`], { env: environment, windowsHide: true, stdio: 'ignore' });

async function findPage() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const pages = await fetch(`http://127.0.0.1:${port}/json`).then((response) => response.json());
      const page = pages.find((item) => item.type === 'page');
      if (page) return page;
    } catch { /* application is still starting */ }
    await delay(500);
  }
  throw new Error('Renderer debugging endpoint did not become ready.');
}

async function evaluate(webSocketUrl, expression) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(webSocketUrl);
    const timer = setTimeout(() => reject(new Error('Renderer evaluation timed out.')), 10_000);
    socket.addEventListener('open', () => socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } })));
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== 1) return;
      clearTimeout(timer); socket.close(); resolve(message.result?.result?.value ?? { cdpResponse: message });
    });
    socket.addEventListener('error', reject);
  });
}

try {
  const page = await findPage();
  let result;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    result = await evaluate(page.webSocketDebuggerUrl, 'document.body ? ({title: document.title, text: document.body.innerText, rootChildren: document.getElementById("root")?.childElementCount ?? 0}) : null');
    if (result?.rootChildren) break;
    await delay(500);
  }
  if (result.title !== 'ClipHunter' || result.rootChildren < 1 || !result.text.includes('Анализировать')) throw new Error(`Unexpected renderer state: ${JSON.stringify(result)}`);
  await evaluate(page.webSocketDebuggerUrl, `(() => { const input = document.querySelector('input[aria-label="Ссылка YouTube"]'); const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(input, ${JSON.stringify(videoUrl)}); input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await delay(100);
  await evaluate(page.webSocketDebuggerUrl, `(() => { const button = [...document.querySelectorAll('button')].find((item) => item.textContent.includes('Анализировать')); button.click(); return true; })()`);
  let analyzedText = '';
  for (let attempt = 0; attempt < 240; attempt += 1) {
    await delay(1000);
    analyzedText = await evaluate(page.webSocketDebuggerUrl, 'document.body.innerText');
    if (analyzedText.toLocaleLowerCase().includes(expectedTitle.toLocaleLowerCase()) || analyzedText.includes('Видео недоступно') || analyzedText.includes('Не удалось')) break;
  }
  const normalizedText = analyzedText.toLocaleLowerCase('ru');
  const cards = await evaluate(page.webSocketDebuggerUrl, 'document.querySelectorAll("article").length');
  if (!normalizedText.includes(expectedTitle.toLocaleLowerCase()) || !normalizedText.includes('лучшие фрагменты') || cards !== 5) throw new Error(`Packaged YouTube analysis failed: cards=${cards}; ${analyzedText.slice(-1000)}`);
  if (expectFallback && !normalizedText.includes('most replayed недоступен')) throw new Error(`Fallback notice missing: ${analyzedText.slice(-1000)}`);
  console.log(JSON.stringify({ ok: true, title: result.title, rootChildren: result.rootChildren, rendererLoaded: true, packagedYoutubeAnalysis: true, source: expectFallback ? 'content' : 'heatmap+content', topMoments: cards }));
} finally {
  if (application.pid) {
    if (process.platform === 'win32') spawn('taskkill', ['/PID', String(application.pid), '/T', '/F'], { windowsHide: true });
    else application.kill('SIGTERM');
  }
}
