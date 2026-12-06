#!/bin/sh
# Take the entry's screenshots: real renders of game/ in headless Chrome,
# staged deterministically with ?shot=<scene>&seed=1 (see shots.json and
# game/src/shots.js). Requires a headless Chromium/Chrome binary and ffmpeg.
#   CHROME=/path/to/chrome ./take-shots.sh
# Serves game/ on :8080 first (node serve.ts), then converts each PNG to a
# JPEG under 256 KiB in screenshots/.
set -eu
CHROME="${CHROME:-chromium}"
PORT="${PORT:-8080}"
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
cd "$ROOT"
node serve.ts --port "$PORT" > /tmp/chainspell-serve.log 2>&1 &
SERVE_PID=$!
trap 'kill $SERVE_PID 2>/dev/null || true' EXIT
sleep 2
for scene in start play fever end; do
  "$CHROME" --headless=new --no-sandbox --disable-gpu --hide-scrollbars \
    --screenshot="/tmp/chainspell-$scene.png" --window-size=1280,720 \
    --virtual-time-budget=8000 "http://localhost:$PORT/?shot=$scene&seed=1" 2>/dev/null
done
n=1
for scene in start play fever end; do
  case "$scene" in
    start) name="1-start.jpg";; play) name="2-play.jpg";;
    fever) name="3-fever.jpg";; end) name="4-end.jpg";;
  esac
  ffmpeg -y -v error -i "/tmp/chainspell-$scene.png" -q:v 3 "screenshots/$name"
  n=$((n + 1))
done
ls -la screenshots/
