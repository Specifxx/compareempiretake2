#!/usr/bin/env bash
# bash social/reels/build.sh <outdir> [--account empire|rift] [--format f] [--day YYYY-MM-DD] [--history file]
#   -> <outdir>/reel.mp4, cover.png, caption.txt, spec.json
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; out="$1"; shift || true
node "$here/pick.mjs" "$out" "$@"
node "$here/render.mjs" "$out/spec.json" "$out"
# The music changes with the day and the account: tempo and chords come from the seed.
seed=$(node -e "const s=JSON.parse(require('fs').readFileSync('$out/spec.json','utf8'));let h=0;for(const c of s.account+s.day)h=(h*31+c.charCodeAt(0))%100000;console.log(h)")
python3 "$here/music.py" "$out/timeline.json" "$out/music.wav" "$seed"
ffmpeg -loglevel error -y -i "$out/video-silent.mp4" -i "$out/music.wav" -c:v copy -c:a aac -b:a 192k -af loudnorm=I=-14:TP=-1.5 -shortest "$out/reel.mp4"
echo "$out/reel.mp4"
