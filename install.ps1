# Installs blobbo-bunny for Claude Code on Windows, or updates it. Run inside a clone:  powershell -ExecutionPolicy Bypass -File install.ps1
$ErrorActionPreference = "Stop"
foreach ($t in @(@("git", "winget install Git.Git"), @("node", "winget install OpenJS.NodeJS.LTS"), @("python", "winget install Python.Python.3.12"), @("ffmpeg", "winget install Gyan.FFmpeg"))) { if (-not (Get-Command $t[0] -ErrorAction SilentlyContinue)) { Write-Host "Missing: $($t[0]). Try: $($t[1])"; exit 1 } }
if ([int]((node -v).TrimStart("v").Split(".")[0]) -lt 20) { Write-Host "Node 20 or newer is needed."; exit 1 }
if ($PSScriptRoot -and (Test-Path "$PSScriptRoot\tools\bb.py")) { $dir = $PSScriptRoot } else { $dir = "$HOME\.claude\skills\blobbo-bunny"; if (Test-Path "$dir\.git") { git -C $dir pull --ff-only } else { git clone --depth 1 https://github.com/CutieCat8/blobbo-bunny $dir } }
Set-Location $dir
function Run { & $args[0] $args[1..($args.Length - 1)]; if ($LASTEXITCODE -ne 0) { Write-Host "Stopped at: $args"; exit 1 } }
if (-not (Test-Path ".venv\Scripts\python.exe")) { Run python -m venv .venv }
Run .venv\Scripts\python -m pip install --timeout 30 --retries 8 -r requirements.txt
Run npm ci --prefix engine --no-fund --no-audit
.venv\Scripts\python tools\bb.py doctor
