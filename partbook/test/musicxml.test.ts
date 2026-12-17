import { describe, expect, it } from 'vitest';
import { bundledPiece } from '../src/score/library.ts';
import { parseMusicXml, ScoreError } from '../src/score/musicxml.ts';
import type { Score } from '../src/score/model.ts';

const BPM = 76;
const sec = (beats: number): number => (beats * 60) / BPM;

describe('bundled piece', () => {
  const { score } = bundledPiece;

  it('has the title, composer and four voice parts in score order', () => {
    expect(score.title).toBe('Herzliebster Jesu, was hast du verbrochen');
    expect(score.composer).toBe('J. S. Bach');
    expect(score.parts.map((p) => p.name)).toEqual(['Soprano', 'Alto', 'Tenor', 'Bass']);
  });

  it.each([
    ['Soprano', 43, 67, 67],
    ['Alto', 52, 62, 62],
    ['Tenor', 48, 58, 59],
    ['Bass', 47, 55, 43]
  ])('%s has %i notes, first and last matching the score', (name, count, firstMidi, lastMidi) => {
    const part = score.parts.find((p) => p.name === name);
    expect(part?.notes).toHaveLength(count);
    const first = part?.notes[0];
    const last = part?.notes.at(-1);
    expect(first).toMatchObject({ midi: firstMidi, startBeats: 0, durationBeats: 1, bar: 0 });
    expect(last).toMatchObject({ midi: lastMidi, startBeats: 41, durationBeats: 3, bar: 11 });
    expect(first?.startSeconds).toBe(0);
    expect(last?.startSeconds).toBeCloseTo(sec(41), 6);
    expect(last?.durationSeconds).toBeCloseTo(sec(3), 6);
  });

  it('starts with a one-beat pickup bar and runs 44 beats', () => {
    expect(score.bars).toHaveLength(12);
    expect(score.bars[0]).toMatchObject({ label: '0', startBeats: 0 });
    expect(score.bars[1]).toMatchObject({ label: '1', startBeats: 1 });
    expect(score.bars[11]).toMatchObject({ label: '11', startBeats: 41 });
    expect(score.durationBeats).toBe(44);
    expect(score.durationSeconds).toBeCloseTo(sec(44), 6);
  });

  it('keeps every part time-ordered without overlaps', () => {
    for (const part of score.parts) {
      part.notes.forEach((n, i) => {
        const next = part.notes[i + 1];
        if (next) expect(n.startBeats + n.durationBeats).toBeLessThanOrEqual(next.startBeats);
      });
    }
  });
});

function score(measures: string, parts = 1, extra = ''): Score {
  const ids = Array.from({ length: parts }, (_, i) => `P${i + 1}`);
  return parseMusicXml(`<?xml version="1.0"?>
<score-partwise version="4.0">
  <work><work-title>T</work-title></work>
  <part-list>${ids.map((id) => `<score-part id="${id}"><part-name>${id}</part-name></score-part>`).join('')}</part-list>
  ${ids.map((id) => `<part id="${id}">${measures}</part>`).join('')}${extra}
</score-partwise>`);
}

const note = (step: string, octave: number, duration: number, inner = ''): string =>
  `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration>${inner}</note>`;

describe('parseMusicXml', () => {
  it('merges tied notes into one event across a barline', () => {
    const s = score(
      `<measure number="1"><attributes><divisions>2</divisions></attributes>${note('C', 4, 6)}${note('D', 4, 2, '<tie type="start"/>')}</measure>
       <measure number="2">${note('D', 4, 4, '<tie type="stop"/>')}${note('E', 4, 4)}</measure>`
    );
    expect(s.parts[0]?.notes.map((n) => [n.midi, n.startBeats, n.durationBeats, n.bar])).toEqual([
      [60, 0, 3, 0],
      [62, 3, 3, 0],
      [64, 6, 2, 1]
    ]);
  });

  it('places chord notes together and follows backup into a second voice', () => {
    const s = score(
      `<measure number="1"><attributes><divisions>1</divisions></attributes>
        ${note('C', 4, 2)}${note('E', 4, 2, '<chord/>')}${note('G', 4, 2)}
        <backup><duration>4</duration></backup>
        ${note('C', 3, 4, '<voice>2</voice>')}</measure>`
    );
    expect(s.parts[0]?.notes.map((n) => [n.midi, n.startBeats])).toEqual([
      [48, 0],
      [60, 0],
      [64, 0],
      [67, 2]
    ]);
  });

  it('applies tempo changes to seconds and defaults to 120 bpm', () => {
    const s = score(
      `<measure number="1"><attributes><divisions>1</divisions></attributes>${note('C', 4, 4)}</measure>
       <measure number="2"><sound tempo="60"/>${note('D', 4, 4)}</measure>`
    );
    expect(s.parts[0]?.notes.map((n) => [n.startSeconds, n.durationSeconds])).toEqual([
      [0, 2],
      [2, 4]
    ]);
    expect(s.durationSeconds).toBe(6);
  });

  it('sounds transposing parts at concert pitch and skips rests and grace notes', () => {
    const s = score(
      `<measure number="1"><attributes><divisions>1</divisions><transpose><chromatic>0</chromatic><octave-change>-1</octave-change></transpose></attributes>
        <note><rest/><duration>1</duration></note>
        <note><grace/><pitch><step>B</step><octave>4</octave></pitch></note>
        ${note('C', 5, 3, '<alter>0</alter>')}</measure>`
    );
    expect(s.parts[0]?.notes.map((n) => [n.midi, n.startBeats])).toEqual([[60, 1]]);
  });

  it('rejects files that are not partwise MusicXML', () => {
    expect(() => parseMusicXml('<html><body/></html>')).toThrow(ScoreError);
    expect(() => parseMusicXml('<score-timewise/>')).toThrow(/Timewise/);
    expect(() => parseMusicXml('not xml')).toThrow(/not valid MusicXML/);
    expect(() => parseMusicXml('<score-partwise><part-list/></score-partwise>')).toThrow(/no parts/);
  });
});
