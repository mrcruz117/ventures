import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_LOCAL_PORT = 8080;
export const DEFAULT_LOCAL_ORIGIN = `http://localhost:${DEFAULT_LOCAL_PORT}`;
export const SITE_CONFIG_PATH = path.join(import.meta.dirname, 'site.json');

export interface SiteFile {
  domain: string;
  checked: string;
}

export interface EdgeRoute {
  pattern: string;
  custom_domain: true;
}

export interface DeployedSite {
  mode: 'deploy';
  domain: string;
  publicUrl: string;
  supportEmail: string;
  mailFrom: string;
  originHost: string;
  originUrl: string;
  edgeRoutes: [EdgeRoute, EdgeRoute];
  checked: string;
}

export interface LocalSite {
  mode: 'local';
  domain: null;
  publicUrl: string;
  supportEmail: string;
  mailFrom: string;
  originHost: null;
  originUrl: null;
  edgeRoutes: [];
  checked: string;
}

export type ResolvedSite = DeployedSite | LocalSite;

export interface ResolveOptions {
  env?: NodeJS.ProcessEnv;
  configPath?: string;
  port?: number;
}

export interface PlaceholderHit {
  file: string;
  line: number;
  match: string;
}

const HOST_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const PLACEHOLDER_DOMAIN_RES: RegExp[] = [
  /your[-_]domain/i,
  /(^|\.)example$/i,
  /(^|\.)example\.(com|org|net)$/i,
  /(^|\.)localhost$/i,
  /(^|\.)invalid$/i,
];

const TEXT_EXTS = new Set(['.html', '.xml', '.txt', '.toml', '.json', '.js', '.css', '.svg', '.md']);
const PLACEHOLDER_RE = new RegExp(
  [
    '\\bYOUR[-_]DOMAIN(?:\\.[a-z0-9-]+)*',
    '\\b(?:[a-z0-9-]+\\.)+example\\b',
    '\\b(?:[a-z0-9-]+\\.)*example\\.(?:com|org|net)\\b',
    '\\bhttps?://localhost(?::\\d+)?\\b',
    '@[a-z0-9.-]*localhost\\b',
    '\\{\\{(?:SITE|EMAIL|COMPANY|STATE|ADDRESS)\\}\\}',
  ].join('|'),
  'gi',
);

export function readSiteFile(configPath: string = SITE_CONFIG_PATH): SiteFile {
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as unknown;
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Invalid site config in ${configPath}: expected a JSON object.`);
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.domain !== 'string') {
    throw new Error(`Invalid site config in ${configPath}: "domain" must be a string.`);
  }
  if (typeof obj.checked !== 'string' || !obj.checked.trim()) {
    throw new Error(`Invalid site config in ${configPath}: "checked" must be a non-empty string.`);
  }
  return { domain: obj.domain, checked: obj.checked };
}

export function parseDomain(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (/[:/\s@]/.test(lower)) {
    throw new Error(`Invalid domain "${raw}": use a bare hostname like "deckwright.com" (no scheme, path, or port).`);
  }
  if (lower.startsWith('www.')) {
    throw new Error(`Invalid domain "${raw}": use the bare domain "${lower.slice(4)}" (the www route is added automatically).`);
  }
  for (const re of PLACEHOLDER_DOMAIN_RES) {
    if (re.test(lower)) {
      throw new Error(`Invalid domain "${raw}": placeholder domain cannot be used.`);
    }
  }
  if (!HOST_RE.test(lower)) {
    throw new Error(`Invalid domain "${raw}": expected a valid hostname like "deckwright.com".`);
  }
  return lower;
}

export function deriveSite(domain: string | null, checked: string, port: number = DEFAULT_LOCAL_PORT): ResolvedSite {
  if (domain === null) {
    return {
      mode: 'local',
      domain: null,
      publicUrl: `http://localhost:${port}`,
      supportEmail: 'help@localhost',
      mailFrom: 'Deckwright <plans@localhost>',
      originHost: null,
      originUrl: null,
      edgeRoutes: [],
      checked,
    };
  }
  const clean = parseDomain(domain);
  if (!clean) {
    throw new Error('Domain cannot be empty.');
  }
  return {
    mode: 'deploy',
    domain: clean,
    publicUrl: `https://${clean}`,
    supportEmail: `help@${clean}`,
    mailFrom: `Deckwright <plans@${clean}>`,
    originHost: `origin.${clean}`,
    originUrl: `https://origin.${clean}`,
    edgeRoutes: [
      { pattern: clean, custom_domain: true },
      { pattern: `www.${clean}`, custom_domain: true },
    ],
    checked,
  };
}

export function resolveSite(opts: ResolveOptions = {}): ResolvedSite {
  const env = opts.env ?? process.env;
  const file = readSiteFile(opts.configPath);
  const raw = env.DECKWRIGHT_DOMAIN !== undefined ? env.DECKWRIGHT_DOMAIN : file.domain;
  const domain = parseDomain(raw);
  return deriveSite(domain, file.checked, opts.port ?? DEFAULT_LOCAL_PORT);
}

export function requireDeploySite(opts: ResolveOptions = {}): DeployedSite {
  const site = resolveSite(opts);
  if (site.mode !== 'deploy') {
    throw new Error(
      'Deploy build requires a domain. Set "domain" in deckwright/site.json or set DECKWRIGHT_DOMAIN (e.g. DECKWRIGHT_DOMAIN=deckwright.com).',
    );
  }
  return site;
}

export function renderWranglerConfig(site: DeployedSite): string {
  const routes = site.edgeRoutes
    .map((r) => `  { pattern = "${r.pattern}", custom_domain = ${r.custom_domain} },`)
    .join('\n');
  return [
    '# Generated by deckwright/server/scripts/build-static.ts from the configured domain.',
    'name = "deckwright"',
    'main = "worker/index.ts"',
    'compatibility_date = "2026-12-01"',
    'workers_dev = true',
    'routes = [',
    routes,
    ']',
    '',
    '[assets]',
    'directory = "./static"',
    'binding = "ASSETS"',
    'not_found_handling = "404-page"',
    'html_handling = "none"',
    'run_worker_first = ["/api/*", "/order/*", "/pro", "/pro/*", "/terms", "/refunds", "/plan-disclaimer", "/privacy", "/healthz"]',
    '',
    '[vars]',
    `ORIGIN = "${site.originUrl}"`,
    '',
  ].join('\n');
}

export function findPlaceholdersInText(file: string, content: string): PlaceholderHit[] {
  const hits: PlaceholderHit[] = [];
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    for (const m of line.matchAll(PLACEHOLDER_RE)) {
      hits.push({ file, line: i + 1, match: m[0] });
    }
  }
  return hits;
}

export function scanDeployOutputs(targets: string[], baseDir?: string): PlaceholderHit[] {
  const hits: PlaceholderHit[] = [];
  const labelFor = (p: string): string => (baseDir ? path.relative(baseDir, p) : p);

  function walk(target: string): void {
    const st = fs.statSync(target);
    if (st.isDirectory()) {
      for (const entry of fs.readdirSync(target).sort()) {
        walk(path.join(target, entry));
      }
      return;
    }
    const ext = path.extname(target).toLowerCase();
    if (!TEXT_EXTS.has(ext)) return;
    const text = fs.readFileSync(target, 'utf8');
    hits.push(...findPlaceholdersInText(labelFor(target), text));
  }

  for (const t of targets) walk(t);
  return hits;
}

export function assertNoPlaceholders(targets: string[], baseDir?: string): void {
  const hits = scanDeployOutputs(targets, baseDir);
  if (!hits.length) return;
  const shown = hits.slice(0, 20).map((h) => `  ${h.file}:${h.line}: ${h.match}`);
  if (hits.length > 20) shown.push(`  ... and ${hits.length - 20} more`);
  throw new Error(`Deploy build blocked: placeholder text found in output:\n${shown.join('\n')}`);
}
