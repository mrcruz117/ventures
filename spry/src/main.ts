import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { finish, startCounter, step, type ChairStandResult, type CounterState } from './chair/counter.ts';
import { unsteady, watchFraming, type Framing, type Steadiness } from './chair/framing.ts';
import { AGES, bandFor, rate, type Band, type Rating, type Sex } from './chair/norms.ts';
import { chairStandFigure } from './figure.ts';
import { animateScene, figurePath, headCentre, sceneSvg } from './illustration.ts';
import { log } from './log.ts';
import { cameraSource, loadLandmarker } from './pose/mediapipe.ts';
import { clearestLeg, type PoseFrame, type PoseSource } from './pose/pose.ts';
import { beep, say, unlockSound } from './voice.ts';

const TEST_MS = 30_000;
const READY_PAUSE_MS = 1_000;
const SIT_DOWN_MS = 2_500;
const LOST_AFTER_MS = 400;
const SETTLE_MS = 3_000;

type Screen =
  | { name: 'profile' }
  | { name: 'howto' }
  | { name: 'starting' }
  | { name: 'blocked'; why: 'camera' | 'tracker' }
  | { name: 'setup' }
  | { name: 'countdown' }
  | { name: 'test' }
  | { name: 'result'; result: ChairStandResult };

const $ = <T extends Element>(sel: string, root: ParentNode = document): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`${sel} missing`);
  return el;
};

const panel = $<HTMLElement>('#panel');
const video = $<HTMLVideoElement>('#video');
const overlay = $<SVGSVGElement>('#overlay');

let screen: Screen = { name: 'profile' };
let age = 50;
let sex: Sex = 'female';
let chosen: Sex | null = null;
let cleanups: (() => void)[] = [];
let tracker: Promise<PoseLandmarker> | null = null;
let source: PoseSource | null = null;
let steadiness: Steadiness = unsteady;
let counter: CounterState | null = null;
let lastFrame: PoseFrame | null = null;
let wakeLock: WakeLockSentinel | null = null;
let setupSince = 0;

const later = (ms: number, f: () => void): void => {
  const id = window.setTimeout(f, ms);
  cleanups.push(() => clearTimeout(id));
};

const CAMERA_SCREENS: readonly Screen['name'][] = ['starting', 'setup', 'countdown', 'test'];
const BACK: Record<Screen['name'], 'profile' | 'howto' | 'setup'> = { profile: 'profile', howto: 'profile', starting: 'howto', blocked: 'howto', setup: 'howto', countdown: 'setup', test: 'setup', result: 'profile' };

let armed = false;

function go(next: Screen): void {
  for (const c of cleanups) c();
  cleanups = [];
  if (!CAMERA_SCREENS.includes(next.name)) stopCamera();
  if (next.name !== 'profile' && !armed) {
    history.pushState({ spry: 'inside' }, '');
    armed = true;
  }
  screen = next;
  document.body.dataset['screen'] = next.name;
  log('screen', { name: next.name });
  RENDER[next.name]();
}

function loadTracker(): Promise<PoseLandmarker> {
  if (!tracker) {
    const began = performance.now();
    tracker = loadLandmarker().then(
      (t) => {
        log('tracker.loaded', { ms: Math.round(performance.now() - began) });
        return t;
      },
      (e: unknown) => {
        tracker = null;
        throw e;
      }
    );
  }
  return tracker;
}

const onCameraScreen = (): boolean => CAMERA_SCREENS.includes(screen.name);

async function startCamera(): Promise<void> {
  if (!video.srcObject) {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 1280 } }, audio: false });
    video.srcObject = stream;
    if (!onCameraScreen()) return stopCamera();
    await video.play();
    const s = stream.getVideoTracks()[0]?.getSettings();
    log('camera.started', { width: s?.width, height: s?.height });
  }
  const landmarker = await loadTracker();
  if (!onCameraScreen()) return stopCamera();
  source ??= cameraSource(video, landmarker);
  await source.start(onFrame);
}

function stopCamera(): void {
  source?.stop();
  source = null;
  const stream = video.srcObject;
  if (stream instanceof MediaStream) for (const t of stream.getTracks()) t.stop();
  if (stream) log('camera.stopped');
  video.srcObject = null;
  lastFrame = null;
  void keepAwake(false);
}

async function keepAwake(on: boolean): Promise<void> {
  try {
    if (on && !wakeLock && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    wakeLock = null;
  }
}

function onFrame(frame: PoseFrame): void {
  lastFrame = frame;
  if (screen.name === 'setup') {
    const was = steadiness;
    steadiness = watchFraming(steadiness, frame);
    if (frame.t - setupSince < SETTLE_MS) steadiness = { ...steadiness, ready: false };
    if (steadiness.framing !== was.framing || steadiness.ready !== was.ready) showFraming();
  }
  if (screen.name === 'test' && counter) {
    const before = counter.reps;
    counter = step(counter, frame);
    if (counter.reps > before) {
      beep();
      showCount(counter.reps);
    }
  }
  drawOverlay(frame);
}

function drawOverlay(frame: PoseFrame): void {
  const w = video.videoWidth || 720;
  const h = video.videoHeight || 1280;
  overlay.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const scale = h * 0.14;
  const ankle = { x: w * 0.6, y: h * 0.74 };
  const map = (v: { x: number; y: number }): { x: number; y: number } => ({ x: ankle.x + v.x * scale, y: ankle.y - v.y * scale });
  const guide = chairStandFigure(0);
  const head = headCentre(guide, map);
  const showGuide = screen.name === 'setup';
  let skeleton = '';
  if (frame.joints) {
    const { leg } = clearestLeg(frame.joints);
    const pts = [leg.shoulder, leg.hip, leg.knee, leg.ankle].map((p) => `${(p.x * w).toFixed(0)} ${(p.y * h).toFixed(0)}`);
    const n = frame.joints.nose;
    const shin = Math.hypot((leg.knee.x - leg.ankle.x) * w, (leg.knee.y - leg.ankle.y) * h);
    const neck = `M${(leg.shoulder.x * w).toFixed(0)} ${(leg.shoulder.y * h).toFixed(0)}L${(n.x * w).toFixed(0)} ${(n.y * h).toFixed(0)}`;
    skeleton = `<g class="you" style="stroke-width:${(shin * 0.16).toFixed(0)}px"><path d="M${pts.join('L')}${neck}"/><circle r="${(shin * 0.22).toFixed(0)}" cx="${(n.x * w).toFixed(0)}" cy="${(n.y * h).toFixed(0)}"/></g>`;
  }
  overlay.innerHTML =
    (showGuide ? `<g class="guide${steadiness.ready ? ' ready' : ''}" style="stroke-width:${(scale * 0.32).toFixed(0)}px"><path d="${figurePath(guide, map)}"/><circle r="${(scale * 0.3).toFixed(0)}" cx="${head.x.toFixed(0)}" cy="${head.y.toFixed(0)}"/></g>` : '') +
    skeleton;
}

const HINTS: Record<Framing, string> = {
  nobody: 'Sit in your chair, inside the outline',
  partly: 'Move back until head to feet fit',
  facing: 'Turn side-on to the phone',
  good: 'Hold still'
};

let spoken = { text: '', at: 0 };
function speakHint(text: string, force = false): void {
  const now = performance.now();
  if (!force && (text === spoken.text || now - spoken.at < 3500)) return;
  spoken = { text, at: now };
  say(text);
}

function showFraming(): void {
  const hint = document.querySelector<HTMLElement>('#hint');
  if (!hint) return;
  const ready = steadiness.ready;
  hint.textContent = ready ? 'Ready' : HINTS[steadiness.framing];
  hint.classList.toggle('ready', ready);
  if (ready) {
    speakHint('Ready', true);
    log('setup.ready');
    later(READY_PAUSE_MS, () => {
      if (screen.name === 'setup' && steadiness.ready) go({ name: 'countdown' });
    });
    return;
  }
  const text = HINTS[steadiness.framing];
  later(1200, () => {
    if (screen.name === 'setup' && !steadiness.ready && HINTS[steadiness.framing] === text) speakHint(text);
  });
}

function showCount(n: number): void {
  const el = document.querySelector<HTMLElement>('#count');
  if (!el) return;
  el.textContent = String(n);
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}

function rangeBar(reps: number, band: Band): string {
  const top = Math.max(band.high + 8, reps + 3);
  const pct = (n: number): string => `${((n / top) * 100).toFixed(1)}%`;
  return `<div class="range" aria-hidden="true">
    <div class="track"><i class="low" style="width:${pct(band.low)}"></i><i class="mid" style="left:${pct(band.low)};width:${pct(band.high - band.low)}"></i><i class="high" style="left:${pct(band.high)};right:0"></i></div>
    <b class="mark" style="left:${pct(reps)}"></b>
    <span style="left:${pct(band.low / 2)}">Below</span><span style="left:${pct((band.low + band.high) / 2)}">Average</span><span style="left:${pct((band.high + top) / 2)}">Above</span>
  </div>`;
}

const RATING: Record<Rating, string> = { below: 'Below average', average: 'Average', above: 'Above average' };

const RENDER: Record<Screen['name'], () => void> = {
  profile() {
    const ages = Array.from({ length: AGES.max - AGES.min + 1 }, (_, i) => AGES.min + i);
    panel.innerHTML = `
      <main class="screen profile">
        <p class="brand">Spry</p>
        <p class="tag">Test your leg strength with your phone camera. 30 seconds, no typing.</p>
        <h1>How old are you?</h1>
        <div class="picker">
          <button class="nudge" id="younger" aria-label="Younger">&minus;</button>
          <div class="wheel" id="wheel" role="listbox" aria-label="Age" tabindex="0">${ages.map((a) => `<span role="option" data-age="${a}">${a}</span>`).join('')}</div>
          <button class="nudge" id="older" aria-label="Older">+</button>
        </div>
        <h2 class="foot">You are</h2>
        <div class="pair">
          <button class="choice${chosen === 'female' ? ' picked' : ''}" data-sex="female">A woman</button>
          <button class="choice${chosen === 'male' ? ' picked' : ''}" data-sex="male">A man</button>
        </div>
        <p class="fine">Strength norms differ for women and men.</p>
      </main>`;
    const wheel = $<HTMLElement>('#wheel');
    const items = [...wheel.querySelectorAll<HTMLElement>('[data-age]')];
    const younger = $<HTMLButtonElement>('#younger');
    const older = $<HTMLButtonElement>('#older');
    const mark = (): void => {
      younger.disabled = age <= AGES.min;
      older.disabled = age >= AGES.max;
      for (const el of items) {
        const on = Number(el.dataset['age']) === age;
        el.classList.toggle('on', on);
        el.setAttribute('aria-selected', String(on));
      }
    };
    let driving = false;
    const centre = (a: number, smooth: boolean): void => {
      const el = items[a - AGES.min];
      driving = true;
      if (el) wheel.scrollTo({ left: el.offsetLeft - (wheel.clientWidth - el.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'instant' });
    };
    const settle = (): void => {
      const mid = wheel.scrollLeft + wheel.clientWidth / 2;
      let best = age;
      let bestD = Infinity;
      for (const el of items) {
        const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
        if (d < bestD) [best, bestD] = [Number(el.dataset['age']), d];
      }
      if (best !== age) {
        age = best;
        mark();
      }
    };
    let t = 0;
    wheel.addEventListener('scroll', () => {
      clearTimeout(t);
      t = window.setTimeout(() => {
        if (driving) driving = false;
        else settle();
      }, 120);
    });
    for (const ev of ['pointerdown', 'wheel'])
      wheel.addEventListener(ev, () => {
        driving = false;
      });
    const choose = (a: number, smooth = true): void => {
      age = Math.min(AGES.max, Math.max(AGES.min, a));
      mark();
      centre(age, smooth);
    };
    for (const el of items) el.addEventListener('click', () => choose(Number(el.dataset['age'])));
    const nudge = (d: number): void => choose(age + d, false);
    younger.addEventListener('click', () => nudge(-1));
    older.addEventListener('click', () => nudge(1));
    wheel.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        nudge(e.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    for (const b of panel.querySelectorAll<HTMLButtonElement>('[data-sex]'))
      b.addEventListener('click', () => {
        sex = b.dataset['sex'] === 'male' ? 'male' : 'female';
        chosen = sex;
        log('profile.chosen', { age, sex });
        go({ name: 'howto' });
      });
    mark();
    requestAnimationFrame(() => centre(age, false));
  },

  howto() {
    void loadTracker().catch(() => undefined);
    panel.innerHTML = `
      <main class="screen howto">
        <button class="back" id="back">Back</button>
        <div class="art">${sceneSvg(0)}</div>
        <h1>Chair stands</h1>
        <p class="lead">Arms crossed. Stand all the way up, sit back down. As many as you can in 30&nbsp;seconds.</p>
        <p class="fine">Use a sturdy chair without wheels, against a wall.</p>
        <button class="go" id="next">Set up the camera</button>
      </main>`;
    cleanups.push(animateScene($<SVGSVGElement>('.scene', panel)));
    $('#back').addEventListener('click', toProfile);
    $('#next').addEventListener('click', () => {
      unlockSound();
      go({ name: 'starting' });
    });
  },

  starting() {
    panel.innerHTML = `
      <main class="screen centred">
        <button class="back corner" id="back">Back</button>
        <div class="pulse" aria-hidden="true"></div>
        <h1>Getting the camera ready</h1>
        <p class="fine">Everything stays on this phone. Nothing is recorded or sent.</p>
      </main>`;
    $('#back').addEventListener('click', () => go({ name: 'howto' }));
    startCamera().then(
      () => {
        if (screen.name === 'starting') go({ name: 'setup' });
      },
      (e: unknown) => {
        const why = e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'NotFoundError' || e.name === 'NotReadableError') ? 'camera' : 'tracker';
        log('camera.failed', { why, error: String(e) });
        go({ name: 'blocked', why });
      }
    );
  },

  blocked() {
    const camera = screen.name === 'blocked' && screen.why === 'camera';
    panel.innerHTML = `
      <main class="screen centred">
        <h1>${camera ? 'Spry needs your camera' : 'Couldn’t start the tracker'}</h1>
        <p class="lead">${camera ? 'Allow camera access for this page, then try again. Nothing is recorded or sent.' : 'Check your connection, then try again.'}</p>
        <button class="go" id="retry">Try again</button>
      </main>`;
    $('#retry').addEventListener('click', () => go({ name: 'starting' }));
  },

  setup() {
    steadiness = unsteady;
    setupSince = performance.now();
    void keepAwake(true);
    panel.innerHTML = `
      <div class="hud">
        <div class="card"><button class="back" id="back">Back</button><p>Prop your phone upright, 2–3&nbsp;m away, side-on to your chair.</p></div>
        <p class="hint" id="hint" aria-live="polite">${HINTS.nobody}</p>
      </div>`;
    $('#back').addEventListener('click', () => go({ name: 'howto' }));
    if (lastFrame) drawOverlay(lastFrame);
  },

  countdown() {
    panel.innerHTML = `<div class="hud centre"><p class="say" id="say">Sit down, arms crossed</p><button class="cancel" id="cancel">Cancel</button></div>`;
    $('#cancel').addEventListener('click', () => go({ name: 'setup' }));
    say('Sit down, arms crossed.');
    const sayEl = $<HTMLElement>('#say');
    ['3', '2', '1', 'Go'].forEach((word, i) =>
      later(SIT_DOWN_MS + i * 1000, () => {
        sayEl.textContent = word;
        sayEl.className = 'say big';
        say(word === 'Go' ? 'Go!' : word);
        if (word === 'Go') {
          beep(1320, 220);
          go({ name: 'test' });
        }
      })
    );
  },

  test() {
    const start = performance.now();
    counter = startCounter(start);
    log('test.started');
    panel.innerHTML = `
      <div class="hud test">
        <div class="clock"><div class="fill" id="fill"></div></div>
        <p class="left"><span id="left">30</span> s</p>
        <p class="count" id="count">0</p>
        <p class="lost" id="lost" hidden>Can’t see you</p>
        <button class="cancel" id="cancel">Cancel</button>
      </div>`;
    $('#cancel').addEventListener('click', () => {
      counter = null;
      go({ name: 'setup' });
    });
    const fill = $<HTMLElement>('#fill');
    const left = $<HTMLElement>('#left');
    const lost = $<HTMLElement>('#lost');
    let warned = false;
    const id = window.setInterval(() => {
      const now = performance.now();
      const ms = now - start;
      fill.style.width = `${Math.min(100, (ms / TEST_MS) * 100)}%`;
      left.textContent = String(Math.max(0, Math.ceil((TEST_MS - ms) / 1000)));
      const unseen = counter ? now - counter.lastSeen : 0;
      lost.hidden = unseen < LOST_AFTER_MS;
      if (counter && finish(counter, now).verdict === 'unclear') {
        clearInterval(id);
        log('test.abandoned', { atMs: Math.round(ms), maxGapMs: Math.round(Math.max(counter.maxGapMs, unseen)) });
        counter = null;
        say('Stop. I lost sight of you.');
        go({ name: 'result', result: { verdict: 'unclear' } });
        return;
      }
      if (!warned && ms >= TEST_MS - 10_000) {
        warned = true;
        say('10 seconds left');
      }
      if (ms >= TEST_MS && counter) {
        clearInterval(id);
        const end = start + TEST_MS;
        const result = finish(counter, end);
        log('test.finished', { ...result, maxGapMs: Math.round(counter.maxGapMs), lostMs: Math.round(counter.lostMs) });
        counter = null;
        beep(660, 400);
        say(result.verdict === 'clear' ? `Stop. ${result.reps}.` : 'Stop.');
        go({ name: 'result', result });
      }
    }, 100);
    cleanups.push(() => clearInterval(id));
  },

  result() {
    if (screen.name !== 'result') return;
    const r = screen.result;
    if (r.verdict === 'unclear') {
      panel.innerHTML = `
        <main class="screen centred result">
          <h1>Couldn’t see you clearly</h1>
          <p class="lead">Keep your whole body in view, side-on, for all 30 seconds.</p>
          <button class="go" id="again">Try again</button>
          <button class="link" id="restart">Change age or sex</button>
        </main>`;
    } else {
      const band = bandFor(age, sex);
      const rating = rate(r.reps, band);
      panel.innerHTML = `
        <main class="screen centred result">
          <p class="score">${r.reps}</p>
          <p class="unit">${r.reps === 1 ? 'stand' : 'stands'} in 30 seconds</p>
          <p class="rating ${rating}">${RATING[rating]}</p>
          ${rangeBar(r.reps, band)}
          <p class="fine">Average for ${sex === 'female' ? 'women' : 'men'} ${band.from}–${band.to}: ${band.low} to ${band.high}.</p>
          <button class="go" id="again">Do it again</button>
          <button class="link" id="restart">Change age or sex</button>
        </main>`;
    }
    $('#restart').addEventListener('click', toProfile);
    $('#again').addEventListener('click', () => {
      unlockSound();
      go({ name: 'starting' });
    });
  }
};

function toProfile(): void {
  if (armed) history.back();
  else go({ name: 'profile' });
}

addEventListener('popstate', () => {
  armed = false;
  go({ name: BACK[screen.name] });
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  if (screen.name === 'test' || screen.name === 'countdown') {
    log('test.interrupted', { during: screen.name });
    counter = null;
    go({ name: 'setup' });
  }
});

go({ name: 'profile' });
