type Sting = 'open' | 'reveal' | 'drink' | 'tap' | 'win' | 'lose' | 'phase';

let ctx: AudioContext | null = null;
let muted = false;
try { muted = localStorage.getItem('gp-mute') === '1'; } catch { /* storage unavailable */ }

export const isMuted = (): boolean => muted;
export function toggleMute(): boolean {
  muted = !muted;
  try { localStorage.setItem('gp-mute', muted ? '1' : '0'); } catch { /* storage unavailable */ }
  return muted;
}

/** Call from a tap: browsers only start audio after a gesture. */
export function unlock(): void {
  if (ctx) { void ctx.resume().catch(() => undefined); return; }
  try { ctx = new AudioContext(); } catch { ctx = null; }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number, slideTo?: number): void {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function play(s: Sting): void {
  if (muted || !ctx || ctx.state !== 'running') return;
  switch (s) {
    case 'tap': tone(660, 0, 0.08, 'triangle', 0.08); break;
    case 'open': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.35, 'triangle', 0.12)); break;
    case 'phase': tone(392, 0, 0.18, 'sine', 0.12); tone(587, 0.12, 0.3, 'sine', 0.12); break;
    case 'reveal': tone(110, 0, 0.35, 'sawtooth', 0.12); tone(104, 0.4, 0.35, 'sawtooth', 0.12); tone(82, 0.85, 1.2, 'sawtooth', 0.18); tone(165, 0.85, 1.2, 'square', 0.06); break;
    case 'drink': [0, 0.14, 0.28].forEach(d => tone(320, d, 0.12, 'sine', 0.15, 140)); tone(90, 0.5, 0.6, 'triangle', 0.15, 50); break;
    case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.4, 'square', 0.06)); break;
    case 'lose': [392, 370, 349, 262].forEach((f, i) => tone(f, i * 0.28, 0.4, 'triangle', 0.12)); break;
  }
}

export function buzz(ms: number): void {
  try { navigator.vibrate?.(ms); } catch { /* not supported */ }
}
