#!/usr/bin/env node
// ############################################################################################
// ##  WRITES REAL DATA. This probe SUBMITS the form. The submission goes to the form's live   ##
// ##  webhook, and from there into whatever system the webhook feeds (CRM, mail, tickets).    ##
// ##  Run it only with the go of the person who owns that webhook, on a test form, with test  ##
// ##  data. It refuses to run without --i-have-the-operators-go.                              ##
// ############################################################################################
// probe-submit.mjs: renders a saved form body (from probe-publisher.sh) in headless Chromium the way the SDK
// inserts it, fills the first field, submits once and prints what went to Sitecore and what came back.
//
// Usage:
//   node probe-submit.mjs <form.body> --i-have-the-operators-go [--email <test address>] [--also-empty] [--screenshot <file.png>]
//   node probe-submit.mjs --help
//   --email       test value for the first field (default forms-probe@example.com). Never real personal data.
//   --also-empty  first click Submit on the untouched form (a SECOND submission if nothing is required).
// Needs Playwright with Chromium, resolved from the current folder or NODE_GLOBAL_ROOT.
// Prints: method, status, request body (field keys and values), the answer body (it carries the webhook's
//   own answer), allow-origin. Context id, form ids, the signature value and tenant hosts are masked.
// Exit: 0 the submit was answered with isSuccessful:true · 1 it was not, or no submit request was seen · 2 usage.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 20).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}
const val = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const valued = new Set(['--email', '--screenshot']);
const file = args.find((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
if (!args.includes('--i-have-the-operators-go')) {
  console.error('REFUSED: this probe sends a real submission to the form webhook. Get the go of the webhook owner, then add --i-have-the-operators-go.');
  process.exit(2);
}
if (!file || !fs.existsSync(file)) { console.error('usage: node probe-submit.mjs <form.body> --i-have-the-operators-go [--email <x>] [--also-empty]'); process.exit(2); }
let chromium;
for (const base of [process.cwd(), process.env.NODE_GLOBAL_ROOT].filter(Boolean)) {
  try { ({ chromium } = createRequire(path.join(path.resolve(base), 'noop.js'))('playwright')); break; } catch { /* next */ }
}
if (!chromium) { console.error('playwright not found (install it here, or set NODE_GLOBAL_ROOT)'); process.exit(2); }

const body = fs.readFileSync(file, 'utf8');
if (!/<form[\s>]/i.test(body)) { console.error(`${file} holds no <form>: save the body of a 200 answer from probe-publisher.sh`); process.exit(2); }
// Masks: context id, form ids, the signature value, tenant-specific sitecorecloud.io hosts.
const clean = (s) => String(s)
  .replace(/sitecoreContextId=[^&\s"]+/gi, 'sitecoreContextId=<id>')
  .replace(/(signature_)[0-9A-Za-z-]+/g, '$1<form-id>')
  .replace(/(signature_<form-id>\\?"\s*:\s*\\?")[^"\\]*/g, '$1<masked>')
  .replace(/\b[0-9a-f]{32}(-[a-z0-9]+)?\b/gi, '<form-id>')
  .replace(/forms-assets[0-9a-z.-]*\.sitecorecloud\.io/gi, 'forms-assets-*.sitecorecloud.io');
const results = [];
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
  page.on('response', async (r) => {
    const req = r.request();
    const u = new URL(r.url());
    if (req.method() === 'GET' || !/sitecorecloud\.io$/.test(u.host)) return;
    let text = '';
    try { text = await r.text(); } catch { /* opaque */ }
    results.push(text);
    console.log(`SUBMIT ${req.method()} ${r.status()} ${clean(u.host + u.pathname)}`);
    console.log(`  request content-type: ${req.headers()['content-type'] || ''}`);
    console.log(`  request body: ${clean(req.postData() || '').slice(0, 800)}`);
    console.log(`  answer: ${clean(text).slice(0, 800)}`);
    console.log(`  allow-origin: ${r.headers()['access-control-allow-origin'] || ''}`);
  });
  await page.route('https://probe.example/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="host"></div></body></html>' }));
  await page.addInitScript(() => { window.__ev = []; document.addEventListener('form:engage', (e) => window.__ev.push(e.detail?.name), true); });
  await page.goto('https://probe.example/');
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
  await page.waitForTimeout(3000);
  const submit = page.locator('.submit-button, button[type=submit], input[type=submit]').last();
  if (args.includes('--also-empty')) {
    await submit.click();
    await page.waitForTimeout(3000);
    console.log(`INFO after the untouched click: ${(await page.locator('form').first().innerText()).replace(/\s+/g, ' ').slice(0, 200)}`);
  }
  await page.locator('input[data-type]').first().fill(val('--email') || 'forms-probe@example.com');
  await page.locator('input[type=checkbox]').first().check({ force: true }).catch(() => {});
  await submit.click();
  await page.waitForTimeout(9000);
  console.log(`INFO page text after submit: ${(await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300)}`);
  console.log(`INFO form:engage events: ${JSON.stringify(await page.evaluate(() => window.__ev))}`);
  if (val('--screenshot')) await page.screenshot({ path: val('--screenshot') });
} finally {
  await browser.close();
}
const ok = results.length > 0 && /"isSuccessful"\s*:\s*true/.test(results[results.length - 1]);
console.log(ok ? 'RESULT PASS (answered isSuccessful:true)' : `RESULT FAIL (${results.length ? 'answer was not isSuccessful:true' : 'no submit request seen'})`);
process.exit(ok ? 0 : 1);
