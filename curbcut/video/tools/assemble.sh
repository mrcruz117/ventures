#!/usr/bin/env bash
# Usage: assemble.sh segments.txt out.mp4
# segments.txt: one segment per line, fields separated by " | ":
#   clip.mp4 | narration.mp3 | caption text (optional)
# Each clip is trimmed, or padded by freezing its last frame, to its narration length (+ TAIL seconds, default 0.4).
set -euo pipefail
[ $# -eq 2 ] || { echo "usage: $0 segments.txt out.mp4" >&2; exit 2; }
list="$1"; out="$2"; tail="${TAIL:-0.4}"
font="${CAPTION_FONT:-Inter}"
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
base="$(cd "$(dirname "$list")" && pwd)"
abs() { case "$1" in /*) echo "$1";; *) echo "$base/$1";; esac; }
i=0; : > "$work/concat.txt"
while IFS= read -r line || [ -n "$line" ]; do
  [[ -z "${line// }" || "$line" == \#* ]] && continue
  IFS='|' read -r clip audio caption <<< "$line"
  clip="$(abs "$(echo "$clip" | xargs)")"; audio="$(abs "$(echo "$audio" | xargs)")"
  caption="$(echo "${caption:-}" | sed 's/^ *//; s/ *$//')"
  adur="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$audio" < /dev/null)"
  dur="$(awk -v a="$adur" -v t="$tail" 'BEGIN{printf "%.3f", a+t}')"
  vf="scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,fps=30,tpad=stop_mode=clone:stop_duration=$dur"
  if [ -n "$caption" ]; then
    end="$(awk -v d="$dur" 'BEGIN{s=int(d); cs=int((d-s)*100); printf "%d:%02d:%02d.%02d", s/3600, (s%3600)/60, s%60, cs}')"
    cat > "$work/$i.ass" <<ASS
[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,$font,${CAPTION_SIZE:-58},&H00FFFFFF,&H00FFFFFF,&H40000000,&H40000000,1,0,0,0,100,100,0,0,3,18,0,2,90,90,${CAPTION_MARGIN:-220},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,$end,Cap,,0,0,0,,$caption
ASS
    vf="$vf,ass=$work/$i.ass"
  fi
  ffmpeg -nostdin -v error -y -i "$clip" -i "$audio" -filter_complex "[0:v]$vf,format=yuv420p[v];[1:a]aresample=48000,apad[a]" \
    -map "[v]" -map "[a]" -t "$dur" -c:v libx264 -preset medium -crf 20 -r 30 -c:a aac -b:a 160k -ar 48000 -ac 2 "$work/$i.mp4"
  echo "file '$work/$i.mp4'" >> "$work/concat.txt"
  i=$((i+1))
done < "$list"
[ "$i" -gt 0 ] || { echo "no segments" >&2; exit 1; }
ffmpeg -nostdin -v error -y -f concat -safe 0 -i "$work/concat.txt" -c copy -movflags +faststart "$out"
echo "$out"
