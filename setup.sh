#!/usr/bin/env bash
# One-time setup for the Victorian Reel generator (macOS or Linux).
set -e
cd "$(dirname "$0")"

need() { command -v "$1" >/dev/null 2>&1 || { echo "Missing: $1. $2"; exit 1; }; }
need node   "Install Node.js 20 or newer from https://nodejs.org (the LTS button)."
need python3 "Install Python 3.10 or newer from https://www.python.org/downloads/"
need ffmpeg "On a Mac: brew install ffmpeg   (Homebrew: https://brew.sh)"

echo "==> Installing Python packages (voice and caption timing)"
python3 -m venv .venv
. .venv/bin/activate
pip install --upgrade pip >/dev/null
pip install -r requirements.txt

echo "==> Installing Remotion (video renderer)"
npm install

if [ "$1" = "--with-voice" ]; then
  echo "==> Downloading the optional Kokoro AI voice model (about 350 MB, one time)"
  mkdir -p models
  BASE=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
  [ -f models/kokoro-v1.0.onnx ] || curl -L --fail -o models/kokoro-v1.0.onnx "$BASE/kokoro-v1.0.onnx"
  [ -f models/voices-v1.0.bin ]  || curl -L --fail -o models/voices-v1.0.bin  "$BASE/voices-v1.0.bin"
fi

echo "==> Downloading Remotion's browser (one time)"
npx remotion browser ensure

echo ""
echo "Setup finished. Make your first Reel with:"
echo "  ./make-reel.sh stories/vesalius.txt"
