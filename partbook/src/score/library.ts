import herzliebster from './pieces/herzliebster.musicxml?raw';
import { parseMusicXml } from './musicxml.ts';
import type { Score } from './model.ts';

export interface Piece {
  readonly id: string;
  readonly source: string;
  readonly score: Score;
}

export const bundledPiece: Piece = {
  id: 'herzliebster',
  source: 'St John Passion, BWV 245',
  score: parseMusicXml(herzliebster)
};
