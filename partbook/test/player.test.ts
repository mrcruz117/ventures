import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Player, type AudioOut, type GainLike, type NodeLike, type OscillatorLike, type ParamLike } from '../src/audio/player.ts';
import type { NoteEvent, Part } from '../src/score/model.ts';

class FakeParam implements ParamLike {
  readonly events: [string, number, number][] = [];
  setValueAtTime(value: number, time: number): void {
    this.events.push(['set', value, time]);
  }
  linearRampToValueAtTime(value: number, time: number): void {
    this.events.push(['ramp', value, time]);
  }
}

class FakeNode implements NodeLike {
  connected: NodeLike[] = [];
  connect(destination: NodeLike): void {
    this.connected.push(destination);
  }
  disconnect(): void {
    this.connected = [];
  }
}

class FakeOsc extends FakeNode implements OscillatorLike {
  type: OscillatorType = 'sine';
  readonly frequency = new FakeParam();
  startedAt: number | undefined;
  stoppedAt: number[] = [];
  start(when: number): void {
    this.startedAt = when;
  }
  stop(when: number): void {
    this.stoppedAt.push(when);
  }
}

class FakeGain extends FakeNode implements GainLike {
  readonly gain = new FakeParam();
}

class FakeOut implements AudioOut {
  currentTime = 10;
  readonly destination = new FakeNode();
  readonly oscillators: FakeOsc[] = [];
  readonly gains: FakeGain[] = [];
  resumed = 0;
  createOscillator(): FakeOsc {
    const o = new FakeOsc();
    this.oscillators.push(o);
    return o;
  }
  createGain(): FakeGain {
    const g = new FakeGain();
    this.gains.push(g);
    return g;
  }
  resume(): Promise<void> {
    this.resumed++;
    return Promise.resolve();
  }
}

const ev = (midi: number, startSeconds: number, durationSeconds: number): NoteEvent => ({
  midi,
  startSeconds,
  durationSeconds,
  startBeats: startSeconds,
  durationBeats: durationSeconds,
  bar: 0
});

const parts: Part[] = [
  { id: 'S', name: 'Soprano', notes: [ev(72, 0, 1), ev(74, 1, 1)] },
  { id: 'A', name: 'Alto', notes: [ev(69, 0, 0.5), ev(67, 0.5, 0.5), ev(65, 1, 2)] }
];

describe('Player', () => {
  let out: FakeOut;
  let player: Player;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    out = new FakeOut();
    player = new Player(() => out);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('plays only the focus part, at its pitches, starting within a second', () => {
    player.play({ parts, focus: 'A' });
    expect(out.resumed).toBe(1);
    expect(out.oscillators).toHaveLength(3);
    const starts = out.oscillators.map((o) => o.startedAt ?? NaN);
    expect(starts[0]).toBeGreaterThanOrEqual(10);
    expect(starts[0]).toBeLessThan(11);
    expect(starts.map((t) => t - (starts[0] ?? 0))).toEqual([0, 0.5, 1]);
    expect(out.oscillators[0]?.frequency.events[0]?.[1]).toBeCloseTo(440, 6);
    expect(out.oscillators[2]?.frequency.events[0]?.[1]).toBeCloseTo(349.228, 3);
    expect(out.oscillators.every((o) => o.type === 'triangle')).toBe(true);
    expect(player.state).toMatchObject({ kind: 'playing', focus: 'A', durationSeconds: 3 });
  });

  it('reports the current time while playing', () => {
    player.play({ parts, focus: 'A' });
    expect(player.position).toBe(0);
    out.currentTime += 1.55;
    expect(player.position).toBeCloseTo(1.5, 6);
    out.currentTime += 100;
    expect(player.position).toBe(3);
  });

  it('stop silences every scheduled note and goes idle', () => {
    const seen: string[] = [];
    player.subscribe((s) => seen.push(s.kind));
    player.play({ parts, focus: 'S' });
    const master = out.gains[0];
    expect(master?.connected).toContain(out.destination);
    out.currentTime = 10.4;
    player.stop();
    expect(out.oscillators.every((o) => o.stoppedAt.at(-1) === 10.4)).toBe(true);
    expect(master?.connected).toEqual([]);
    expect(player.state.kind).toBe('idle');
    expect(player.position).toBe(0);
    expect(seen).toEqual(['playing', 'idle']);
  });

  it('switching parts stops the old line first', () => {
    player.play({ parts, focus: 'S' });
    const firstMaster = out.gains[0];
    player.play({ parts, focus: 'A' });
    expect(firstMaster?.connected).toEqual([]);
    expect(out.oscillators.slice(0, 2).every((o) => o.stoppedAt.length === 2)).toBe(true);
    expect(player.state).toMatchObject({ kind: 'playing', focus: 'A' });
  });

  it('goes idle by itself when the part ends', () => {
    player.play({ parts, focus: 'S' });
    vi.advanceTimersByTime(1900);
    expect(player.state.kind).toBe('playing');
    vi.advanceTimersByTime(200);
    expect(player.state.kind).toBe('idle');
  });

  it('refuses an unknown part', () => {
    expect(() => player.play({ parts, focus: 'T' })).toThrow(/No part "T"/);
  });
});
