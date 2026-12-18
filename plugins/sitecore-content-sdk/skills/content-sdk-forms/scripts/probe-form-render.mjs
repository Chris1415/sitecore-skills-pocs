#!/usr/bin/env node
// probe-form-render.mjs: renders a saved form body (from probe-publisher.sh, form.body) in headless Chromium
// the way the SDK Form inserts it (innerHTML, then every <script> re-created so it runs), outside any head app.
// Records the host of every network call and every form:engage event. Never submits: non-GET requests are aborted.
// Output shows hosts only; tenant-specific sitecorecloud.io hosts are masked to their public pattern.
// Note: the form's own scripts DO call the third-party hosts they name (that is what is measured).
//
// Usage:
//   node probe-form-render.mjs <form.body> [--screenshot <file.png>]
//   node probe-form-render.mjs --help
// Needs: Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`), resolved from
//   the current folder or from NODE_GLOBAL_ROOT.
// Checks (each is a rule in SKILL.md):
//   - VIEWED fires right after insertion, with the form far below the fold, and NOT again on scroll
//   - INTERACTED fires at most once (first focus), not on later input
//   - every form:engage bubbles (the SDK listener sits on the host div)
//   Calls to hosts other than the probe page are listed with their time after insertion (your consent and CSP list).
// Exit: 0 all checks passed · 1 a check failed · 2 usage, file or Playwright missing.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 18).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}
const shotIdx = args.indexOf('--screenshot');
const shot = shotIdx >= 0 ? args[shotIdx + 1] : null;
const file = args.find((a, i) => !a.startsWith('--') && (shotIdx < 0 || i !== shotIdx + 1));
if (!file || !fs.existsSync(file)) { console.error('usage: node probe-form-render.mjs <form.body> [--screenshot <file.png>]'); process.exit(2); }

let chromium;
for (const base of [process.cwd(), process.env.NODE_GLOBAL_ROOT].filter(Boolean)) {
  try { ({ chromium } = createRequire(path.join(path.resolve(base), 'noop.js'))('playwright')); break; } catch { /* next */ }
}
if (!chromium) { console.error('playwright not found (install it here, or set NODE_GLOBAL_ROOT)'); process.exit(2); }

const body = fs.readFileSync(file, 'utf8');
if (!/<form[\s>]/i.test(body)) { console.error(`${file} holds no <form>: save the body of a 200 answer from probe-publisher.sh`); process.exit(2); }
const PAGE = 'https://probe.example/';
// Output carries hosts only. Tenant-specific sitecorecloud.io hosts are reduced to their public pattern.
const maskHost = (h) => (!/\.sitecorecloud\.io$/.test(h) || h === 'edge-platform.sitecorecloud.io' ? h : /^forms-assets/.test(h) ? 'forms-assets-*.sitecorecloud.io' : '*.sitecorecloud.io');
const blocked = [];
let fails = 0;
const check = (id, ok, obs) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${id}${obs ? ' :: ' + obs : ''}`); if (!ok) fails++; };

const browser = await chromium.launch();
try {
  // A normal desktop UA: the SDK treats the headless UA as a bot (that matters in a head app, not here).
  const page = await browser.newPage({ viewport: { width: 1200, height: 600 } });
  const reqs = [];
  let t0 = 0;
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.host !== 'probe.example') reqs.push({ t: Math.round(Date.now() - t0), line: `${r.method()} ${maskHost(u.host)}` });
  });
  page.on('pageerror', (e) => console.log('INFO pageerror', e.message.slice(0, 160)));
  // Read-only: any request other than GET, HEAD or OPTIONS is aborted and reported, so nothing is sent.
  await page.route('**/*', (r) => {
    const m = r.request().method();
    if (['GET', 'HEAD', 'OPTIONS'].includes(m)) return r.fallback();
    blocked.push(`${m} ${maskHost(new URL(r.request().url()).host)}`);
    return r.abort();
  });
  await page.route(`${PAGE}**`, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div style="height:1500px">spacer</div><div id="host"></div><div style="height:800px"></div></body></html>' }));
  await page.addInitScript(() => {
    window.__ev = [];
    document.addEventListener('form:engage', (e) => window.__ev.push({ name: e.detail?.name, keys: Object.keys(e.detail || {}), bubbles: e.bubbles }), true);
  });
  await page.goto(PAGE);
  t0 = Date.now();
  await page.evaluate((html) => {
    const h = document.getElementById('host');
    h.innerHTML = html;
    h.querySelectorAll('script').forEach((s) => {
      const n = document.createElement('script');
      for (const a of s.attributes) n.setAttribute(a.name, a.value);
      n.textContent = s.textContent;
      s.replaceWith(n);
    });
  }, body);
  await page.waitForTimeout(4000);
  const names = async () => (await page.evaluate(() => window.__ev)).map((e) => e.name);
  const onLoad = await names();
  const loadReqs = reqs.length;
  console.log(`INFO calls in the first 4 s after insertion, before any interaction (${loadReqs}):`);
  for (const r of reqs) console.log(`  +${r.t} ms ${r.line}`);
  check('VIEWED fires on insertion, before the form is scrolled into view', onLoad.filter((n) => n === 'VIEWED').length === 1, JSON.stringify(onLoad));

  await page.locator('form').first().scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => console.log('INFO could not scroll to the form'));
  await page.waitForTimeout(2000);
  const afterScroll = await names();
  check('no further event on scroll', afterScroll.length === onLoad.length, JSON.stringify(afterScroll));

  const field = page.locator('input[data-type]').first();
  if (await field.count()) {
    await field.focus();
    await page.waitForTimeout(1000);
    await field.type('a');
    await page.waitForTimeout(1000);
    const box = page.locator('input[type=checkbox]').first();
    if (await box.count()) { await box.check({ force: true }).catch(() => {}); await page.waitForTimeout(1000); }
    const afterInput = await names();
    check('INTERACTED at most once', afterInput.filter((n) => n === 'INTERACTED').length <= 1, JSON.stringify(afterInput));
  } else {
    console.log('INFO no input[data-type] in this form: the INTERACTED check is skipped');
  }
  const all = await page.evaluate(() => window.__ev);
  check('every form:engage bubbles', all.length > 0 && all.every((e) => e.bubbles), JSON.stringify(all.map((e) => e.bubbles)));
  console.log(`INFO detail keys: ${JSON.stringify([...new Set(all.flatMap((e) => e.keys))])}`);
  console.log(`INFO calls after interaction (${reqs.length - loadReqs}):`);
  for (const r of reqs.slice(loadReqs)) console.log(`  +${r.t} ms ${r.line}`);
  if (blocked.length) console.log(`INFO aborted non-GET requests (nothing was sent): ${blocked.join(', ')}`);
  if (shot) { await page.screenshot({ path: shot }); console.log(`INFO screenshot ${shot}`); }
} finally {
  await browser.close();
}
console.log(fails ? `RESULT FAIL (${fails} failed)` : 'RESULT PASS');
process.exit(fails ? 1 : 0);
