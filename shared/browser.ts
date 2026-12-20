import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { Browser, BrowserType, LaunchOptions, Page } from 'playwright';

const HEADLESS_REL = [
  ['chrome-headless-shell-linux64', 'chrome-headless-shell'],
  ['chrome-headless-shell-linux-arm64', 'chrome-headless-shell'],
  ['chrome-linux', 'headless_shell'],
  ['chrome-mac-arm64', 'chrome-headless-shell'],
  ['chrome-mac-x64', 'chrome-headless-shell'],
];

const FULL_REL = [
  ['chrome-linux64', 'chrome'],
  ['chrome-linux', 'chrome'],
  ['chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'],
  ['chrome-mac-x64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'],
];

const SYSTEM_NAMES = ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable'];

const SYSTEM_PATHS = [
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
];

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

const THREE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

const THREE_STUB = `window.THREE=(()=>{
const vec=(x=0,y=0,z=0)=>({x,y,z,set(a,b,c){this.x=a;this.y=b;this.z=c;return this;}});
const noop=()=>{};
class Obj{constructor(){this.position=vec();this.rotation=vec();this.userData={};this.visible=true;this.castShadow=false;this.receiveShadow=false;}add(){}remove(){}}
class WebGLRenderer{constructor(){this.domElement=document.createElement('canvas');this.shadowMap={};this.outputEncoding=0;}setPixelRatio(){}setSize(){}render(){}}
class PerspectiveCamera extends Obj{constructor(){super();this.aspect=1;}lookAt(){}updateProjectionMatrix(){}}
class DirectionalLight extends Obj{constructor(){super();this.shadow={mapSize:{set:noop},bias:0,normalBias:0,camera:{}};}}
class MeshLambertMaterial{constructor(){this.color={convertSRGBToLinear:noop};}}
class Fog{constructor(c,near=0,far=0){this.color=c;this.near=near;this.far=far;}}
class Shape{constructor(){this.holes=[];}}
class Path{moveTo(){}lineTo(){}}
class Geometry{}
return{
  Vector2:function(x=0,y=0){return{x,y};},
  Vector3:function(x=0,y=0,z=0){return vec(x,y,z);},
  WebGLRenderer,Scene:Obj,Group:Obj,Mesh:Obj,PerspectiveCamera,
  HemisphereLight:Obj,DirectionalLight,MeshLambertMaterial,Fog,Shape,Path,
  PlaneGeometry:Geometry,BoxGeometry:Geometry,CylinderGeometry:Geometry,ExtrudeGeometry:Geometry,
  PCFSoftShadowMap:0,sRGBEncoding:0,DoubleSide:2,FrontSide:0
};})();`;

function revisionOf(name: string, prefix: string): number {
  const n = Number(name.slice(prefix.length));
  return Number.isFinite(n) ? n : -1;
}

function isExecutable(p: string): boolean {
  try {
    fs.accessSync(p, fs.constants.X_OK);
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function findInRoot(root: string, prefix: string, rels: string[][]): string | null {
  let entries: string[];
  try { entries = fs.readdirSync(root); } catch { return null; }
  const dirs = entries
    .filter((d) => d.startsWith(prefix))
    .sort((a, b) => revisionOf(b, prefix) - revisionOf(a, prefix));
  for (const d of dirs) {
    for (const rel of rels) {
      const candidate = path.join(root, d, ...rel);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function findSystemChromium(): string | null {
  for (const envVar of [process.env.CHROME_PATH, process.env.CHROMIUM_PATH]) {
    if (envVar && isExecutable(envVar)) return envVar;
  }
  const pathDirs = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    for (const name of SYSTEM_NAMES) {
      const candidate = path.join(dir, name);
      if (isExecutable(candidate)) return candidate;
    }
  }
  for (const candidate of SYSTEM_PATHS) {
    if (isExecutable(candidate)) return candidate;
  }
  return null;
}

export function findInstalledChromium(headless = true): string | null {
  const envPath = process.env.PLAYWRIGHT_BROWSERS_PATH;
  const roots = envPath && envPath !== '0'
    ? [envPath]
    : [
        '/opt/ms-playwright',
        path.join(os.homedir(), '.cache', 'ms-playwright'),
        path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright'),
      ];

  const groups: [string, string[][]][] = headless
    ? [['chromium_headless_shell-', HEADLESS_REL], ['chromium-', FULL_REL]]
    : [['chromium-', FULL_REL]];

  for (const [prefix, rels] of groups) {
    for (const root of roots) {
      const found = findInRoot(root, prefix, rels);
      if (found) return found;
    }
  }
  return findSystemChromium();
}

export async function launchChromiumWith(browserType: BrowserType, options: LaunchOptions = {}): Promise<Browser> {
  if (options.executablePath || options.channel) return browserType.launch(options);
  try {
    return await browserType.launch(options);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.includes("Executable doesn't exist")) throw err;
    const executablePath = findInstalledChromium(options.headless !== false);
    if (!executablePath) throw err;
    return browserType.launch({ ...options, executablePath });
  }
}

export async function launchChromium(options: LaunchOptions = {}): Promise<Browser> {
  const { chromium } = await import('playwright');
  return launchChromiumWith(chromium, options);
}

export async function serveDir(root: string): Promise<{ url: string; close(): Promise<void> }> {
  const base = path.resolve(root);
  const srv = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname);
    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const file = path.resolve(base, rel);
    if (file !== base && !file.startsWith(base + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404).end();
        return;
      }
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' }).end(data);
    });
  });
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const { port } = srv.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => {
      srv.closeAllConnections();
      srv.close(() => resolve());
    }),
  };
}

export async function stubExternalAssets(
  target: { route: Page['route'] },
  opts: { three?: boolean } = {},
): Promise<void> {
  await target.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
  if (opts.three) {
    await target.route((url) => url.href === THREE_CDN, (route) =>
      route.fulfill({ status: 200, contentType: 'application/javascript', body: THREE_STUB }),
    );
  }
}
