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
