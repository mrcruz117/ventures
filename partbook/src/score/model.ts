export interface NoteEvent {
  readonly startBeats: number;
  readonly startSeconds: number;
  readonly durationBeats: number;
  readonly durationSeconds: number;
  readonly midi: number;
  readonly bar: number;
}

export interface Bar {
  readonly index: number;
  readonly label: string;
  readonly startBeats: number;
  readonly startSeconds: number;
}

export interface Part {
  readonly id: string;
  readonly name: string;
  readonly notes: readonly NoteEvent[];
}

export interface TempoChange {
  readonly atBeats: number;
  readonly bpm: number;
}

export interface Score {
  readonly title: string;
  readonly composer: string;
  readonly parts: readonly Part[];
  readonly bars: readonly Bar[];
  readonly tempo: readonly TempoChange[];
  readonly durationBeats: number;
  readonly durationSeconds: number;
}

export const DEFAULT_BPM = 120;

export function secondsAt(tempo: readonly TempoChange[], beats: number): number {
  let seconds = 0;
  let fromBeats = 0;
  let bpm = DEFAULT_BPM;
  for (const change of tempo) {
    if (change.atBeats >= beats) break;
    seconds += ((change.atBeats - fromBeats) * 60) / bpm;
    fromBeats = change.atBeats;
    bpm = change.bpm;
  }
  return seconds + ((beats - fromBeats) * 60) / bpm;
}

export function frequencyOf(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}
