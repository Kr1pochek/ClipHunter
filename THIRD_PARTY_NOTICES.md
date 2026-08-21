# Third-party runtime notices

ClipHunter invokes separately distributed command-line tools and does not modify them.

- **yt-dlp** — Unlicense; the standalone executable also contains third-party components under their respective licenses. Source and release notices: https://github.com/yt-dlp/yt-dlp
- **FFmpeg essentials build** — GPLv3 build by Gyan Doshi, including libx264 and libass. Source: https://ffmpeg.org/ and build information: https://www.gyan.dev/ffmpeg/builds/
- **whisper.cpp** — MIT license. Source and Windows release binaries: https://github.com/ggml-org/whisper.cpp
- **Deno** — MIT license. A portable runtime is used internally by yt-dlp for YouTube JavaScript challenges. Source: https://github.com/denoland/deno
- **Whisper models** — downloaded on demand from the whisper.cpp model repository; model use remains subject to the upstream model license and notices.

Redistributors should review and ship the corresponding upstream license texts alongside the installer where required.
