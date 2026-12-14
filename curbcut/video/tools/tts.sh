#!/usr/bin/env bash
# Usage: tts.sh "text" out.mp3|out.wav   (env: TTS_VOICE, default en-US-AndrewNeural; TTS_RATE e.g. +5%)
set -euo pipefail
[ $# -eq 2 ] || { echo "usage: $0 \"text\" out.mp3|out.wav" >&2; exit 2; }
here="$(cd "$(dirname "$0")" && pwd)"
py="$here/../.venv/bin/python"
[ -x "$py" ] || { python3 -m venv "$here/../.venv" && "$here/../.venv/bin/pip" install -q edge-tts; }
out="$2"
case "$out" in
  *.wav) tmp="$(mktemp --suffix=.mp3)"; "$py" -I "$here/tts.py" "$1" "$tmp"; ffmpeg -v error -y -i "$tmp" -ar 48000 -ac 1 "$out"; rm -f "$tmp" ;;
  *) "$py" -I "$here/tts.py" "$1" "$out" ;;
esac
