#!/usr/bin/env node
// probe-name-clash.mjs: what happens when the app has its own src/components/Form.tsx next to the built-in Form.
// Expected: the generated map imports two bindings named Form and does not compile (a build break), for a user
// Form with 'use client'; without a directive the server map breaks. Neither component "wins".
// Usage: node probe-name-clash.mjs <app-dir>   (or env PROBE_APP_DIR)   ·   node probe-name-clash.mjs --help
//   <app-dir> = scaffolded Content SDK App Router app with node_modules (typescript included). USE A SCRATCH
//   SCAFFOLD: it writes src/components/Form.tsx, regenerates, checks, then removes it and regenerates.
// Exit: 0 all checks passed · 1 a check failed · 2 usage. Calls no network host.
// Check ids (F..) refer to the claims in references/evidence.md.
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 11).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}


const app = path.resolve(process.argv[2] || process.env.PROBE_APP_DIR || '');
const cli = path.join(app, 'node_modules', '.bin', 'sitecore-tools');
if (!fs.existsSync(cli)) { console.error('usage: node probe-name-clash.mjs <app-dir>'); process.exit(2); }
const req = createRequire(path.join(app, 'package.json'));
const ts = req('typescript');
const v = (p) => JSON.parse(fs.readFileSync(path.join(app, 'node_modules', p, 'package.json'), 'utf8')).version;
console.log(`versions: nextjs ${v('@sitecore-content-sdk/nextjs')}, cli ${v('@sitecore-content-sdk/cli')}, typescript ${ts.version}`);
let fails = 0;
const check = (id, ok, obs) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${id} :: ${obs}`); if (!ok) fails++; };
const gen = () => execFileSync(cli, ['project', 'component', 'generate-map'], { cwd: app, encoding: 'utf8', stdio: 'pipe' });
const userForm = path.join(app, 'src/components/Form.tsx');
const scratch = path.join(app, '.probe-name-clash');

function compiles(mapFile) {
  // a) tsc with the app's tsconfig paths, only this file
  const tsc = path.join(app, 'node_modules/typescript/bin/tsc');
  const cfg = path.join(app, 'tsconfig.probe-clash.json');
  fs.writeFileSync(cfg, JSON.stringify({ extends: './tsconfig.json', compilerOptions: { noEmit: true, incremental: false }, include: ['next-env.d.ts', path.relative(app, mapFile)] }));
  const r = spawnSync(process.execPath, [tsc, '-p', cfg], { cwd: app, encoding: 'utf8' });
  fs.rmSync(cfg, { force: true });
  const tscErrors = (r.stdout || '').split('\n').filter((l) => l.includes(path.basename(mapFile)) && /error TS/.test(l));
  // b) Node's ESM parser on the type-stripped code
  fs.mkdirSync(scratch, { recursive: true });
  const js = ts.transpileModule(fs.readFileSync(mapFile, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: true } }).outputText; // keep every import as written (no elision)
  const out = path.join(scratch, path.basename(mapFile).replace(/\.ts$/, '.mjs'));
  fs.writeFileSync(out, js);
  const n = spawnSync(process.execPath, ['--check', out], { encoding: 'utf8' });
  const nodeErr = (n.stderr || '').split('\n').find((l) => /SyntaxError/.test(l)) || '';
  return { tscErrors: tscErrors.map((l) => l.replace(/^.*?error /, 'error ')), nodeErr, ok: tscErrors.length === 0 && n.status === 0 };
}

function resolveWithSdk(mapFile, userModule) {
  // evaluate a compiling map (CommonJS, user Form imported from its transpiled file) and ask the SDK lookup
  const js = ts.transpileModule(fs.readFileSync(mapFile, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
    .replace(/require\("src\/components\/Form"\)/g, `require(${JSON.stringify(userModule)})`)
    .replace(/require\("src\/[^"]+"\)/g, '({})');
  const f = path.join(scratch, path.basename(mapFile).replace(/\.ts$/, '.cjs'));
  fs.writeFileSync(f, js);
  const map = req(f).default;
  const reactMain = req.resolve('@sitecore-content-sdk/react');
  const reactDir = reactMain.slice(0, reactMain.lastIndexOf(path.join('dist', 'cjs')));
  const { getComponentForRendering } = req(path.join(reactDir, 'dist/cjs/components/Placeholder/placeholder-utils.js'));
  return getComponentForRendering({ componentName: 'Form', params: { FormId: 'probe-form' } }, 'main', map);
}

try {
  for (const variant of ['no directive', "'use client'"]) {
    const src = (variant === 'no directive' ? '' : "'use client';\n") + 'export default function Form() { return <p data-probe="user-form">USER FORM</p>; }\n';
    fs.writeFileSync(userForm, src);
    gen();
    const serverFile = path.join(app, '.sitecore/component-map.ts');
    const clientFile = path.join(app, '.sitecore/component-map.client.ts');
    for (const [label, f] of [['server map', serverFile], ['client map', clientFile]]) {
      const text = fs.readFileSync(f, 'utf8');
      const formKeys = [...text.matchAll(/^\s*\['Form',\s*(.+?)\],?\s*$/gm)].map((m) => m[1]);
      const formImports = [...text.matchAll(/^import .*\bForm\b.* from '([^']+)';$/gm)].map((m) => m[1]);
      console.log(`INFO [${variant}] ${label}: 'Form' entries = ${JSON.stringify(formKeys)}; imports binding Form = ${JSON.stringify(formImports)}`);
      const c = compiles(f);
      if (formImports.length > 1) {
        check(`F72 [${variant}] ${label}: two imports bind 'Form' -> generated file does NOT compile`, !c.ok, `tsc: ${c.tscErrors.join(' / ') || 'no error'}; node: ${c.nodeErr || 'no error'}`);
      } else {
        check(`F72 [${variant}] ${label}: compiles (one Form import)`, c.ok, `tsc: ${c.tscErrors.join(' / ') || 'ok'}; node: ${c.nodeErr || 'ok'}`);
        if (c.ok) {
          const userCjs = path.join(scratch, 'UserForm.cjs');
          fs.writeFileSync(userCjs, ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText);
          const picked = resolveWithSdk(f, userCjs);
          const sdkForm = req('@sitecore-content-sdk/nextjs').Form;
          const who = picked.component === sdkForm ? 'SDK Form' : picked.component?.name === 'Form' && picked.component !== sdkForm ? 'user Form' : String(picked.component?.name);
          console.log(`INFO [${variant}] ${label}: getComponentForRendering('Form') -> ${who} (componentType ${picked.componentType})`);
        }
      }
    }
  }
} finally {
  fs.rmSync(userForm, { force: true });
  fs.rmSync(scratch, { recursive: true, force: true });
  gen();
}
console.log(fails ? `RESULT FAIL (${fails} failed)` : 'RESULT PASS');
process.exit(fails ? 1 : 0);
