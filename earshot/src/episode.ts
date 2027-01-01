import { readFileSync } from 'node:fs';

export const EPISODE_FORMAT = 'earshot.episode/1';

export type Line = { speaker: string; text: string; meaning: string };
export type RightReply = { text: string; meaning: string; right: true; next: string };
export type WrongReply = { text: string; meaning: string; consequence: string };
export type Reply = RightReply | WrongReply;
export type Choice = { replies: [Reply, Reply, Reply] };
export type Then = { goto: string } | { end: true } | { return: true } | { choice: Choice };
export type Scene = { id: string; lines: Line[]; then: Then };
export type CastMember = { id: string; name: string };

export type Episode = {
  format: typeof EPISODE_FORMAT;
  id: string;
  title: string;
  cast: CastMember[];
  properNouns: string[];
  start: string;
  scenes: Scene[];
};

export type Issue = { path: string; message: string };

export class EpisodeError extends Error {
  readonly issues: readonly Issue[];
  constructor(source: string, issues: readonly Issue[]) {
    super(`${source}: invalid episode\n${issues.map((i) => `  ${i.path}: ${i.message}`).join('\n')}`);
    this.name = 'EpisodeError';
    this.issues = issues;
  }
}

type Obj = Record<string, unknown>;

const field = (path: string, key: string) => (path ? `${path}.${key}` : key);

class Checker {
  readonly issues: Issue[] = [];

  fail(path: string, message: string): undefined {
    this.issues.push({ path: path || 'episode', message });
    return undefined;
  }

  object(value: unknown, path: string, keys: readonly string[]): Obj | undefined {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return this.fail(path, 'must be an object');
    const obj = value as Obj;
    for (const key of Object.keys(obj)) if (!keys.includes(key)) this.fail(field(path, key), 'is not a known field');
    return obj;
  }

  text(obj: Obj, key: string, path: string): string | undefined {
    const value = obj[key];
    if (value === undefined) return this.fail(field(path, key), 'is required');
    if (typeof value !== 'string' || value.trim() === '') return this.fail(field(path, key), 'must be a non-empty string');
    return value;
  }

  list(obj: Obj, key: string, path: string): unknown[] | undefined {
    const value = obj[key];
    if (value === undefined) return this.fail(field(path, key), 'is required');
    if (!Array.isArray(value)) return this.fail(field(path, key), 'must be a list');
    return value;
  }
}

function checkLine(c: Checker, value: unknown, path: string, cast: ReadonlySet<string>): void {
  const line = c.object(value, path, ['speaker', 'text', 'meaning']);
  if (!line) return;
  const speaker = c.text(line, 'speaker', path);
  if (speaker !== undefined && !cast.has(speaker)) c.fail(`${path}.speaker`, `"${speaker}" is not in the cast`);
  c.text(line, 'text', path);
  c.text(line, 'meaning', path);
}

function checkScene(c: Checker, scene: Scene, path: string, ids: ReadonlySet<string>, consequences: Set<string>): void {
  const ref = (id: unknown, at: string) => {
    if (typeof id !== 'string' || id === '') return c.fail(at, 'is required');
    if (!ids.has(id)) return c.fail(at, `scene "${id}" does not exist`);
    return id;
  };
  const then = c.object(scene.then, `${path}.then`, ['goto', 'end', 'return', 'choice']);
  if (!then) return;
  const kinds = Object.keys(then);
  if (kinds.length !== 1) {
    c.fail(`${path}.then`, 'needs exactly one of goto, end, return, choice');
    return;
  }
  if ('goto' in then) ref(then.goto, `${path}.then.goto`);
  if ('end' in then && then.end !== true) c.fail(`${path}.then.end`, 'must be true');
  if ('return' in then && then.return !== true) c.fail(`${path}.then.return`, 'must be true');
  if (!('choice' in then)) return;
  const choicePath = `${path}.then.choice`;
  const choice = c.object(then.choice, choicePath, ['replies']);
  if (!choice) return;
  const replies = c.list(choice, 'replies', choicePath);
  if (!replies) return;
  const repliesPath = `${choicePath}.replies`;
  if (replies.length !== 3) c.fail(repliesPath, `needs exactly 3 replies, has ${replies.length}`);
  let right = 0;
  replies.forEach((value, i) => {
    const p = `${repliesPath}[${i}]`;
    const reply = c.object(value, p, ['text', 'meaning', 'right', 'next', 'consequence']);
    if (!reply) return;
    c.text(reply, 'text', p);
    c.text(reply, 'meaning', p);
    if (reply.right !== undefined && reply.right !== true) c.fail(`${p}.right`, 'must be true, or left out on a wrong reply');
    if (reply.right === true) {
      right++;
      ref(reply.next, `${p}.next`);
      if (reply.consequence !== undefined) c.fail(`${p}.consequence`, 'the right reply has no consequence scene');
    } else {
      const consequence = ref(reply.consequence, `${p}.consequence`);
      if (consequence) consequences.add(consequence);
      if (reply.next !== undefined) c.fail(`${p}.next`, 'a wrong reply plays its consequence, not next');
    }
  });
  if (right === 0) c.fail(repliesPath, 'no reply is marked right');
  if (right > 1) c.fail(repliesPath, `${right} replies are marked right; exactly one must be`);
}

export function parseEpisode(value: unknown, source = 'episode'): Episode {
  const c = new Checker();
  const root = c.object(value, '', ['format', 'id', 'title', 'cast', 'properNouns', 'start', 'scenes']);
  if (!root) throw new EpisodeError(source, c.issues);
  if (root.format !== EPISODE_FORMAT) c.fail('format', `must be "${EPISODE_FORMAT}"`);
  c.text(root, 'id', '');
  c.text(root, 'title', '');

  const castIds = new Set<string>();
  c.list(root, 'cast', '')?.forEach((value, i) => {
    const at = `cast[${i}]`;
    const member = c.object(value, at, ['id', 'name']);
    if (!member) return;
    const id = c.text(member, 'id', at);
    c.text(member, 'name', at);
    if (id === undefined) return;
    if (castIds.has(id)) c.fail(`${at}.id`, `"${id}" is used twice`);
    castIds.add(id);
  });

  c.list(root, 'properNouns', '')?.forEach((value, i) => {
    if (typeof value !== 'string' || value.trim() === '') c.fail(`properNouns[${i}]`, 'must be a non-empty string');
  });

  const scenes: Scene[] = [];
  const sceneIds = new Set<string>();
  const rawScenes = c.list(root, 'scenes', '');
  if (rawScenes?.length === 0) c.fail('scenes', 'needs at least one scene');
  rawScenes?.forEach((value, i) => {
    const at = `scenes[${i}]`;
    const scene = c.object(value, at, ['id', 'lines', 'then']);
    if (!scene) return;
    const id = c.text(scene, 'id', at);
    if (id !== undefined && sceneIds.has(id)) c.fail(`${at}.id`, `"${id}" is used twice`);
    if (id !== undefined) sceneIds.add(id);
    const lines = c.list(scene, 'lines', at);
    if (lines?.length === 0) c.fail(`${at}.lines`, 'needs at least one line');
    lines?.forEach((line, j) => checkLine(c, line, `${at}.lines[${j}]`, castIds));
    if (scene.then === undefined) c.fail(`${at}.then`, 'is required');
    scenes.push(scene as Scene);
  });

  const start = c.text(root, 'start', '');
  if (start !== undefined && !sceneIds.has(start)) c.fail('start', `scene "${start}" does not exist`);

  const consequences = new Set<string>();
  scenes.forEach((scene, i) => {
    if (scene.then !== undefined) checkScene(c, scene, `scenes[${i}]`, sceneIds, consequences);
  });
  scenes.forEach((scene, i) => {
    if (typeof scene.then === 'object' && scene.then !== null && 'return' in scene.then && !consequences.has(scene.id)) {
      c.fail(`scenes[${i}].then.return`, 'only a consequence scene can return to its choice');
    }
  });

  if (c.issues.length > 0) throw new EpisodeError(source, c.issues);
  return root as Episode;
}

export function loadEpisode(file: string): Episode {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new EpisodeError(file, [{ path: 'episode', message: `is not readable JSON (${(err as Error).message})` }]);
  }
  return parseEpisode(json, file);
}
