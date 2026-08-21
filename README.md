# ClipHunter

ClipHunter — локальное Windows-приложение, которое объединяет YouTube Most Replayed с собственным анализом речи, аудио и смен сцен, создаёт короткие MP4 с синхронными субтитрами и после явного подтверждения пользователя загружает их на один или несколько YouTube-каналов.

## Возможности

- проверка ссылок `youtube.com/watch`, `youtu.be` и `youtube.com/shorts` до запуска внешних процессов;
- metadata и необязательный heatmap через встроенный актуальный `yt-dlp.exe` без фиктивных данных;
- fallback Content Analyzer: реальные пики аудиоэнергии, FFmpeg scene detection и Whisper-анализ смысловых эпизодов;
- единый score heatmap + content, пресеты Auto/Gaming/Dota 2/Podcast/Interview, непересекающиеся TOP-3/TOP-5/TOP-10;
- TOP-3 / TOP-5 / TOP-10, timeline, выбор клипов и ручное изменение границ;
- форматы Original, Shorts/Reels 9:16 (1080×1920), Portrait 4:5, Square 1:1 и YouTube 16:9;
- два способа адаптации кадра: полное видео на размытом фоне или заполнение с обрезкой по центру;
- однократная загрузка исходного видео и точная нарезка H.264/AAC через FFmpeg;
- локальный whisper.cpp с моделями Tiny/Base/Small, языками Auto/Russian/English/Kazakh и настоящими token timestamps;
- Classic, Dynamic и Word Highlight/Karaoke субтитры, SRT/ASS и адаптивное оформление для горизонтального и вертикального кадра;
- BPE-токены Whisper объединяются в цельные слова с сохранением настоящего диапазона word timestamps;
- обязательный предпросмотр, повторный FFmpeg-рендер после правки границ, SRT-текста и стиля;
- Google OAuth Desktop flow в системном браузере, несколько каналов и группы; refresh token шифруется Electron `safeStorage`;
- последовательная resumable-upload очередь YouTube с реальным byte progress, отменой, повтором ошибок, локальной историей и защитой от дублей;
- ни создание клипа, ни переход на экран публикации не запускают загрузку автоматически — требуется отдельное подтверждение;
- безопасные Electron IPC, настройки через electron-store, журнал и NSIS installer.

## Стек

Electron, React, Vite, TypeScript strict, Tailwind CSS, Lucide React, electron-store, yt-dlp, FFmpeg/libass, whisper.cpp, electron-builder/NSIS.

## Требования разработки

- Windows 10/11 x64;
- Node.js 22+ и npm (только для разработки);
- интернет для установки npm-пакетов, получения YouTube и первой загрузки Whisper-модели;
- достаточно места: runtime около 150 МБ, модель Base около 150 МБ, плюс временная копия исходного видео.

Пользователю собранного приложения Node.js, FFmpeg, yt-dlp и ручная настройка Whisper не нужны.

## Скачать готовое приложение

Для каждого коммита в `main` GitHub Actions автоматически собирает Windows-инсталлятор:

1. откройте вкладку **Actions** репозитория;
2. выберите последний успешный запуск **Build Windows installer**;
3. в разделе **Artifacts** скачайте `ClipHunter-Windows-Installer`;
4. распакуйте ZIP и запустите `ClipHunter Setup 1.2.0.exe`.

Инсталлятор пока не подписан коммерческим сертификатом, поэтому Windows SmartScreen может запросить дополнительное подтверждение запуска.

## Быстрый запуск из исходников

После **Code → Download ZIP** или `git clone` установите [Node.js 22 LTS](https://nodejs.org/), затем дважды нажмите **Start ClipHunter.cmd**. При первом запуске файл автоматически установит npm-зависимости и скачает FFmpeg, yt-dlp, Deno и whisper.cpp, после чего откроет ClipHunter. Последующие запуски используют уже подготовленные файлы.

То же самое из PowerShell:

```powershell
npm run setup
npm run dev
```

## Установка для разработки

```powershell
npm run setup
```

Скрипт устанавливает зафиксированные npm-зависимости, скачивает официальные Windows x64 runtime-файлы в `resources/bin`, включая portable Deno для новых YouTube JavaScript challenges, и проверяет проект. Runtime можно обновить заменой файлов без изменения кода.

## Development

```powershell
npm run dev
```

Vite запускает renderer и Electron main/preload. Renderer работает с `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true` и не получает `fs`, `spawn` или `shell`.

## Проверка и build

```powershell
npm run typecheck
npm test
npm run build
```

Production-файлы появляются в `dist` и `dist-electron`.

После `npm run dist:dir` можно проверить реальный packaged renderer, IPC, yt-dlp и heatmap:

```powershell
npm run smoke:packaged
```

## Создание installer

```powershell
npm run dist
```

Результат: `release/ClipHunter Setup 1.2.0.exe`. Для быстрой проверки распакованного production-приложения используйте `npm run dist:dir` и запускайте `release/win-unpacked/ClipHunter.exe`.

## Структура

```text
resources/bin/       заменяемые runtime binaries
scripts/             подготовка runtime
src/main/            Electron main, IPC и локальный pipeline
  youtube/           validation, metadata, heatmap, download
  clips/             peak detection, naming, cutting
  analysis/          audio/speech/scene signals, presets, unified scoring
  ffmpeg/            безопасный spawn FFmpeg/FFprobe
  subtitles/         models, whisper, SRT/ASS, burn-in
  jobs/              lifecycle, cancellation, child processes
  filesystem/        output/temp paths и cleanup
src/preload/         ограниченный typed API
src/renderer/        React UI
src/shared/          контракты main/preload/renderer
```

## Подключение YouTube

1. В Google Cloud включите **YouTube Data API v3** и настройте OAuth consent screen.
2. Создайте OAuth Client ID с типом **Desktop app** и скачайте JSON.
3. В ClipHunter откройте **Настройки → YouTube-аккаунты → Импортировать OAuth JSON**.
4. Нажмите **Подключить канал**. Авторизация откроется в системном браузере; пароль, cookies и ручной access token приложению не передаются.
5. После обработки клипа откройте **Подготовить к публикации**, заполните metadata, выберите каналы и подтвердите загрузку.

OAuth client secret и refresh tokens сохраняются только как зашифрованные Windows `safeStorage` blobs. Renderer получает лишь публичные сведения о канале. Для OAuth-проекта Google в статусе Testing добавьте используемые Google-аккаунты в Test users. У новых непроверенных API-проектов Google может принудительно ограничить загруженные видео статусом Private до прохождения аудита.

OAuth JSON принадлежит владельцу Google Cloud-проекта и не должен попадать в Git. Шаблоны `client_secret*.json`, `credentials*.json`, `oauth*.json` и `.env*` исключены через `.gitignore`. Другой пользователь может создать собственный Google Cloud-проект и импортировать свой Desktop OAuth JSON. Если используется общий OAuth-проект в режиме Testing, владелец проекта должен добавить Google-аккаунт пользователя в **Google Auth Platform → Audience → Test users**.

## Как работает pipeline

1. `yt-dlp --dump-single-json --skip-download` возвращает title, channel, duration, thumbnail и, когда YouTube его публикует, `heatmap`.
2. Для каждого ролика загружается облегчённая копия: FFmpeg измеряет аудиоэнергию и смены сцен, а установленный Whisper анализирует речь в окрестностях предварительных пиков. Если heatmap есть, он получает вес 55%, content score — 45%; без heatmap анализ автоматически продолжается только по содержимому.
3. Соседние пики объединяются, границы уточняются по смысловым эпизодам, сильные пересечения исключаются.
4. `yt-dlp` один раз скачивает и при необходимости объединяет source в MP4 во временной папке `%TEMP%/ClipHunter/<job-id>`.
5. FFmpeg перекодирует каждый выбранный диапазон в совместимый H.264/AAC MP4.
6. Для каждого короткого клипа FFmpeg создаёт mono PCM WAV 16 кГц. whisper.cpp транскрибирует его с token timestamps; весь длинный source не распознаётся.
   На Windows модель временно hard-link-ится в ASCII temp-путь: это обходит ограничение whisper.cpp на кириллицу в пути пользователя без дублирования файла модели.
7. На основании реальных timestamps создаются SRT и ASS. Для Word Highlight используются ASS karaoke-теги; FFmpeg/libass вшивает их в финальный MP4.
8. Редактор хранит исходный короткий фрагмент в userData и создаёт новую версию MP4, не перезаписывая предыдущую. После ручной замены слов Word Highlight блокируется, потому что для новых слов нет реальных timestamps.
9. Публикация использует официальный resumable upload protocol; один готовый файл последовательно отправляется выбранным каналам.

## Модели, настройки и логи

- модели: `%APPDATA%/ClipHunter/models/ggml-<model>.bin`;
- проекты повторного редактирования: `%APPDATA%/ClipHunter/edit-projects`;
- настройки: Electron userData, файл electron-store `settings.json`;
- лог: Electron userData, `cliphunter.log`;
- output по умолчанию: системная папка `Видео/ClipHunter`;
- temp: `%TEMP%/ClipHunter/<job-id>`; папки старше суток очищаются на следующем запуске.

## Известные ограничения

- Whisper-сигнал Content Analyzer доступен после установки выбранной модели; без неё fallback продолжает работать по аудио и сценам, а перед созданием субтитров приложение предложит загрузить модель;
- для реального YouTube OAuth/upload нужен собственный Google Cloud OAuth Desktop client и квота YouTube Data API; credentials не входят в установщик;
- недоступные, удалённые, age/geo-restricted или требующие авторизации видео могут не обрабатываться без cookies;
- скорость распознавания зависит от CPU и модели; GPU/CUDA в MVP не включены;
- karaoke требует token timestamps от whisper.cpp. Если реальных word timestamps нет, приложение не создаёт фиктивную синхронизацию и использует сегментное отображение;
- при отсутствии речи клип сохраняется без субтитров, а результат содержит предупреждение;
- пользователь обязан соблюдать авторские права и условия YouTube при скачивании и обработке материалов.

Сведения о runtime-лицензиях находятся в [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
