[CmdletBinding()]
param(
    [switch]$SkipValidation
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$requiredRuntime = @(
    'yt-dlp.exe',
    'deno.exe',
    'ffmpeg.exe',
    'ffprobe.exe',
    'whisper.exe',
    'whisper.dll'
)

if (-not $IsWindows -and $PSVersionTable.PSEdition -eq 'Core') {
    throw 'ClipHunter currently supports Windows 10/11 x64 only.'
}

$node = Get-Command node.exe -ErrorAction SilentlyContinue
$npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $node -or -not $npm) {
    throw 'Node.js 22 or newer is required. Install it from https://nodejs.org/ and run this script again.'
}

$nodeVersion = (& $node.Source -p 'process.versions.node').Trim()
$nodeMajor = [int]($nodeVersion.Split('.')[0])
if ($nodeMajor -lt 22) {
    throw "Node.js 22 or newer is required. Installed version: $nodeVersion"
}

Push-Location $projectRoot
try {
    Write-Host "Installing npm dependencies (Node.js $nodeVersion)..."
    & $npm.Source ci
    if ($LASTEXITCODE -ne 0) { throw "npm ci failed with exit code $LASTEXITCODE." }

    $binDirectory = Join-Path $projectRoot 'resources\bin'
    $missingRuntime = $requiredRuntime | Where-Object { -not (Test-Path (Join-Path $binDirectory $_)) }
    if ($missingRuntime.Count -gt 0) {
        Write-Host "Downloading ClipHunter runtime components..."
        & (Join-Path $PSScriptRoot 'download-runtime.ps1')
    } else {
        Write-Host 'Runtime components are already installed.'
    }

    if (-not $SkipValidation) {
        Write-Host 'Checking the project...'
        & $npm.Source run typecheck
        if ($LASTEXITCODE -ne 0) { throw "Typecheck failed with exit code $LASTEXITCODE." }
        & $npm.Source test
        if ($LASTEXITCODE -ne 0) { throw "Tests failed with exit code $LASTEXITCODE." }
    }

    Write-Host ''
    Write-Host 'ClipHunter is ready. Run npm run dev or double-click Start ClipHunter.cmd.' -ForegroundColor Green
} finally {
    Pop-Location
}
