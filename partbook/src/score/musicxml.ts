import { secondsAt, type Bar, type NoteEvent, type Part, type Score, type TempoChange } from './model.ts';

export class ScoreError extends Error {
  override name = 'ScoreError';
}

const STEP_SEMITONES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

interface RawNote {
  startBeats: number;
  durationBeats: number;
  midi: number;
  bar: number;
}

interface RawBar {
  label: string;
  startBeats: number;
}

interface RawPart {
  id: string;
  name: string;
  notes: RawNote[];
  bars: RawBar[];
  endBeats: number;
}

export function parseMusicXml(xml: string): Score {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) throw new ScoreError('This file is not valid MusicXML.');
  const root = doc.documentElement;
  if (root.localName === 'score-timewise') throw new ScoreError('Timewise MusicXML is not supported yet.');
  if (root.localName !== 'score-partwise') throw new ScoreError('This file is not a MusicXML score.');

  const names = partNames(root);
  const tempo = new Map<number, number>();
  const raw = children(root, 'part').map((el) => readPart(el, names.get(el.getAttribute('id') ?? '') ?? '', tempo));
  const first = raw[0];
  if (!first) throw new ScoreError('This score has no parts.');
  for (const part of raw) {
    if (part.bars.length !== first.bars.length) throw new ScoreError(`Part "${part.name}" has a different number of bars.`);
  }

  const tempoMap: TempoChange[] = [...tempo].map(([atBeats, bpm]) => ({ atBeats, bpm })).sort((a, b) => a.atBeats - b.atBeats);
  const toSeconds = (beats: number): number => secondsAt(tempoMap, beats);
  const bars: Bar[] = first.bars.map((b, index) => ({ index, label: b.label, startBeats: b.startBeats, startSeconds: toSeconds(b.startBeats) }));
  const parts: Part[] = raw.map((p) => ({
    id: p.id,
    name: p.name,
    notes: p.notes.map((n): NoteEvent => {
      const startSeconds = toSeconds(n.startBeats);
      return { ...n, startSeconds, durationSeconds: toSeconds(n.startBeats + n.durationBeats) - startSeconds };
    })
  }));
  const durationBeats = Math.max(...raw.map((p) => p.endBeats));

  return {
    title: text(root, 'movement-title') || text(child(root, 'work'), 'work-title') || 'Untitled',
    composer: composerOf(root),
    parts,
    bars,
    tempo: tempoMap,
    durationBeats,
    durationSeconds: toSeconds(durationBeats)
  };
}

function readPart(el: Element, name: string, tempo: Map<number, number>): RawPart {
  const id = el.getAttribute('id') ?? '';
  const notes: RawNote[] = [];
  const bars: RawBar[] = [];
  const openTies = new Map<string, RawNote>();
  let divisions = 1;
  let transpose = 0;
  let barStart = 0;

  for (const measure of children(el, 'measure')) {
    const bar = bars.length;
    bars.push({ label: measure.getAttribute('number') ?? String(bar + 1), startBeats: barStart });
    let cursor = barStart;
    let barEnd = barStart;
    let lastStart = barStart;

    for (const item of Array.from(measure.children)) {
      switch (item.localName) {
        case 'attributes': {
          const d = Number(text(item, 'divisions'));
          if (d > 0) divisions = d;
          const t = child(item, 'transpose');
          if (t) transpose = Number(text(t, 'chromatic') || 0) + 12 * Number(text(t, 'octave-change') || 0);
          break;
        }
        case 'direction':
        case 'sound': {
          const sound = item.localName === 'sound' ? item : child(item, 'sound');
          const bpm = Number(sound?.getAttribute('tempo'));
          if (bpm > 0 && !tempo.has(cursor)) tempo.set(cursor, bpm);
          break;
        }
        case 'backup':
          cursor -= Number(text(item, 'duration')) / divisions;
          break;
        case 'forward':
          cursor += Number(text(item, 'duration')) / divisions;
          barEnd = Math.max(barEnd, cursor);
          break;
        case 'note': {
          if (child(item, 'grace') || child(item, 'cue')) break;
          const durationBeats = Number(text(item, 'duration')) / divisions;
          const startBeats = child(item, 'chord') ? lastStart : cursor;
          lastStart = startBeats;
          cursor = startBeats + durationBeats;
          barEnd = Math.max(barEnd, cursor);
          const pitch = child(item, 'pitch');
          if (!pitch) break;
          const midi = midiOf(pitch) + transpose;
          const key = `${text(item, 'voice') || '1'}:${midi}`;
          const ties = children(item, 'tie').map((t) => t.getAttribute('type'));
          const held = ties.includes('stop') ? openTies.get(key) : undefined;
          const note = held ?? { startBeats, durationBeats: 0, midi, bar };
          note.durationBeats = startBeats + durationBeats - note.startBeats;
          if (!held) notes.push(note);
          if (ties.includes('start')) openTies.set(key, note);
          else openTies.delete(key);
          break;
        }
      }
    }
    barStart = barEnd;
  }

  notes.sort((a, b) => a.startBeats - b.startBeats || a.midi - b.midi);
  return { id, name: name || id, notes, bars, endBeats: barStart };
}

function partNames(root: Element): Map<string, string> {
  const names = new Map<string, string>();
  for (const sp of children(child(root, 'part-list'), 'score-part')) {
    names.set(sp.getAttribute('id') ?? '', text(sp, 'part-name'));
  }
  return names;
}

function composerOf(root: Element): string {
  const creators = children(child(root, 'identification'), 'creator');
  const composer = creators.find((c) => c.getAttribute('type') === 'composer') ?? creators[0];
  return composer?.textContent?.trim() ?? '';
}

function midiOf(pitch: Element): number {
  const step = STEP_SEMITONES[text(pitch, 'step')];
  if (step === undefined) throw new ScoreError(`Unknown note step "${text(pitch, 'step')}".`);
  return (Number(text(pitch, 'octave')) + 1) * 12 + step + Math.round(Number(text(pitch, 'alter') || 0));
}

function children(el: Element | undefined, name: string): Element[] {
  return el ? Array.from(el.children).filter((c) => c.localName === name) : [];
}

function child(el: Element | undefined, name: string): Element | undefined {
  return children(el, name)[0];
}

function text(el: Element | undefined, name: string): string {
  return child(el, name)?.textContent?.trim() ?? '';
}
