#!/usr/bin/env bash
# Usage: ./make-reel.sh stories/your-story.txt
set -e
cd "$(dirname "$0")"
. .venv/bin/activate
python pipeline/make_reel.py "$@"
