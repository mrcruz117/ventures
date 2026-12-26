import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { gameId, parseGame } from '../src/engine/index.ts';
import { pigeonPanic } from '../src/games/pigeon-panic.ts';
import { botPlay, type Style } from '../test/bot.ts';

const def = parseGame(pigeonPanic);
const styles: Style[] = ['dodger', 'wander', 'idle', 'dodger'];
const plays = Array.from({ length: 100 }, (_, i) => botPlay(def, (Math.imul(i + 1, 2654435761) >>> 0), styles[i % styles.length]!));
const out = path.join(import.meta.dirname, '../test/fixtures/plays.json');
writeFileSync(out, JSON.stringify({ game: gameId(def), plays }, null, 1) + '\n');
const scores = plays.map((p) => p.score);
console.log(`${plays.length} plays → ${out}; scores ${Math.min(...scores)}–${Math.max(...scores)}; longest recording ${Math.max(...plays.map((p) => p.recording.length))} chars`);
