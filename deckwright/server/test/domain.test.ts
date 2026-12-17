import assert from 'node:assert';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  assertNoPlaceholders,
  deriveSite,
  findPlaceholdersInText,
  parseDomain,
  renderWranglerConfig,
  requireDeploySite,
  resolveSite,
  scanDeployOutputs,
} from '../../domain.ts';
import { buildStatic } from '../scripts/build-static.ts';
import { readConfig } from '../src/config.ts';

const SERVER_DIR = path.join(import.meta.dirname, '..');
const DW_DIR = path.join(SERVER_DIR, '..');
const REPO_DIR = path.join(DW_DIR, '..');

function makeTempConfig(domain: string, checked = '2026-12-14'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-sitecfg-'));
  const file = path.join(dir, 'site.json');
  fs.writeFileSync(file, JSON.stringify({ domain, checked }) + '\n');
  return file;
}

async function freePort(): Promise<number> {
  return await new Promise<number>((resolve) => {
    const s = http.createServer();
    s.listen(0, () => {
      const p = (s.address() as AddressInfo).port;
      s.close(() => resolve(p));
    });
  });
}

test('no domain set resolves to localhost mode and derives local defaults', () => {
  const cfgPath = makeTempConfig('');
  const site = resolveSite({ env: {}, configPath: cfgPath });
  assert.equal(site.mode, 'local');
  assert.equal(site.domain, null);
  assert.equal(site.publicUrl, 'http://localhost:8080');
  assert.equal(site.supportEmail, 'help@localhost');
  assert.equal(site.mailFrom, 'Deckwright <plans@localhost>');
  assert.equal(site.originHost, null);
  assert.equal(site.originUrl, null);
  assert.deepEqual(site.edgeRoutes, []);

  const cfg = readConfig({ DECKWRIGHT_DOMAIN: '', PORT: '8095' });
  assert.equal(cfg.domain, null);
  assert.equal(cfg.publicUrl, 'http://localhost:8095');
  assert.equal(cfg.supportEmail, 'help@localhost');
  assert.equal(cfg.mailFrom, 'Deckwright <plans@localhost>');
});

test('single domain value derives public URL, emails, origin, and bare+www edge routes', () => {
  const cfgPath = makeTempConfig('AcmeDecks.ORG');
  const site = requireDeploySite({ env: {}, configPath: cfgPath });
  if (site.mode !== 'deploy') assert.fail('expected deploy mode');
  assert.equal(site.domain, 'acmedecks.org');
  assert.equal(site.publicUrl, 'https://acmedecks.org');
  assert.equal(site.supportEmail, 'help@acmedecks.org');
  assert.equal(site.mailFrom, 'Deckwright <plans@acmedecks.org>');
  assert.equal(site.originHost, 'origin.acmedecks.org');
  assert.equal(site.originUrl, 'https://origin.acmedecks.org');
  assert.deepEqual(site.edgeRoutes, [
    { pattern: 'acmedecks.org', custom_domain: true },
    { pattern: 'www.acmedecks.org', custom_domain: true },
  ]);

  const srvCfg = readConfig({ DECKWRIGHT_DOMAIN: 'acmedecks.org' });
  assert.equal(srvCfg.domain, 'acmedecks.org');
  assert.equal(srvCfg.publicUrl, 'https://acmedecks.org');
  assert.equal(srvCfg.supportEmail, 'help@acmedecks.org');
  assert.equal(srvCfg.mailFrom, 'Deckwright <plans@acmedecks.org>');

  const ignoredLegacy = readConfig({
    DECKWRIGHT_DOMAIN: 'pinekit.test',
    PUBLIC_URL: 'https://deckwright.example',
    SUPPORT_EMAIL: 'help@deckwright.example',
    MAIL_FROM: 'Deckwright <plans@deckwright.example>',
  });
  assert.equal(ignoredLegacy.domain, 'pinekit.test');
  assert.equal(ignoredLegacy.publicUrl, 'https://pinekit.test');
  assert.equal(ignoredLegacy.supportEmail, 'help@pinekit.test');
  assert.equal(ignoredLegacy.mailFrom, 'Deckwright <plans@pinekit.test>');

  const ignoredLegacyLocal = readConfig({
    DECKWRIGHT_DOMAIN: '',
    PORT: '8095',
    PUBLIC_URL: 'https://deckwright.example',
    SUPPORT_EMAIL: 'help@deckwright.example',
    MAIL_FROM: 'Deckwright <plans@deckwright.example>',
  });
  assert.equal(ignoredLegacyLocal.publicUrl, 'http://localhost:8095');
  assert.equal(ignoredLegacyLocal.supportEmail, 'help@localhost');
  assert.equal(ignoredLegacyLocal.mailFrom, 'Deckwright <plans@localhost>');

  const localOverride = resolveSite({ env: { DECKWRIGHT_DOMAIN: '' }, configPath: cfgPath, port: 8095 });
  assert.equal(localOverride.mode, 'local');
  assert.equal(localOverride.publicUrl, 'http://localhost:8095');
});

test('invalid and placeholder domains are rejected at the boundary', () => {
  assert.equal(parseDomain(''), null);
  assert.equal(parseDomain('   '), null);
  for (const bad of [
    'YOUR-DOMAIN',
    'YOUR-DOMAIN.example',
    'deckwright.example',
    'example.com',
    'example.org',
    'localhost',
    'sub.localhost',
    'https://acmedecks.org',
    'www.acmedecks.org',
    'acmedecks.org/plans',
    'not a domain',
    'acmedecks',
  ]) {
    assert.throws(() => parseDomain(bad), /Invalid domain/, `expected "${bad}" to be rejected`);
  }
});

test('wrangler config puts top-level bare+www routes before tables and sets ORIGIN', () => {
  const site = deriveSite('acmedecks.org', '2026-12-14');
  if (site.mode !== 'deploy') assert.fail('expected deploy mode');
  const toml = renderWranglerConfig(site);
  assert.match(toml, /pattern = "acmedecks\.org", custom_domain = true/);
  assert.match(toml, /pattern = "www\.acmedecks\.org", custom_domain = true/);
  assert.match(toml, /ORIGIN = "https:\/\/origin\.acmedecks\.org"/);
  assert.ok(toml.indexOf('routes = [') < toml.indexOf('[assets]'), 'routes must be top-level before [assets]');
  assert.ok(toml.indexOf('routes = [') < toml.indexOf('[vars]'), 'routes must be top-level before [vars]');
  assert.deepEqual(findPlaceholdersInText('wrangler.toml', toml), []);
});

test('deploy build fails clearly with no domain set and removes stale outputs', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-deploy-nodom-'));
  const outDir = path.join(tmp, 'static');
  const wranglerPath = path.join(tmp, 'wrangler.toml');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'stale.html'), 'stale');
  fs.writeFileSync(wranglerPath, 'stale');

  await assert.rejects(
    () => buildStatic({ srcDir: path.join(SERVER_DIR, 'public'), outDir, wranglerPath, env: { DECKWRIGHT_DOMAIN: '' } }),
    /Deploy build requires a domain/,
  );
  assert.equal(fs.existsSync(outDir), false);
  assert.equal(fs.existsSync(wranglerPath), false);
});

test('placeholder guard fails naming the offending file and placeholder text', async () => {
  const cases: [string, string, string][] = [
    ['sitemap.xml', '<loc>https://YOUR-DOMAIN.example/</loc>\n', 'YOUR-DOMAIN.example'],
    ['index.html', '<link rel="canonical" href="http://localhost:9000/">\n', 'http://localhost:9000'],
    ['robots.txt', 'Sitemap: https://deckwright.example/sitemap.xml\n', 'deckwright.example'],
    ['terms.html', '<p>Visit {{SITE}} or email {{EMAIL}}</p>\n', '{{SITE}}'],
    ['extra.webmanifest', '{"start_url":"https://YOUR-DOMAIN.example/"}\n', 'YOUR-DOMAIN.example'],
    ['_headers', '/*\n  Link: <https://deckwright.example/>; rel="canonical"\n', 'deckwright.example'],
  ];

  for (const [filename, content, expectedMatch] of cases) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-guard-'));
    const srcDir = path.join(tmp, 'public');
    const outDir = path.join(tmp, 'static');
    const wranglerPath = path.join(tmp, 'wrangler.toml');
    fs.mkdirSync(srcDir, { recursive: true });
    fs.writeFileSync(path.join(srcDir, filename), content);

    let errMsg = '';
    try {
      await buildStatic({
        srcDir,
        outDir,
        wranglerPath,
        baseDir: tmp,
        env: { DECKWRIGHT_DOMAIN: 'acmedecks.org' },
      });
    } catch (err) {
      errMsg = err instanceof Error ? err.message : String(err);
    }
    assert.ok(errMsg.includes(`static/${filename}`), `expected error to name static/${filename}, got: ${errMsg}`);
    assert.ok(errMsg.includes(expectedMatch), `expected error to name "${expectedMatch}", got: ${errMsg}`);
    assert.equal(fs.existsSync(outDir), false, 'failed deploy build should not leave static/ behind');
    assert.equal(fs.existsSync(wranglerPath), false, 'failed deploy build should not leave wrangler.toml behind');
  }
});

test('deploy build and served pages use the made-up domain everywhere with zero placeholders', async () => {
  const domain = 'cedar-deck-plans.org';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-e2e-domain-'));
  const publicDir = path.join(tmp, 'public');
  const outDir = path.join(tmp, 'static');
  const wranglerPath = path.join(tmp, 'wrangler.toml');
  const dataDir = path.join(tmp, 'data');

  execFileSync(process.execPath, [path.join(SERVER_DIR, 'scripts/build.ts')], {
    cwd: REPO_DIR,
    env: { ...process.env, DECKWRIGHT_DOMAIN: domain, PUBLIC_DIR: publicDir },
    stdio: 'pipe',
  });

  const built = await buildStatic({
    srcDir: publicDir,
    outDir,
    wranglerPath,
    baseDir: tmp,
    env: { DECKWRIGHT_DOMAIN: domain },
  });
  assert.ok(built.files > 200);
  assert.equal(built.site.domain, domain);
  assert.deepEqual(scanDeployOutputs([outDir, wranglerPath], tmp), []);
  assertNoPlaceholders([outDir, wranglerPath], tmp);

  const sitemap = fs.readFileSync(path.join(outDir, 'sitemap.xml'), 'utf8');
  const robots = fs.readFileSync(path.join(outDir, 'robots.txt'), 'utf8');
  const home = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
  const city = fs.readFileSync(path.join(outDir, 'permits/minneapolis-mn.html'), 'utf8');
  const appDeck = fs.readFileSync(path.join(outDir, 'app/index.html'), 'utf8');
  const appShed = fs.readFileSync(path.join(outDir, 'app/sheds.html'), 'utf8');
  const wrangler = fs.readFileSync(wranglerPath, 'utf8');

  assert.ok(sitemap.includes(`<loc>https://${domain}/</loc>`));
  assert.ok(robots.includes(`Sitemap: https://${domain}/sitemap.xml`));
  assert.ok(home.includes(`<link rel="canonical" href="https://${domain}/">`));
  assert.ok(home.includes(`mailto:help@${domain}`));
  assert.ok(city.includes(`<link rel="canonical" href="https://${domain}/permits/minneapolis-mn">`));
  assert.ok(city.includes(`"item":"https://${domain}/permits/minneapolis-mn"`));
  assert.ok(appDeck.includes(`<link rel="canonical" href="https://${domain}/app/">`));
  assert.ok(appShed.includes(`<link rel="canonical" href="https://${domain}/app/sheds">`));
  assert.ok(wrangler.includes(`ORIGIN = "https://origin.${domain}"`));
  assert.ok(wrangler.includes(`pattern = "${domain}", custom_domain = true`));
  assert.ok(wrangler.includes(`pattern = "www.${domain}", custom_domain = true`));

  const port = await freePort();
  const base = `http://localhost:${port}`;
  const srv = spawn(process.execPath, ['--no-warnings', 'src/server.ts'], {
    cwd: SERVER_DIR,
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dataDir,
      PUBLIC_DIR: publicDir,
      DECKWRIGHT_DOMAIN: domain,
      PERMIT_CHECKS: '0',
      STRIPE_SECRET_KEY: '',
    },
    stdio: 'ignore',
  });

  try {
    let ready = false;
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(base + '/healthz')).ok) { ready = true; break; }
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(ready, 'server failed to start');

    const paths = [
      '/',
      '/plans',
      '/about-the-plans',
      '/builders',
      '/permits/',
      '/permits/minneapolis-mn',
      '/app/index.html',
      '/app/sheds.html',
      '/sitemap.xml',
      '/robots.txt',
      '/terms',
      '/refunds',
      '/plan-disclaimer',
      '/privacy',
      '/pro',
      '/pro/login',
    ];
    for (const p of paths) {
      const res = await fetch(base + p);
      assert.equal(res.status, 200, `${p} returned ${res.status}`);
      const body = await res.text();
      assert.ok(body.includes(domain), `${p} missing domain ${domain}`);
      const hits = findPlaceholdersInText(p, body);
      assert.deepEqual(hits, [], `${p} contained placeholder text: ${JSON.stringify(hits)}`);
    }
  } finally {
    srv.kill();
  }
});

test('placeholder scanner skips binary files while scanning all non-binary extensions', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-binscan-'));
  fs.writeFileSync(path.join(tmp, 'hero.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]));
  fs.writeFileSync(path.join(tmp, 'site.webmanifest'), '{"start_url":"https://pinekit.test/"}\n');
  assert.deepEqual(scanDeployOutputs([tmp], tmp), []);

  fs.writeFileSync(path.join(tmp, 'site.webmanifest'), '{"start_url":"https://YOUR-DOMAIN.example/"}\n');
  const hits = scanDeployOutputs([tmp], tmp);
  assert.equal(hits.length, 1);
  assert.equal(hits[0]?.file, 'site.webmanifest');
  assert.equal(hits[0]?.match, 'YOUR-DOMAIN.example');
});

test('droplet deploy script and build --deploy reject missing domain before shipping', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-ship-guard-'));
  const publicDir = path.join(tmp, 'public');
  const siteOut = path.join(tmp, 'site.json');
  const sshLog = path.join(tmp, 'ssh.log');
  const mockSsh = path.join(tmp, 'mock-ssh.sh');
  fs.mkdirSync(publicDir, { recursive: true });
  fs.writeFileSync(path.join(publicDir, 'stale.txt'), 'stale');
  fs.writeFileSync(siteOut, 'stale');
  fs.writeFileSync(mockSsh, `#!/bin/sh\necho called >> "${sshLog}"\nexit 0\n`, { mode: 0o755 });

  let buildFailed = false;
  let buildStderr = '';
  try {
    execFileSync(process.execPath, [path.join(SERVER_DIR, 'scripts/build.ts'), '--deploy', '--site-out', siteOut], {
      cwd: REPO_DIR,
      env: { ...process.env, DECKWRIGHT_DOMAIN: '', PUBLIC_DIR: publicDir },
      stdio: 'pipe',
    });
  } catch (err) {
    buildFailed = true;
    const e = err as { stderr?: Buffer };
    buildStderr = e.stderr?.toString('utf8') ?? '';
  }
  assert.equal(buildFailed, true, 'build --deploy should fail when no domain is set');
  assert.match(buildStderr, /Deploy build requires a domain/);
  assert.equal(fs.existsSync(publicDir), false, 'stale public dir should be removed on failed deploy build');
  assert.equal(fs.existsSync(siteOut), false, 'stale siteOut should be removed on failed deploy build');

  let shipFailed = false;
  let stderr = '';
  let stdout = '';
  try {
    execFileSync('sh', [path.join(SERVER_DIR, 'deploy/ship.sh')], {
      cwd: REPO_DIR,
      env: { ...process.env, DECKWRIGHT_DOMAIN: '', SSH: mockSsh },
      stdio: 'pipe',
    });
  } catch (err) {
    shipFailed = true;
    const e = err as { stderr?: Buffer; stdout?: Buffer };
    stderr = e.stderr?.toString('utf8') ?? '';
    stdout = e.stdout?.toString('utf8') ?? '';
  }
  assert.equal(shipFailed, true, 'ship.sh should fail when no domain is set');
  assert.match(stderr, /Deploy build requires a domain/);
  assert.ok(!stdout.includes('shipped'));
  assert.equal(fs.existsSync(sshLog), false, 'SSH must not be invoked when deploy build fails');
});

test('droplet ship.sh archives resolved site.json so archived server serves one domain without runtime env', async () => {
  const domain = 'pinekit.test';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-ship-domain-'));
  const archive = path.join(tmp, 'bundle.tar.gz');
  const extracted = path.join(tmp, 'extracted');
  const dataDir = path.join(tmp, 'data');
  const mockSsh = path.join(tmp, 'mock-ssh.sh');
  const origSiteJson = fs.readFileSync(path.join(DW_DIR, 'site.json'), 'utf8');
  fs.writeFileSync(
    mockSsh,
    `#!/bin/sh\ncase "$*" in\n  *"tar -xzf"*) cat > "${archive}" ;;\nesac\nexit 0\n`,
    { mode: 0o755 },
  );

  const stdout = execFileSync('sh', [path.join(SERVER_DIR, 'deploy/ship.sh')], {
    cwd: REPO_DIR,
    env: { ...process.env, DECKWRIGHT_DOMAIN: domain, SSH: mockSsh },
    encoding: 'utf8',
  });
  assert.match(stdout, /shipped/);
  assert.equal(fs.readFileSync(path.join(DW_DIR, 'site.json'), 'utf8'), origSiteJson, 'ship.sh must not mutate checkout site.json');

  fs.mkdirSync(extracted, { recursive: true });
  execFileSync('tar', ['-xzf', archive, '-C', extracted], { stdio: 'pipe' });

  const archivedSite = JSON.parse(fs.readFileSync(path.join(extracted, 'site.json'), 'utf8')) as { domain: string; checked: string };
  assert.equal(archivedSite.domain, domain, 'archived site.json must carry the deployed domain');
  assert.deepEqual(scanDeployOutputs([path.join(extracted, 'server/public'), path.join(extracted, 'site.json')], extracted), []);

  fs.writeFileSync(path.join(extracted, 'package.json'), '{"type":"module"}\n');
  fs.symlinkSync(path.join(SERVER_DIR, 'node_modules'), path.join(extracted, 'server/node_modules'));

  const port = await freePort();
  const base = `http://localhost:${port}`;
  const runEnv: NodeJS.ProcessEnv = { ...process.env, PORT: String(port), DATA_DIR: dataDir, PERMIT_CHECKS: '0', STRIPE_SECRET_KEY: '' };
  delete runEnv.DECKWRIGHT_DOMAIN;
  delete runEnv.PUBLIC_DIR;
  const srv = spawn(process.execPath, ['--no-warnings', 'src/server.ts'], {
    cwd: path.join(extracted, 'server'),
    env: runEnv,
    stdio: 'ignore',
  });

  try {
    let ready = false;
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(base + '/healthz')).ok) { ready = true; break; }
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(ready, 'archived server failed to start');

    const home = await (await fetch(base + '/')).text();
    assert.ok(home.includes(`<link rel="canonical" href="https://${domain}/">`), '/ missing deployed canonical URL');
    assert.ok(home.includes(`mailto:help@${domain}`), '/ missing deployed support email');
    assert.deepEqual(findPlaceholdersInText('/', home), []);

    for (const route of ['/terms', '/refunds', '/plan-disclaimer', '/privacy', '/robots.txt', '/sitemap.xml', '/pro', '/pro/login']) {
      const res = await fetch(base + route);
      assert.equal(res.status, 200, `${route} returned ${res.status}`);
      const body = await res.text();
      assert.ok(body.includes(domain), `${route} missing domain ${domain}`);
      assert.deepEqual(findPlaceholdersInText(route, body), [], `${route} contained placeholder text`);
    }
  } finally {
    srv.kill();
  }
});

test('droplet ship.sh ignores caller PUBLIC_DIR and never ships unscanned server/public files', () => {
  const domain = 'pinekit.test';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-ship-publicdir-'));
  const altDir = path.join(tmp, 'alt');
  const archive = path.join(tmp, 'bundle.tar.gz');
  const extracted = path.join(tmp, 'extracted');
  const mockSsh = path.join(tmp, 'mock-ssh.sh');
  const serverPublic = path.join(SERVER_DIR, 'public');
  const poison = path.join(serverPublic, 'extra.webmanifest');
  const existedPublic = fs.existsSync(serverPublic);

  fs.writeFileSync(
    mockSsh,
    `#!/bin/sh\ncase "$*" in\n  *"tar -xzf"*) cat > "${archive}" ;;\nesac\nexit 0\n`,
    { mode: 0o755 },
  );

  try {
    fs.mkdirSync(serverPublic, { recursive: true });
    fs.writeFileSync(poison, '{"start_url":"https://YOUR-DOMAIN.example/"}\n');

    const stdout = execFileSync('sh', [path.join(SERVER_DIR, 'deploy/ship.sh')], {
      cwd: REPO_DIR,
      env: { ...process.env, PUBLIC_DIR: altDir, DECKWRIGHT_DOMAIN: domain, SSH: mockSsh },
      encoding: 'utf8',
    });
    assert.match(stdout, /shipped/);
    assert.equal(fs.existsSync(altDir), false, 'ship.sh should build into its own staging dir, not caller PUBLIC_DIR');

    fs.mkdirSync(extracted, { recursive: true });
    execFileSync('tar', ['-xzf', archive, '-C', extracted], { stdio: 'pipe' });

    assert.equal(fs.existsSync(path.join(extracted, 'server/public/extra.webmanifest')), false, 'unscanned server/public file must not be archived');
    assert.ok(fs.readFileSync(path.join(extracted, 'server/public/robots.txt'), 'utf8').includes(`Sitemap: https://${domain}/sitemap.xml`));
    assert.deepEqual(scanDeployOutputs([path.join(extracted, 'server/public'), path.join(extracted, 'site.json')], extracted), []);
  } finally {
    fs.rmSync(poison, { force: true });
    if (!existedPublic) fs.rmSync(serverPublic, { recursive: true, force: true });
  }
});

test('buildStatic honors PUBLIC_DIR from env when srcDir is omitted', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-static-publicdir-'));
  const altPublic = path.join(tmp, 'alt-public');
  const outDir = path.join(tmp, 'static');
  const wranglerPath = path.join(tmp, 'wrangler.toml');
  fs.mkdirSync(altPublic, { recursive: true });
  fs.writeFileSync(path.join(altPublic, 'extra.webmanifest'), '{"start_url":"https://YOUR-DOMAIN.example/"}\n');

  await assert.rejects(
    () => buildStatic({ outDir, wranglerPath, baseDir: tmp, env: { DECKWRIGHT_DOMAIN: 'pinekit.test', PUBLIC_DIR: altPublic } }),
    /extra.webmanifest.*YOUR-DOMAIN.example/,
  );
  assert.equal(fs.existsSync(outDir), false);
  assert.equal(fs.existsSync(wranglerPath), false);
});

test('demo.sh rebuilds for localhost even after a deployment build', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-demo-rebuild-'));
  const publicDir = path.join(tmp, 'public');
  const dataDir = path.join(tmp, 'data');

  execFileSync(process.execPath, [path.join(SERVER_DIR, 'scripts/build.ts'), '--deploy'], {
    cwd: REPO_DIR,
    env: { ...process.env, DECKWRIGHT_DOMAIN: 'pinekit.test', PUBLIC_DIR: publicDir },
    stdio: 'pipe',
  });
  assert.ok(fs.readFileSync(path.join(publicDir, 'robots.txt'), 'utf8').includes('https://pinekit.test/sitemap.xml'));

  const demo = spawn('bash', [path.join(SERVER_DIR, 'scripts/demo.sh')], {
    cwd: REPO_DIR,
    env: { ...process.env, DECKWRIGHT_DOMAIN: 'pinekit.test', PUBLIC_DIR: publicDir, DATA_DIR: dataDir },
    detached: true,
    stdio: 'ignore',
  });

  try {
    let ready = false;
    for (let i = 0; i < 120; i++) {
      try {
        if ((await fetch('http://localhost:8095/healthz')).ok) { ready = true; break; }
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(ready, 'demo server failed to start on localhost:8095');

    const home = await (await fetch('http://localhost:8095/')).text();
    const robots = await (await fetch('http://localhost:8095/robots.txt')).text();
    assert.ok(home.includes('<link rel="canonical" href="http://localhost:8095/">'), 'demo homepage canonical should use localhost:8095');
    assert.ok(!home.includes('pinekit.test'), 'demo homepage must not retain deploy domain');
    assert.ok(robots.includes('Sitemap: http://localhost:8095/sitemap.xml'), 'demo robots.txt should use localhost:8095');
    assert.ok(!robots.includes('pinekit.test'), 'demo robots.txt must not retain deploy domain');
  } finally {
    if (demo.pid) {
      try { process.kill(-demo.pid, 'SIGTERM'); } catch {}
    }
  }
});
