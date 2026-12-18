#!/usr/bin/env node
// probe-component-map.mjs: what `sitecore-tools project component generate-map` writes for Form in an App Router app.
// Checks: .sitecore/ is generated and gitignored; the scaffold has no own Form file; server map holds
// ['Form', { ...Form, componentType: 'client' }] imported from @sitecore-content-sdk/nextjs; client map holds Form.
// Usage: node probe-component-map.mjs <app-dir>   (or env PROBE_APP_DIR)   ·   node probe-component-map.mjs --help
//   <app-dir> = a scaffolded Content SDK App Router app with node_modules installed. USE A SCRATCH SCAFFOLD:
//   the probe adds temporary components and a temporary CLI config, regenerates the maps, then removes its
//   files and regenerates with the app's own config. Calls no network host.
// Exit: 0 all checks passed · 1 a check failed · 2 usage.
// Check ids (F..) refer to the claims in references/evidence.md.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 11).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}


const app = path.resolve(process.argv[2] || process.env.PROBE_APP_DIR || '');
const cli = path.join(app, 'node_modules', '.bin', 'sitecore-tools');
if (!fs.existsSync(cli)) { console.error('usage: node probe-component-map.mjs <app-dir with node_modules/.bin/sitecore-tools>'); process.exit(2); }
const v = (p) => JSON.parse(fs.readFileSync(path.join(app, 'node_modules', p, 'package.json'), 'utf8')).version;
console.log(`versions: nextjs ${v('@sitecore-content-sdk/nextjs')}, cli ${v('@sitecore-content-sdk/cli')}`);
let fails = 0;
const check = (id, ok, obs) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${id} :: ${obs}`); if (!ok) fails++; };
const gen = (cfg) => execFileSync(cli, ['project', 'component', 'generate-map', ...(cfg ? ['--config', cfg] : [])], { cwd: app, encoding: 'utf8', stdio: 'pipe' });
const read = () => ({
  server: fs.readFileSync(path.join(app, '.sitecore', 'component-map.ts'), 'utf8'),
  client: fs.readFileSync(path.join(app, '.sitecore', 'component-map.client.ts'), 'utf8'),
});
const keys = (src) => [...src.matchAll(/^\s*\['([^']+)',/gm)].map((m) => m[1]);
const entry = (src, k) => (src.match(new RegExp(`^\\s*\\['${k}',\\s*(.+?)\\],?\\s*$`, 'm')) || [])[1];
const tmpFiles = [path.join(app, 'src/components/ProbeClient.tsx'), path.join(app, 'src/components/ProbeServer.tsx'), path.join(app, 'sitecore.cli.probe-noclient.config.ts')];

try {
  // 0. checked-in or generated?
  const gi = fs.readFileSync(path.join(app, '.gitignore'), 'utf8');
  check('F19 .sitecore/ is gitignored', /^\.sitecore\/?\s*$/m.test(gi), gi.split('\n').filter((l) => l.includes('sitecore')).join(' | '));
  const pkg = JSON.parse(fs.readFileSync(path.join(app, 'package.json'), 'utf8'));
  check('F19 build runs generate-map first', /generate-map/.test(pkg.scripts['sitecore-tools:generate-map'] || '') && /^.*sitecore-tools:generate-map.*next:build/.test(pkg.scripts.build || ''), pkg.scripts.build);
  check('F19 dev runs generate-map and --watch', /sitecore-tools:generate-map/.test(pkg.scripts.dev || '') && /--watch/.test(pkg.scripts['sitecore-tools:generate-map:watch'] || ''), pkg.scripts.dev);
  const tplHasForm = fs.readdirSync(path.join(app, 'src/components'), { recursive: true }).filter((f) => /(^|\/)Form\.(t|j)sx?$/.test(String(f)));
  check('F16 the scaffold ships no own Form component file', tplHasForm.length === 0, tplHasForm.join(',') || 'none');

  // 1. default generation
  gen();
  let m = read();
  check("F16 server map: ['Form', { ...Form, componentType: 'client' }]", entry(m.server, 'Form') === "{ ...Form, componentType: 'client' }", entry(m.server, 'Form'));
  check("F16 server map imports Form from '@sitecore-content-sdk/nextjs'", /import \{ Form \} from '@sitecore-content-sdk\/nextjs'/.test(m.server), '');
  check("F16 client map: ['Form', Form]", entry(m.client, 'Form') === 'Form', entry(m.client, 'Form'));
  console.log(`INFO default server keys: ${keys(m.server).join(', ')}`);
  console.log(`INFO default client keys: ${keys(m.client).join(', ')}`);

  // 2. app client + server component, default config
  fs.writeFileSync(tmpFiles[0], "'use client';\nexport default function ProbeClient() { return <p>client</p>; }\n");
  fs.writeFileSync(tmpFiles[1], 'export default function ProbeServer() { return <p>server</p>; }\n');
  gen();
  m = read();
  check('F73 default client map also lists the app client component (ProbeClient)', keys(m.client).includes('ProbeClient'), keys(m.client).join(', '));
  check('F73 default client map leaves out the app server component (ProbeServer)', !keys(m.client).includes('ProbeServer'), keys(m.client).join(', '));
  check('F16 Form still in both maps', keys(m.server).includes('Form') && keys(m.client).includes('Form'), '');

  // 3. clientComponentMap=false
  const own = fs.readFileSync(path.join(app, 'sitecore.cli.config.ts'), 'utf8');
  if (!/componentMap:\s*\{/.test(own)) throw new Error('app sitecore.cli.config.ts has no componentMap block to vary');
  fs.writeFileSync(tmpFiles[2], own.replace(/componentMap:\s*\{/, 'componentMap: {\n    clientComponentMap: false,'));
  gen(path.basename(tmpFiles[2]));
  m = read();
  const builtins = ['BYOCWrapper', 'FEaaSWrapper', 'Form'];
  check('F73 clientComponentMap=false: client map holds built-ins only', JSON.stringify(keys(m.client)) === JSON.stringify(builtins), keys(m.client).join(', '));
  check('F16 clientComponentMap=false: Form still in server and client map', keys(m.server).includes('Form') && keys(m.client).includes('Form'), `server: ${keys(m.server).join(', ')}`);
} finally {
  for (const f of tmpFiles) fs.rmSync(f, { force: true });
  gen();
}
console.log(fails ? `RESULT FAIL (${fails} failed)` : 'RESULT PASS');
process.exit(fails ? 1 : 0);
