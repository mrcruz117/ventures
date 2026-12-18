import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Browser, BrowserType, LaunchOptions } from 'playwright';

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

function revisionOf(name: string, prefix: string): number {
  const n = Number(name.slice(prefix.length));
  return Number.isFinite(n) ? n : -1;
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

export function findInstalledChromium(headless = true): string | null {
  const envPath = process.env.PLAYWRIGHT_BROWSERS_PATH;
  const roots = [
    envPath && envPath !== '0' ? envPath : null,
    path.join(os.homedir(), '.cache', 'ms-playwright'),
    path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright'),
  ].filter((p): p is string => Boolean(p));

  const groups: [string, string[][]][] = headless
    ? [['chromium_headless_shell-', HEADLESS_REL], ['chromium-', FULL_REL]]
    : [['chromium-', FULL_REL]];

  for (const [prefix, rels] of groups) {
    for (const root of roots) {
      const found = findInRoot(root, prefix, rels);
      if (found) return found;
    }
  }
  return null;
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
