param([string]$WhisperVersion = 'v1.9.2')

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$binDirectory = Join-Path $projectRoot 'resources\bin'
$downloadDirectory = Join-Path ([System.IO.Path]::GetTempPath()) ("ClipHunter-runtime-" + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $binDirectory, $downloadDirectory | Out-Null

try {
    $ytDlp = Join-Path $downloadDirectory 'yt-dlp.exe'
    $ffmpegArchive = Join-Path $downloadDirectory 'ffmpeg.zip'
    $whisperArchive = Join-Path $downloadDirectory 'whisper.zip'
    $denoArchive = Join-Path $downloadDirectory 'deno.zip'
    Invoke-WebRequest 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe' -OutFile $ytDlp
    Invoke-WebRequest 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip' -OutFile $ffmpegArchive
    Invoke-WebRequest "https://github.com/ggml-org/whisper.cpp/releases/download/$WhisperVersion/whisper-bin-x64.zip" -OutFile $whisperArchive
    Invoke-WebRequest 'https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip' -OutFile $denoArchive

    $ffmpegExtract = Join-Path $downloadDirectory 'ffmpeg'
    $whisperExtract = Join-Path $downloadDirectory 'whisper'
    $denoExtract = Join-Path $downloadDirectory 'deno'
    Expand-Archive -LiteralPath $ffmpegArchive -DestinationPath $ffmpegExtract
    Expand-Archive -LiteralPath $whisperArchive -DestinationPath $whisperExtract
    Expand-Archive -LiteralPath $denoArchive -DestinationPath $denoExtract
    Copy-Item -LiteralPath $ytDlp -Destination (Join-Path $binDirectory 'yt-dlp.exe') -Force
    Get-ChildItem -LiteralPath $ffmpegExtract -Recurse -File | Where-Object Name -In 'ffmpeg.exe','ffprobe.exe' | Copy-Item -Destination $binDirectory -Force
    $whisperCli = Get-ChildItem -LiteralPath $whisperExtract -Recurse -Filter 'whisper-cli.exe' | Select-Object -First 1
    if (-not $whisperCli) { throw 'whisper-cli.exe was not found in the release archive.' }
    Copy-Item -LiteralPath $whisperCli.FullName -Destination (Join-Path $binDirectory 'whisper.exe') -Force
    Get-ChildItem -LiteralPath $whisperExtract -Recurse -Filter '*.dll' | Copy-Item -Destination $binDirectory -Force
    Copy-Item -LiteralPath (Join-Path $denoExtract 'deno.exe') -Destination $binDirectory -Force
    Write-Host "Runtime binaries installed in $binDirectory"
} finally {
    Remove-Item -LiteralPath $downloadDirectory -Recurse -Force -ErrorAction SilentlyContinue
}
