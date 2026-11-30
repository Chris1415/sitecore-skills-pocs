// The scanner's data-fetching and async signals sat inside \b...\b, so a non-word last character such as ( or a backtick never matched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCAN = join(dirname(fileURLToPath(import.meta.url)), '..', 'scan-atomic-candidates.mjs');
const run = (args, cwd) => spawnSync(process.execPath, [SCAN, ...args], { encoding: 'utf8', cwd });
const app = files => {
  const dir = mkdtempSync(join(tmpdir(), 'scan-'));
  mkdirSync(join(dir, 'src', 'components'), { recursive: true });
  for (const [n, src] of Object.entries(files)) writeFileSync(join(dir, 'src', 'components', n), src);
  return dir;
};
const scan = files => {
  const dir = app(files);
  const out = join(dir, 'o.json');
  assert.equal(run(['--app', dir, '--json', out], dir).status, 0);
  return Object.fromEntries(JSON.parse(readFileSync(out, 'utf8')).components.map(c => [c.component, c]));
};
const names = c => c.reasons.map(r => r.name);

test('fetch with a relative url, gql + newline and a spaced call are data fetching', () => {
  const r = scan({
    'Rel.tsx': "export const Default = () => { fetch('/api/x'); return <p>a</p>; };",
    'Gql.tsx': 'const q = gql`\n  query { a }\n`;\nexport const Default = () => <p>{String(q)}</p>;',
    'Spaced.tsx': "export const Default = () => { fetch ('/api/x'); return <p>a</p>; };",
  });
  for (const k of ['Rel', 'Gql', 'Spaced']) { assert.ok(names(r[k]).includes('data-fetching'), k); assert.equal(r[k].verdict, 'keep-code', k); }
});

test('every form of an async server component is seen', () => {
  const r = scan({
    'Named.tsx': 'export async function Default() { return <p>a</p>; }',
    'Def.tsx': 'export default async function Def() { return <p>a</p>; }',
    'Arrow.tsx': 'export const Default = async (props) => <p>a</p>;',
  });
  for (const k of ['Named', 'Def', 'Arrow']) { assert.ok(names(r[k]).includes('server-component-async'), k); assert.equal(r[k].verdict, 'keep-code', k); }
});

test('known-good controls stay low-code candidates', () => {
  const r = scan({
    'Plain.tsx': 'export const Default = () => <p>hello</p>;',
    'Pre.tsx': 'export const Default = () => <p data-prefetch="x" className="refetch">hello</p>;',
    'Sync.tsx': 'export function Default() { return <p>hello</p>; }',
  });
  for (const k of ['Plain', 'Pre', 'Sync']) assert.equal(r[k].verdict, 'low-code-candidate', k + ': ' + names(r[k]).join(','));
});

test('--json creates a missing parent folder', () => {
  const dir = app({ 'Plain.tsx': 'export const Default = () => <p>x</p>;' });
  const out = join(dir, 'a', 'b', 'o.json');
  assert.equal(run(['--app', dir, '--json', out], dir).status, 0);
  assert.ok(existsSync(out));
});

test('--json --md is a usage error and writes no file named --md', () => {
  const dir = app({ 'Plain.tsx': 'export const Default = () => <p>x</p>;' });
  const r = run(['--app', dir, '--json', '--md'], dir);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--json needs a file path/);
  assert.ok(!existsSync(join(dir, '--md')));
});

test('a --json path that cannot be written exits 2 and says so', () => {
  const dir = app({ 'Plain.tsx': 'export const Default = () => <p>x</p>;' });
  writeFileSync(join(dir, 'file'), '');
  const r = run(['--app', dir, '--json', join(dir, 'file', 'o.json')], dir);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /cannot write/);
});

test('--plan maps signals to reference limit ids and builds an atom backlog', () => {
  const dir = app({
    'Promo.tsx': "import { Text, Image } from '@sitecore-content-sdk/nextjs';\nexport const Default = ({ fields }) => <div><Text tag='h2' field={fields.Title} /><Image field={fields.Picture} /></div>;",
    'Cards.tsx': "export const Default = ({ fields }) => <ul>{fields.items.map((i) => <li key={i.id}><h3>{i.name}</h3></li>)}</ul>;",
    'Tabs.tsx': "'use client';\nimport { useState } from 'react';\nexport const Default = () => { const [i, setI] = useState(0); return <button onClick={() => setI(i + 1)}>{i}</button>; };",
  });
  const out = join(dir, 'plan.json');
  assert.equal(run(['--app', dir, '--plan', out], dir).status, 0);
  const plan = JSON.parse(readFileSync(out, 'utf8'));
  const c = Object.fromEntries(plan.components.map((x) => [x.component, x]));
  assert.equal(plan.schema, 'atomic-plan/1');
  assert.equal(plan.approved, false);
  assert.deepEqual(c.Promo.limits, []);
  assert.deepEqual([...c.Promo.atoms].sort(), ['Heading', 'Image']);
  assert.ok(c.Cards.limits.includes('L1'), 'a list over items is L1');
  assert.ok(c.Tabs.limits.includes('L3'), 'state and handlers are L3');
  assert.equal(c.Tabs.verdict, 'keep-code');
  const heading = plan.atomBacklog.find((b) => b.atom === 'Heading');
  assert.equal(heading.action, 'adopt');
  assert.ok(heading.unlocks.includes('Promo'));
  assert.ok(!plan.atomBacklog.some((b) => b.unlocks.includes('Tabs')), 'keep-code components unlock nothing');
});

test('--plan without a path exits 2', () => {
  const dir = app({ 'A.tsx': 'export const Default = () => <p>a</p>;' });
  assert.equal(run(['--app', dir, '--plan'], dir).status, 2);
});

test('a plain <Text> maps to the Text atom, a tagged one to Heading, and both are adopted', () => {
  const dir = app({
    'Eyebrow.tsx': "import { Text, RichText } from '@sitecore-content-sdk/nextjs';\nexport const Default = ({ fields }) => <div><Text field={fields.Eyebrow} /><Text tag='h2' field={fields.Title} /><RichText field={fields.Body} /></div>;",
  });
  const out = join(dir, 'plan.json');
  assert.equal(run(['--app', dir, '--plan', out], dir).status, 0);
  const plan = JSON.parse(readFileSync(out, 'utf8'));
  assert.deepEqual([...plan.components[0].atoms].sort(), ['Heading', 'Paragraph', 'Text']);
  assert.deepEqual(plan.components[0].missingAtoms, []);
  assert.equal(plan.atomBacklog.find((b) => b.atom === 'Text').action, 'adopt');
});

// ---- 2026-11-18: rules from a real brand app, where the scanner rated 17 of 31 files candidates and a read found 3 ----
// Files keyed by path under src/, so a test can add lib/ helpers next to components.
const scanSrc = files => {
  const dir = mkdtempSync(join(tmpdir(), 'scan-'));
  for (const [n, src] of Object.entries(files)) { mkdirSync(dirname(join(dir, 'src', n)), { recursive: true }); writeFileSync(join(dir, 'src', n), src); }
  const out = join(dir, 'o.json');
  const plan = join(dir, 'plan.json');
  assert.equal(run(['--app', dir, '--json', out, '--plan', plan], dir).status, 0);
  const j = JSON.parse(readFileSync(out, 'utf8'));
  const p = Object.fromEntries(JSON.parse(readFileSync(plan, 'utf8')).components.map(c => [c.file, c]));
  return { c: Object.fromEntries(j.components.map(c => [c.file, c])), summary: j.summary, plan: p };
};

test('a collection read into a variable first, or typed as an item array, is a list (L1): a cost, since repeat renders it', () => {
  const { c, plan } = scanSrc({
    'components/A/A.tsx': 'export const Default = ({ fields }) => { const rows = fields?.items ?? []; return <ul>{rows.map((r) => <li key={r.id}>{r.name}</li>)}</ul>; };',
    'components/B/B.tsx': 'interface F {\n  entries?: EntryItem[];\n}\nexport const Default = ({ fields }) => <p>{String(fields)}</p>;',
    'components/C/C.tsx': "'use client';\nexport const Default = ({ fields }) => <ul>{fields.items.map((r) => <li key={r.id}>{r.name}</li>)}</ul>;",
  });
  for (const f of ['A/A.tsx', 'B/B.tsx']) {
    assert.equal(c[f].verdict, 'low-code-candidate', f);
    assert.ok(plan[f].limits.includes('L1'), f);
    assert.ok(plan[f].costs.some((x) => /repeat/.test(x)), `${f} names the list cost`);
  }
  assert.equal(c['C/C.tsx'].verdict, 'partial', 'a list plus another compromise is partial');
});

test('a list grouped or sorted in code, and a native <details>, stay partial', () => {
  const { c, plan } = scanSrc({
    'components/G/G.tsx': "import { groupBySeason } from '@/lib/journal';\nexport const Default = ({ fields }) => { const entries = fields?.items ?? []; return <div>{groupBySeason(entries).map((g) => <p key={g.k}>{g.k}</p>)}</div>; };",
    'components/S/S.tsx': 'export const Default = ({ fields }) => { const items = [...(fields?.items ?? [])]; return <ul>{items.sort((a, b) => a.n - b.n).map((r) => <li key={r.id}>{r.name}</li>)}</ul>; };',
    'components/D/D.tsx': 'export const Default = ({ fields }) => <ul>{(fields?.items ?? []).map((r) => <details key={r.id}><summary>{r.name}</summary></details>)}</ul>;',
  });
  for (const f of ['G/G.tsx', 'S/S.tsx', 'D/D.tsx']) assert.equal(c[f].verdict, 'partial', f);
  assert.ok(plan['D/D.tsx'].limits.includes('L3'), 'details needs the Accordion item atom');
});

test('integrated GraphQL: the datasource shape is partial (L10), other roots are data the component asks for (L2)', () => {
  const { c, plan } = scanSrc({
    'components/Ds/Ds.tsx': 'export const Default = ({ fields }) => <p>{fields?.data?.datasource?.title?.jsonValue?.value}</p>;',
    'components/Self/Self.tsx': 'export const Default = ({ fields }) => <p>{fields?.data?.self?.name}</p>;',
  });
  assert.equal(c['Ds/Ds.tsx'].verdict, 'partial'); assert.ok(plan['Ds/Ds.tsx'].limits.includes('L10'));
  assert.equal(c['Self/Self.tsx'].verdict, 'keep-code'); assert.ok(plan['Self/Self.tsx'].limits.includes('L2'));
});

test('reference fields, checkboxes, droplist comparisons and own value lists are unsupported field types (L5)', () => {
  const { c, plan } = scanSrc({
    'components/Ref/Ref.tsx': 'export const Default = ({ fields }) => <p>{fields?.Origin?.fields?.Name?.value}</p>;',
    'components/Chk/Chk.tsx': 'interface F { Show: Field<boolean> }\nexport const Default = ({ fields }) => <p>a</p>;',
    'components/Drop/Drop.tsx': "export const Default = ({ fields }) => <p className={fields?.Tone?.value === 'dark' ? 'a' : 'b'}>a</p>;",
    'components/Enum/Enum.tsx': "const VALID_SIDES = ['left', 'right'] as const;\nexport const Default = () => <p>{VALID_SIDES[0]}</p>;",
  });
  for (const f of ['Ref/Ref.tsx', 'Chk/Chk.tsx', 'Drop/Drop.tsx', 'Enum/Enum.tsx']) { assert.equal(c[f].verdict, 'partial', f); assert.ok(plan[f].limits.includes('L5'), f); }
});

test('a value list in a shared helper does not count against the component', () => {
  const { c } = scanSrc({
    'lib/anchors.ts': "export const IDS = ['a', 'b'] as const;",
    'components/S/S.tsx': "import { IDS } from 'lib/anchors';\nexport const Default = () => <p id={IDS[0]}>a</p>;",
  });
  assert.ok(!names(c['S/S.tsx']).includes('enum-values'), names(c['S/S.tsx']).join(','));
});

test('a named import reads only that export of a helper, with its directives and private helpers', () => {
  const helper = [
    "'use client';",
    "import { useState } from 'react';",
    'function inner() { const [a] = useState(0); return a; }',
    'export function usesInner() { return inner(); }',
    'export function plain(x) { return x; }',
    'export function stateful() { const [b] = useState(1); return b; }',
  ].join('\n');
  const { c } = scanSrc({
    'lib/h.ts': helper,
    'components/P/P.tsx': "import { plain } from 'lib/h';\nexport const Default = () => <p>{plain('a')}</p>;",
    'components/I/I.tsx': "import { usesInner } from 'lib/h';\nexport const Default = () => <p>{usesInner()}</p>;",
  });
  // `stateful` is not imported, but the private `inner` stays in scope: a private helper may be used by the import.
  assert.ok(names(c['P/P.tsx']).includes('client-directive'), 'the module directive is kept');
  assert.ok(c['P/P.tsx'].reasons.filter(r => r.name === 'client-state').every(r => r.line === 3), 'only the private helper\'s state is seen, not the sibling export');
  assert.equal(c['I/I.tsx'].verdict, 'keep-code');
});

test('an editing branch is a cost, not a verdict', () => {
  const { c } = scanSrc({ 'components/E/E.tsx': "'use client';\nexport const Default = ({ page }) => <p>{page.mode.isEditing ? 'e' : 'v'}</p>;" });
  assert.equal(c['E/E.tsx'].verdict, 'low-code-candidate', names(c['E/E.tsx']).join(','));
});

test('computed SVG is keep-code, a loop over a code constant is a list (L1), content in code is partial', () => {
  const { c, plan } = scanSrc({
    'components/G/G.tsx': 'export const Default = ({ pts }) => <svg><path d={pts.join(" ")} /></svg>;',
    'components/N/N.tsx': "const NAV = [{ label: 'Home', href: '/' }];\nexport const Default = () => <ul>{NAV.map((n) => <li key={n.href}>{n.label}</li>)}</ul>;",
    'components/M/M.tsx': "const MAIL = 'hello@example.com';\nexport const Default = () => <a href={'mailto:' + MAIL}>Mail</a>;",
    'components/F/F.tsx': "const LABEL_FALLBACK = 'Get in touch';\nexport const Default = ({ fields }) => <p>{fields?.Label?.value || LABEL_FALLBACK}</p>;",
  });
  assert.equal(c['G/G.tsx'].verdict, 'keep-code');
  assert.ok(plan['N/N.tsx'].limits.includes('L1'));
  assert.equal(c['M/M.tsx'].verdict, 'partial');
  assert.equal(c['F/F.tsx'].verdict, 'low-code-candidate', 'a fallback label is not content in code');
});

test('a second file of a component is not a component of its own, and coverage starts where it can', () => {
  const { summary } = scanSrc({
    'components/Card/Card.tsx': 'export const Default = () => <p>a</p>;',
    'components/Card/Card.Rack.tsx': 'export const Rack = () => <p>b</p>;',
    'components/Img/Img.tsx': 'export const Default = () => <img src="/x.png" />;',
  });
  assert.equal(summary.scanned, 3);
  assert.equal(summary.components, 2);
  assert.ok(summary.inventory[0].cumulativeCoverage > 0, JSON.stringify(summary.inventory));
});
