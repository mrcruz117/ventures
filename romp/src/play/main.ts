import {
  FIELD_H,
  FIELD_W,
  FP,
  HERO_FLOOR,
  Recorder,
  TICKS_PER_SECOND,
  createGame,
  encodeRecording,
  gameId,
  loadGame,
  type DodgeGame,
  type Game,
  type GameEvent,
  type Input,
  type Sprite,
} from '../engine/index.ts';

const STEP_MS = 1000 / TICKS_PER_SECOND;
const MAX_STEPS_PER_FRAME = 8;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const log = (event: string, data: Record<string, unknown> = {}): void => console.info(`[romp] ${event}`, JSON.stringify(data));

function show(id: 'start' | 'game' | 'end' | 'broken'): void {
  for (const s of document.querySelectorAll<HTMLElement>('.screen')) s.classList.toggle('on', s.id === id);
}

function spriteCanvas(def: DodgeGame, sprite: Sprite): HTMLCanvasElement {
  const n = sprite.rows.length;
  const c = document.createElement('canvas');
  c.width = n;
  c.height = n;
  paintSprite(c, def, sprite);
  return c;
}

function paintSprite(c: HTMLCanvasElement, def: DodgeGame, sprite: Sprite): void {
  const n = sprite.rows.length;
  c.width = n;
  c.height = n;
  const g = c.getContext('2d');
  if (!g) return;
  sprite.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      if (ch === '.') continue;
      g.fillStyle = def.palette[parseInt(ch, 16)]!;
      g.fillRect(x, y, 1, 1);
    }
  });
}

function css(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function readBest(key: string): number {
  try {
    return Number(localStorage.getItem(key) ?? '0') || 0;
  } catch {
    log('storage.unavailable', { op: 'read' });
    return 0;
  }
}

function writeBest(key: string, score: number): void {
  try {
    localStorage.setItem(key, String(score));
  } catch {
    log('storage.unavailable', { op: 'write' });
  }
}

interface Popup { text: string; x: number; y: number; age: number }

function boot(def: DodgeGame): void {
  const id = gameId(def);
  const bestKey = `romp:best:${id.toString(36)}`;
  const art = new Map<string, HTMLCanvasElement>();
  for (const [name, s] of Object.entries(def.sprites)) art.set(name, spriteCanvas(def, s));

  document.title = `${def.title} · Romp`;
  $('title').textContent = def.title;
  paintSprite($<HTMLCanvasElement>('start-hero'), def, def.sprites[def.hero.sprite]!);

  const legend = $('legend');
  const seen = new Set<string>();
  for (const k of def.things) {
    const key = `${k.effect}:${k.sprite}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const li = document.createElement('li');
    const icon = spriteCanvas(def, def.sprites[k.sprite]!);
    icon.className = 'pix';
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = k.effect === 'hit' ? 'Dodge' : 'Grab';
    const label = document.createElement('span');
    label.textContent = k.effect === 'point' ? `${k.name} +${k.points}` : k.name;
    li.append(icon, tag, label);
    legend.append(li);
  }
  $('rules').textContent = `${def.rules.lives} ${def.rules.lives === 1 ? 'life' : 'lives'} · ${def.rules.seconds} seconds · drag to move`;

  const field = $<HTMLCanvasElement>('field');
  const stage = $('stage');
  const ctx = field.getContext('2d')!;
  let scale = 1;
  let dpr = 1;

  const fit = (): void => {
    const box = stage.getBoundingClientRect();
    scale = Math.min(box.width / FIELD_W, box.height / FIELD_H);
    dpr = Math.min(3, window.devicePixelRatio || 1);
    field.style.width = `${Math.floor(FIELD_W * scale)}px`;
    field.style.height = `${Math.floor(FIELD_H * scale)}px`;
    field.width = Math.floor(FIELD_W * scale * dpr);
    field.height = Math.floor(FIELD_H * scale * dpr);
  };

  let game: Game | null = null;
  let recorder: Recorder | null = null;
  let target: Input = null;
  let drag: { pointer: number; fingerX: number; heroX: number } | null = null;
  let keys = 0;
  let acc = 0;
  let last = 0;
  let shake = 0;
  let popups: Popup[] = [];
  const lives = $('lives');
  const score = $('score');
  const scoreBox = score.parentElement!;
  const clock = $('clock-fill');
  let colors = { skyTop: '', skyBottom: '', roof: '', roofEdge: '', ink: '' };

  const fieldX = (clientX: number): number => (clientX - field.getBoundingClientRect().left) / scale;

  const gameEl = $('game');
  gameEl.addEventListener('pointerdown', (e) => {
    if (!game || drag) return;
    drag = { pointer: e.pointerId, fingerX: fieldX(e.clientX), heroX: game.state.heroX / FP };
    try {
      gameEl.setPointerCapture(e.pointerId);
    } catch {
      log('pointer.capture-failed', { pointer: e.pointerId });
    }
    e.preventDefault();
  });
  gameEl.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    target = Math.round(Math.min(FIELD_W, Math.max(0, drag.heroX + fieldX(e.clientX) - drag.fingerX)));
    e.preventDefault();
  });
  const release = (e: PointerEvent): void => {
    if (drag && e.pointerId === drag.pointer) drag = null;
  };
  gameEl.addEventListener('pointerup', release);
  gameEl.addEventListener('pointercancel', release);
  window.addEventListener('keydown', (e) => {
    if (!game) return;
    if (e.key === 'ArrowLeft') keys = -1;
    else if (e.key === 'ArrowRight') keys = 1;
    else return;
    target = keys < 0 ? 0 : FIELD_W;
    e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (!game || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    keys = 0;
    target = Math.round(game.state.heroX / FP);
  });

  const renderLives = (n: number): void => {
    lives.replaceChildren(...Array.from({ length: def.rules.lives }, (_, i) => {
      const h = document.createElement('i');
      if (i >= n) h.className = 'off';
      return h;
    }));
  };

  const onEvents = (events: GameEvent[]): void => {
    for (const ev of events) {
      if (ev.type === 'hit') {
        shake = 14;
        renderLives(game!.state.lives);
        navigator.vibrate?.(60);
      } else if (ev.type === 'point') {
        popups.push({ text: `+${ev.points}`, x: ev.x / FP, y: ev.y / FP, age: 0 });
      }
      if (ev.type === 'point' || ev.type === 'dodge') {
        score.textContent = String(game!.state.score);
        scoreBox.classList.remove('bump');
        void scoreBox.offsetWidth;
        scoreBox.classList.add('bump');
      }
    }
  };

  const draw = (): void => {
    if (!game) return;
    const s = game.state;
    const k = scale * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, field.height);
    sky.addColorStop(0, colors.skyTop);
    sky.addColorStop(1, colors.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, field.width, field.height);
    const jx = shake > 0 ? (((s.tick * 7) % 5) - 2) * shake * 0.25 : 0;
    ctx.setTransform(k, 0, 0, k, jx * k, 0);
    ctx.imageSmoothingEnabled = false;

    for (const t of s.things) {
      const kind = def.things[t.kind]!;
      const img = art.get(kind.sprite)!;
      const size = t.size / FP;
      ctx.drawImage(img, t.x / FP, t.y / FP, size, size);
    }

    const roofY = FIELD_H - HERO_FLOOR;
    ctx.fillStyle = colors.roof;
    ctx.fillRect(-8, roofY, FIELD_W + 16, FIELD_H - roofY);
    ctx.fillStyle = colors.roofEdge;
    ctx.fillRect(-8, roofY, FIELD_W + 16, 6);

    const hurt = s.tick < s.hurtUntil;
    if (!hurt || Math.floor(s.tick / 5) % 2 === 0) {
      const hs = s.heroSize / FP;
      ctx.drawImage(art.get(def.hero.sprite)!, s.heroX / FP - hs / 2, s.heroY / FP - hs / 2, hs, hs);
    }

    ctx.font = '900 22px ui-rounded, system-ui, sans-serif';
    ctx.textAlign = 'center';
    popups = popups.filter((p) => p.age < 40);
    for (const p of popups) {
      ctx.globalAlpha = 1 - p.age / 40;
      ctx.fillStyle = colors.ink;
      ctx.fillText(p.text, p.x, p.y - p.age * 0.8);
      p.age++;
    }
    ctx.globalAlpha = 1;
    if (shake > 0) shake--;

    clock.style.transform = `scaleX(${Math.max(0, 1 - s.tick / (def.rules.seconds * TICKS_PER_SECOND))})`;
  };

  const finish = (): void => {
    if (!game || !recorder) return;
    const s = game.state;
    const rec = recorder.finish();
    const encoded = encodeRecording(rec);
    const prev = readBest(bestKey);
    const isBest = s.score > prev;
    if (isBest) writeBest(bestKey, s.score);
    log('play.end', { game: id, seed: game.seed, score: s.score, ticks: s.tick, reason: s.over, recordingBytes: encoded.length });
    $('end-reason').textContent = s.over === 'lives' ? 'Out of lives' : "Time's up";
    $('end-score').textContent = String(s.score);
    const best = $('end-best');
    best.textContent = isBest ? (prev > 0 ? 'New best!' : 'First score on the board') : prev > 0 ? `Best ${prev}` : '';
    best.classList.toggle('new', isBest);
    const end = $('end');
    end.dataset['score'] = String(s.score);
    end.dataset['recording'] = encoded;
    game = null;
    recorder = null;
    show('end');
  };

  const frame = (now: number): void => {
    if (!game || !recorder) return;
    acc += Math.min(250, now - last);
    last = now;
    let steps = 0;
    while (acc >= STEP_MS && steps < MAX_STEPS_PER_FRAME && !game.state.over) {
      recorder.push(target);
      onEvents(game.step(target));
      acc -= STEP_MS;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) acc = 0;
    draw();
    if (game.state.over) {
      setTimeout(finish, 450);
      return;
    }
    requestAnimationFrame(frame);
  };

  const start = (): void => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    game = createGame(def, seed);
    recorder = new Recorder(id, seed);
    target = null;
    drag = null;
    keys = 0;
    shake = 0;
    popups = [];
    colors = { skyTop: css('--sky-top'), skyBottom: css('--sky-bottom'), roof: css('--roof'), roofEdge: css('--roof-edge'), ink: css('--ink') };
    score.textContent = '0';
    renderLives(def.rules.lives);
    show('game');
    fit();
    log('play.start', { game: id, seed });
    acc = 0;
    last = performance.now();
    draw();
    requestAnimationFrame(frame);
  };

  window.addEventListener('resize', () => {
    if (game) {
      fit();
      draw();
    }
  });
  $('play').addEventListener('click', start);
  $('again').addEventListener('click', start);
  show('start');
  log('game.loaded', { game: id, title: def.title, type: def.type });
}

function broken(why: string, detail: Record<string, unknown>): void {
  $('broken-why').textContent = why;
  show('broken');
  console.warn('[romp] game.invalid', JSON.stringify(detail));
}

function main(): void {
  let raw: unknown;
  try {
    raw = JSON.parse($('romp-game').textContent ?? '');
  } catch {
    broken('The game file is not valid JSON.', { reason: 'not json' });
    return;
  }
  const r = loadGame(raw);
  if (!r.ok) {
    broken(r.error.message, { field: r.error.field, message: r.error.message });
    return;
  }
  try {
    boot(r.game);
  } catch (e) {
    broken('This game could not start.', { reason: 'boot failed', error: String(e) });
  }
}

main();
