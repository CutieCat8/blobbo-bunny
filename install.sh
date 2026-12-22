#!/usr/bin/env bash
# Installs blobbo-bunny for Claude Code, or updates it. Run inside a clone, or:
#   curl -fsSL https://raw.githubusercontent.com/CutieCat8/blobbo-bunny/main/install.sh | bash
set -euo pipefail
say() { printf '\n%s\n' "$*"; }; need() { command -v "$1" >/dev/null 2>&1 || { say "Missing: $1. $2"; exit 1; }; }
need git "Install git first."; need node "Install Node 20 or newer: https://nodejs.org"; need python3 "Install Python 3.10 or newer."; need ffmpeg "Linux/WSL: sudo apt install ffmpeg   Mac: brew install ffmpeg"
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || { say "Node 20 or newer is needed (you have $(node -v))."; exit 1; }
here="$(cd "$(dirname "${BASH_SOURCE[0]:-.}")" 2>/dev/null && pwd || pwd)"
if [ -f "$here/tools/bb.py" ]; then dir="$here"; else
  dir="${BLOBBO_DIR:-$HOME/.claude/skills/blobbo-bunny}"
  if [ -d "$dir/.git" ]; then say "Updating $dir"; git -C "$dir" pull --ff-only; else say "Downloading into $dir"; mkdir -p "$(dirname "$dir")"; git clone --depth 1 https://github.com/CutieCat8/blobbo-bunny "$dir"; fi
fi
cd "$dir"; [ -x .venv/bin/python ] || python3 -m venv .venv || { say "Could not make a Python environment. Linux/WSL: sudo apt install python3-venv"; exit 1; }
say "Installing Python packages (a few hundred MB the first time)"; .venv/bin/python -m pip install -q --upgrade pip; .venv/bin/python -m pip install --timeout 30 --retries 8 -r requirements.txt
say "Installing the engine"; npm ci --prefix engine --no-fund --no-audit --loglevel=error
.venv/bin/python tools/bb.py doctor
say "Done. Open Claude Code and say:  ทำคลิป 20 วินาที เรื่องทำไมแมวชอบเข้ากล่อง"
