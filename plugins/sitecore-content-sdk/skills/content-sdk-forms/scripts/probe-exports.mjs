#!/usr/bin/env node
// probe-exports.mjs: what the Content SDK packages export for Forms. Local, read-only, calls no network host.
// Checks: nextjs Form is react's Form unchanged; `import { Form }` compiles; `FormProps` is NOT importable from
// nextjs or react (use ComponentProps<typeof Form>); no onSubmit prop; content.form holds exactly three internal
// functions; no ./form subpath; core has no form utilities.
// Usage: node probe-exports.mjs <app-dir>   (or env PROBE_APP_DIR)   ·   node probe-exports.mjs --help
//   <app-dir> = a folder whose node_modules holds @sitecore-content-sdk/{nextjs,react,content,core}, react and
//   typescript (a scaffolded head app works). Writes a temp folder inside it and removes it again.
// Exit: 0 all checks passed · 1 a check failed (a rule in SKILL.md is suspect) · 2 usage.
// Check ids (F..) refer to the claims in references/evidence.md.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 11).filter((l) => l.startsWith('//')).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}


const appDir = path.resolve(process.argv[2] || process.env.PROBE_APP_DIR || '');
if (!appDir || !fs.existsSync(path.join(appDir, 'node_modules'))) {
  console.error('usage: node probe-exports.mjs <app-dir with node_modules>');
  process.exit(2);
}
const req = createRequire(path.join(appDir, 'package.json'));
let fails = 0;
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}${detail ? ' :: ' + detail : ''}`);
  if (!ok) fails++;
};
const ver = (p) => {
  try { return JSON.parse(fs.readFileSync(path.join(appDir, 'node_modules', p, 'package.json'), 'utf8')).version; } catch { return 'absent'; }
};
console.log('versions:', ['nextjs', 'react', 'content', 'core'].map((p) => `${p} ${ver('@sitecore-content-sdk/' + p)}`).join(', '));

// 1. Form from nextjs is the same object as from react (CJS and ESM)
const nextCjs = req('@sitecore-content-sdk/nextjs');
const reactCjs = req('@sitecore-content-sdk/react');
check('F15 cjs: nextjs.Form exists', typeof nextCjs.Form === 'function', typeof nextCjs.Form);
check('F15 cjs: nextjs.Form === react.Form (no Next wrapper)', nextCjs.Form === reactCjs.Form);
const esmUrl = (spec) => pathToFileURL(req.resolve(spec).replace(`${path.sep}cjs${path.sep}`, `${path.sep}esm${path.sep}`)).href;
try {
  const nextEsm = await import(esmUrl('@sitecore-content-sdk/nextjs'));
  const reactEsm = await import(esmUrl('@sitecore-content-sdk/react'));
  check('F15 esm: nextjs.Form === react.Form', nextEsm.Form && nextEsm.Form === reactEsm.Form);
} catch (e) {
  console.log('INFO esm build not importable in plain Node (extensionless specifiers, bundler-only):', e.message.split('\n')[0].split(appDir).join('<app>'));
}

// 2. FormProps type: compile tiny files with the app's typescript
const tsc = path.join(appDir, 'node_modules', 'typescript', 'bin', 'tsc');
const tmp = fs.mkdtempSync(path.join(appDir, '.probe-exports-'));
const tsCase = (name, code) => {
  const f = path.join(tmp, name + '.ts');
  fs.writeFileSync(f, code);
  try {
    execFileSync(process.execPath, [tsc, '--noEmit', '--skipLibCheck', '--strict', '--module', 'esnext', '--moduleResolution', 'bundler', '--jsx', 'react-jsx', '--types', 'node', f], { cwd: appDir, stdio: 'pipe' });
    return { ok: true, out: '' };
  } catch (e) {
    return { ok: false, out: String(e.stdout || e.message).split('\n').find((l) => l.includes('error')) || '' };
  }
};
try {
  const a = tsCase('form-next', "import { Form } from '@sitecore-content-sdk/nextjs';\nexport const x = Form;\n");
  check('F15 tsc: import { Form } from nextjs compiles', a.ok, a.out);
  const b = tsCase('formprops-next', "import type { FormProps } from '@sitecore-content-sdk/nextjs';\nexport type X = FormProps;\n");
  check('F15 tsc: FormProps NOT exported from nextjs', !b.ok, b.ok ? 'it compiled' : b.out.trim());
  const c = tsCase('formprops-react', "import type { FormProps } from '@sitecore-content-sdk/react';\nexport type X = FormProps;\n");
  console.log(`INFO F15/F21 tsc: FormProps from react root ${c.ok ? 'compiles' : 'does not compile: ' + c.out.trim()}`);
  const d = tsCase('formprops-shape', "import { Form } from '@sitecore-content-sdk/react';\nimport type { ComponentProps } from 'react';\ntype P = ComponentProps<typeof Form>;\nconst p: P = { rendering: { componentName: 'Form' }, params: { FormId: 'x', styles: 's', RenderingIdentifier: 'r' } };\nexport default p;\n");
  check('F21 tsc: Form props accept { rendering, params: { FormId, styles, RenderingIdentifier } }', d.ok, d.out);
  const e = tsCase('formprops-extra', "import { Form } from '@sitecore-content-sdk/react';\nimport type { ComponentProps } from 'react';\ntype P = ComponentProps<typeof Form>;\nconst p: P = { rendering: { componentName: 'Form' }, params: { FormId: 'x' }, onSubmit: () => {} };\nexport default p;\n");
  check('F21 tsc: no onSubmit/callback prop (excess property rejected)', !e.ok, e.ok ? 'onSubmit accepted' : e.out.trim());
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// 3. form namespace of content
const content = req('@sitecore-content-sdk/content');
const keys = content.form ? Object.keys(content.form).filter((k) => k !== '__esModule').sort() : [];
const want = ['executeScriptElements', 'loadForm', 'subscribeToFormSubmitEvent'];
check('F39 content.form keys are exactly loadForm, executeScriptElements, subscribeToFormSubmitEvent', JSON.stringify(keys) === JSON.stringify(want), keys.join(','));

// 4. subpath imports must fail
for (const spec of ['@sitecore-content-sdk/content/form', '@sitecore-content-sdk/core/form']) {
  let resolved = null;
  try { resolved = req.resolve(spec); } catch (e) { /* expected */ }
  check(`F39/F40 ${spec} does not resolve`, resolved === null, resolved || 'ERR_PACKAGE_PATH_NOT_EXPORTED');
}
// 5. core root no longer holds the form utilities (F40: 2.x moved them to content)
const core = req('@sitecore-content-sdk/core');
const coreHas = ['loadForm', 'executeScriptElements', 'subscribeToFormSubmitEvent', 'form'].filter((k) => k in core);
check('F40 core root has no form utilities', coreHas.length === 0, coreHas.join(',') || 'none');
// 6. Form.js test hooks (F39 side note)
const reactHooks = ['mockFormModule', 'mockAnalyticsInternalModule'].filter((k) => k in reactCjs);
console.log(`INFO F39 test hooks on react root export: ${reactHooks.join(',') || 'none'}`);

console.log(fails ? `RESULT FAIL (${fails} failed)` : 'RESULT PASS');
process.exit(fails ? 1 : 0);
