// Every example in the atomic skills must pass the reference contract: a skill that teaches a broken document or off-token atom code is a bug.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(here, '..', 'check-against-contract.mjs');
const plugins = join(here, '..', '..', '..', '..', '..');
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

test('the contract checker proves each rule can fail', () => {
  const r = run(['--self-test']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('every document and atom code example in the atomic skills passes the reference contract', () => {
  const r = run([
    '--contract', join(plugins, 'sitecore-design-library', 'skills', 'design-library-atomic-reference', 'assets', 'reference-contract.json'),
    '--markdown', join(plugins, 'sitecore-design-library'),
    '--markdown', join(plugins, 'sitecore-content-sdk-nextjs-app-router', 'skills', 'content-sdk-app-router-atom-create'),
    '--markdown', join(plugins, 'sitecore-content-sdk-nextjs-app-router', 'skills', 'content-sdk-app-router-atoms'),
    '--markdown', join(plugins, 'sitecore-content-sdk', 'skills', 'content-sdk-atomic-design-assessment'),
  ]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
