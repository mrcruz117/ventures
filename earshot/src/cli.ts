import { EpisodeError, loadEpisode } from './episode.ts';
import { formatReport, gate, readKnownWords } from './gate.ts';

const args = process.argv.slice(2);
const json = args.includes('--json');
const [episodeFile, knownFile] = args.filter((a) => a !== '--json');

if (!episodeFile || !knownFile) {
  console.error('usage: node earshot/src/cli.ts <episode.json> <known-words.txt> [--json]');
  process.exit(2);
}

try {
  const report = gate(loadEpisode(episodeFile), readKnownWords(knownFile));
  console.log(json ? JSON.stringify(report, null, 2) : formatReport(report));
  process.exitCode = report.pass ? 0 : 1;
} catch (err) {
  if (!(err instanceof EpisodeError) && !(err instanceof Error && 'code' in err)) throw err;
  console.error(err.message);
  process.exitCode = 2;
}
