import { frequencyOf, type Part } from '../score/model.ts';
import { log } from '../log.ts';

export interface ParamLike {
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
}

export interface NodeLike {
  connect(destination: NodeLike): unknown;
  disconnect(): void;
}

export interface OscillatorLike extends NodeLike {
  type: OscillatorType;
  readonly frequency: ParamLike;
  start(when: number): void;
  stop(when: number): void;
}

export interface GainLike extends NodeLike {
  readonly gain: ParamLike;
}

export interface AudioOut {
  readonly currentTime: number;
  readonly destination: NodeLike;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
  resume(): Promise<void>;
}

export type PlayerState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'playing'; readonly focus: string; readonly startsAt: number; readonly durationSeconds: number };

export interface PlayRequest {
  readonly parts: readonly Part[];
  readonly focus: string;
}

const LEAD_SECONDS = 0.05;
const ATTACK = 0.02;
const RELEASE = 0.04;
const PEAK = 0.22;
const MASTER = 0.8;

export class Player {
  #out: AudioOut | undefined;
  #state: PlayerState = { kind: 'idle' };
  #voices: OscillatorLike[] = [];
  #master: GainLike | undefined;
  #endTimer: ReturnType<typeof setTimeout> | undefined;
  readonly #listeners = new Set<(state: PlayerState) => void>();
  readonly #createOut: () => AudioOut;

  constructor(createOut: () => AudioOut) {
    this.#createOut = createOut;
  }

  get state(): PlayerState {
    return this.#state;
  }

  get position(): number {
    const s = this.#state;
    if (s.kind === 'idle' || !this.#out) return 0;
    return Math.min(s.durationSeconds, Math.max(0, this.#out.currentTime - s.startsAt));
  }

  subscribe(listener: (state: PlayerState) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  play({ parts, focus }: PlayRequest): void {
    const part = parts.find((p) => p.id === focus);
    if (!part) throw new Error(`No part "${focus}" to play.`);
    this.#silence();
    const out = (this.#out ??= this.#createOut());
    void out.resume();

    const startsAt = out.currentTime + LEAD_SECONDS;
    const master = out.createGain();
    master.gain.setValueAtTime(MASTER, startsAt);
    master.connect(out.destination);
    this.#master = master;

    for (const note of part.notes) {
      const on = startsAt + note.startSeconds;
      const off = on + Math.max(ATTACK + RELEASE, note.durationSeconds - RELEASE);
      const osc = out.createOscillator();
      const env = out.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(frequencyOf(note.midi), on);
      env.gain.setValueAtTime(0, on);
      env.gain.linearRampToValueAtTime(PEAK, on + ATTACK);
      env.gain.setValueAtTime(PEAK, off - RELEASE);
      env.gain.linearRampToValueAtTime(0, off);
      osc.connect(env);
      env.connect(master);
      osc.start(on);
      osc.stop(off);
      this.#voices.push(osc);
    }

    const durationSeconds = part.notes.reduce((end, n) => Math.max(end, n.startSeconds + n.durationSeconds), 0);
    this.#endTimer = setTimeout(() => this.#finish('ended'), (LEAD_SECONDS + durationSeconds) * 1000);
    log('player.play', { part: part.id, name: part.name, notes: part.notes.length, seconds: Number(durationSeconds.toFixed(2)) });
    this.#set({ kind: 'playing', focus, startsAt, durationSeconds });
  }

  stop(): void {
    if (this.#state.kind === 'idle') return;
    this.#finish('stopped');
  }

  #finish(reason: 'ended' | 'stopped'): void {
    const s = this.#state;
    const at = this.position;
    this.#silence();
    if (s.kind === 'playing') log(`player.${reason}`, { part: s.focus, at: Number(at.toFixed(2)) });
    this.#set({ kind: 'idle' });
  }

  #silence(): void {
    clearTimeout(this.#endTimer);
    this.#endTimer = undefined;
    const now = this.#out?.currentTime ?? 0;
    for (const osc of this.#voices) osc.stop(now);
    this.#voices = [];
    this.#master?.disconnect();
    this.#master = undefined;
  }

  #set(state: PlayerState): void {
    this.#state = state;
    for (const l of this.#listeners) l(state);
  }
}

export function browserAudio(): AudioOut {
  return new AudioContext({ latencyHint: 'interactive' });
}
