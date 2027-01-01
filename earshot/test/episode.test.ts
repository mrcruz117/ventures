import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EpisodeError, loadEpisode, parseEpisode } from '../src/episode.ts';

const fixture = (name: string) => new URL(`fixtures/${name}`, import.meta.url).pathname;
type RawReply = Record<string, unknown>;
type RawScene = { id: string; line?: unknown; lines: Record<string, unknown>[]; then: Record<string, unknown> };
type Raw = { format: string; start: string; scenes: RawScene[] };

const raw = (): Raw => JSON.parse(readFileSync(fixture('episode-repaired.json'), 'utf8')) as Raw;
const scene = (e: Raw, i: number): RawScene => e.scenes[i]!;
const replies = (e: Raw): RawReply[] => (scene(e, 0).then.choice as { replies: RawReply[] }).replies;

function issues(load: () => unknown): string[] {
  try {
    load();
  } catch (err) {
    assert.ok(err instanceof EpisodeError);
    return err.issues.map((i) => `${i.path}: ${i.message}`);
  }
  assert.fail('expected the episode to be rejected');
}

test('a well-formed episode loads', () => {
  const episode = loadEpisode(fixture('episode-repaired.json'));
  assert.equal(episode.format, 'earshot.episode/1');
  assert.equal(episode.scenes.length, 4);
});

test('an episode with no right reply is rejected, naming the replies field', () => {
  assert.deepEqual(issues(() => loadEpisode(fixture('broken-no-right-reply.json'))), ['scenes[0].then.choice.replies: no reply is marked right']);
});

test('a dangling consequence scene is rejected, naming the consequence field', () => {
  const found = issues(() => loadEpisode(fixture('broken-dangling-consequence.json')));
  assert.ok(found.includes('scenes[0].then.choice.replies[2].consequence: scene "confundido" does not exist'), found.join('\n'));
});

test('each kind of broken field is named', () => {
  const cases: [string, (e: Raw) => void, string][] = [
    ['wrong version', (e) => (e.format = 'earshot.episode/0'), 'format: must be "earshot.episode/1"'],
    ['unknown speaker', (e) => (scene(e, 0).lines[0]!.speaker = 'pablo'), 'scenes[0].lines[0].speaker: "pablo" is not in the cast'],
    ['missing meaning', (e) => delete scene(e, 3).lines[1]!.meaning, 'scenes[3].lines[1].meaning: is required'],
    ['two replies', (e) => replies(e).pop(), 'scenes[0].then.choice.replies: needs exactly 3 replies, has 2'],
    ['two right replies', (e) => Object.assign(replies(e)[1]!, { right: true, next: 'habitacion', consequence: undefined }), 'scenes[0].then.choice.replies: 2 replies are marked right; exactly one must be'],
    ['wrong reply with next', (e) => (replies(e)[1]!.next = 'habitacion'), 'scenes[0].then.choice.replies[1].next: a wrong reply plays its consequence, not next'],
    ['missing start scene', (e) => (e.start = 'nowhere'), 'start: scene "nowhere" does not exist'],
    ['dangling goto', (e) => (scene(e, 3).then = { goto: 'nowhere' }), 'scenes[3].then.goto: scene "nowhere" does not exist'],
    ['two endings', (e) => (scene(e, 3).then = { end: true, goto: 'llegada' }), 'scenes[3].then: needs exactly one of goto, end, return, choice'],
    ['typo field', (e) => (scene(e, 0).line = []), 'scenes[0].line: is not a known field'],
    ['duplicate scene', (e) => (scene(e, 1).id = 'llegada'), 'scenes[1].id: "llegada" is used twice'],
    ['stray return', (e) => (scene(e, 3).then = { return: true }), 'scenes[3].then.return: only a consequence scene can return to its choice'],
  ];
  for (const [name, mutate, expected] of cases) {
    const episode = raw();
    mutate(episode);
    const found = issues(() => parseEpisode(JSON.parse(JSON.stringify(episode))));
    assert.ok(found.includes(expected), `${name}: got\n${found.join('\n')}`);
  }
});

test('unreadable JSON is rejected with the file named', () => {
  assert.throws(() => loadEpisode(fixture('known-beginner.txt')), (err: unknown) => err instanceof EpisodeError && err.message.startsWith(fixture('known-beginner.txt')));
});
