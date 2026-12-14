// Stitches a recorded walkthrough into an mp4: screencast frames from drive.ts plus the
// narration clips from tts.py, each placed at the time its segment started.
// Run inside the recording dir (rec.json, frames/, <segment>.wav): node tools/video.ts <out.mp4>
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const out = process.argv[2];
if (!out) { console.error('usage: video.ts <out.mp4>'); process.exit(2); }
const rec: { frames: number[]; starts: Record<string, number>; total: number } = JSON.parse(fs.readFileSync('rec.json', 'utf8'));
const { frames: fr, starts: st, total } = rec;
const t0 = fr[0];
const name = (i: number) => `frames/${String(i).padStart(5, '0')}.jpg`;
let list = '';
fr.forEach((t, i) => {
  const d = i + 1 < fr.length ? fr[i + 1] - t : Math.max(0.5, total - (t - t0));
  list += `file '${name(i)}'\nduration ${d.toFixed(4)}\n`;
});
list += `file '${name(fr.length - 1)}'\n`;
fs.writeFileSync('list.txt', list);

const ids = Object.keys(st);
const inputs = ids.flatMap((k) => ['-i', `${k}.wav`]);
const filt = ids.map((k, i) => { const ms = Math.trunc(st[k] * 1000); return `[${i + 1}:a]adelay=${ms}|${ms}[a${i}]`; });
const mix = ids.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${ids.length}:normalize=0[aud]`;
execFileSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', ...inputs,
  '-filter_complex', [...filt, mix, '[0:v]scale=1080:1920:flags=lanczos,fps=30,format=yuv420p[v]'].join(';'),
  '-map', '[v]', '-map', '[aud]', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out], { stdio: ['ignore', 'ignore', 'pipe'] });
console.log(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out], { encoding: 'utf8' }));
