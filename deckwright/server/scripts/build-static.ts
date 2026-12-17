#!/usr/bin/env node
// Static half of the site for Cloudflare: writes static/ and wrangler.toml from the single
// configured domain and fails loudly if no domain is set or any placeholder would ship.
import fs from 'node:fs';
import path from 'node:path';
import {
  assertNoPlaceholders,
  renderWranglerConfig,
  requireDeploySite,
  type DeployedSite,
} from '../../domain.ts';

export interface BuildStaticOptions {
  srcDir?: string;
  outDir?: string;
  wranglerPath?: string;
  baseDir?: string;
  env?: NodeJS.ProcessEnv;
  configPath?: string;
}

export interface BuildStaticResult {
  site: DeployedSite;
  files: number;
  outDir: string;
  wranglerPath: string;
}

const HERE = path.join(import.meta.dirname, '..');

export async function buildStatic(opts: BuildStaticOptions = {}): Promise<BuildStaticResult> {
  const env = opts.env ?? process.env;
  const srcDir = opts.srcDir ?? (env.PUBLIC_DIR || path.join(HERE, 'public'));
  const outDir = opts.outDir ?? path.join(HERE, 'static');
  const wranglerPath = opts.wranglerPath ?? path.join(HERE, 'wrangler.toml');
  const baseDir = opts.baseDir ?? HERE;

  let site: DeployedSite;
  try {
    site = requireDeploySite({ env: opts.env, configPath: opts.configPath });
  } catch (err) {
    fs.rmSync(outDir, { recursive: true, force: true });
    fs.rmSync(wranglerPath, { force: true });
    throw err;
  }

  const { rewrite } = await import('../src/static.ts');

  fs.rmSync(outDir, { recursive: true, force: true });
  let files = 0;
  const walk = (d: string): void => {
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      const o = path.join(outDir, path.relative(srcDir, p));
      if (fs.statSync(p).isDirectory()) { walk(p); continue; }
      fs.mkdirSync(path.dirname(o), { recursive: true });
      if (/\.(html|xml|txt)$/.test(f)) {
        fs.writeFileSync(o, rewrite(fs.readFileSync(p, 'utf8'), site));
      } else {
        fs.copyFileSync(p, o);
      }
      files++;
    }
  };
  walk(srcDir);

  fs.mkdirSync(path.dirname(wranglerPath), { recursive: true });
  fs.writeFileSync(wranglerPath, renderWranglerConfig(site));

  try {
    assertNoPlaceholders([outDir, wranglerPath], baseDir);
  } catch (err) {
    fs.rmSync(outDir, { recursive: true, force: true });
    fs.rmSync(wranglerPath, { force: true });
    throw err;
  }

  return { site, files, outDir, wranglerPath };
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try {
    const r = await buildStatic();
    console.log(`static: ${r.files} files in ${r.outDir}, edge config ${r.wranglerPath} (${r.site.domain})`);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
