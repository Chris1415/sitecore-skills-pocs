#!/usr/bin/env node
// Rewrites low-code documents from one atom contract to another, driven by a mapping file. It never
// touches a tenant: it reads documents (files or URLs) and writes migrated copies plus a report of
// every value it dropped or could not place. Validate the output with design-library-atomic-validate.
//   node migrate-documents.mjs --map atom-migration.json --out <dir> --doc <file|url> [--doc ...] [--docs-json <file>]
//   node migrate-documents.mjs --self-test
// --docs-json reads a file of { "<ref>": <document>, ... } (a mock MMS store, for example).
// Exit: 0 migrated with no unplaced values · 1 something was dropped or unmapped (see the report) · 2 could not run.
//
// Mapping file:
// { "atoms": { "<OldAtom>": {
//     "to": "<NewAtom>",                          // optional rename
//     "props": { "<oldProp>": "<newProp>"         // rename
//               | "<newProp>.value"               // put the old value inside a field object
//               | "<newProp>.value.<key>"         // compose several old props into one field object
//               | { "to": "<path>", "values": { "<old>": "<new>" } }   // with value mapping
//               | null },                         // drop on purpose (reported, not an error)
//     "set": { "<newProp>": <value> },              // defaults for the new contract
//     "children": "hoist" | "drop" } } }            // when the new atom has no slot: move children up after it, or remove them
import fs from 'node:fs';
import path from 'node:path';

const isBinding = (v) => v && typeof v === 'object' && !Array.isArray(v) && '$state' in v;
const empty = (v) => v === undefined || v === null || v === '';

function setPath(obj, dotted, value) {
  const keys = dotted.split('.');
  let o = obj;
  for (const k of keys.slice(0, -1)) o = o[k] && typeof o[k] === 'object' && !isBinding(o[k]) ? o[k] : (o[k] = {});
  const last = keys[keys.length - 1];
  if (empty(o[last])) o[last] = value; // first non-empty source wins
}

/** Pure: migrates one document. Returns the new document and notes (dropped, unmapped, bindings to check). */
export function migrateDocument(doc, map) {
  const out = structuredClone(doc);
  const notes = [];
  for (const [key, el] of Object.entries(out.elements ?? {})) {
    const rule = map.atoms?.[el.type];
    if (!rule) { if (map.strictTypes) notes.push({ kind: 'unmapped-atom', element: key, atom: el.type }); continue; }
    const from = el.type;
    const props = {};
    for (const [name, value] of Object.entries(el.props ?? {})) {
      if (!(name in (rule.props ?? {}))) { props[name] = value; if (rule.props) notes.push({ kind: 'kept-unmapped', element: key, atom: from, prop: name }); continue; }
      const target = rule.props[name];
      if (target === null) { if (!empty(value)) notes.push({ kind: 'dropped', element: key, atom: from, prop: name, value }); continue; }
      const spec = typeof target === 'string' ? { to: target } : target;
      let v = value;
      if (spec.values && !isBinding(v)) {
        if (v in spec.values) v = spec.values[v];
        else { notes.push({ kind: 'unmapped-value', element: key, atom: from, prop: name, value: v }); continue; }
      }
      if (isBinding(v) && spec.to.includes('.')) {
        // A binding points at a field object in state; it binds the whole new prop, not a key inside it.
        // An old free-text prop often bound the string inside the field (/fields/X/value): bind the field itself.
        const top = spec.to.split('.')[0];
        const fieldPath = spec.to.endsWith('.value') ? v.$state.replace(/\/value$/, '') : v.$state;
        if (empty(props[top])) props[top] = { $state: fieldPath };
        notes.push({ kind: 'binding-check', element: key, atom: from, prop: name, binding: fieldPath, note: `now binds ${top} to ${fieldPath}: the state there must be a field object` });
        continue;
      }
      setPath(props, spec.to, v);
    }
    for (const [name, value] of Object.entries(rule.set ?? {})) if (empty(props[name])) props[name] = value;
    el.type = rule.to ?? from;
    el.props = props;
    if (rule.children && (el.children ?? []).length) {
      const kids = el.children;
      el.children = [];
      const parent = Object.values(out.elements).find((p) => (p.children ?? []).includes(key));
      if (rule.children === 'hoist' && parent) { parent.children.splice(parent.children.indexOf(key) + 1, 0, ...kids); notes.push({ kind: 'hoisted', element: key, atom: from, children: kids }); }
      else { notes.push({ kind: 'dropped', element: key, atom: from, prop: 'children', value: kids }); if (rule.children === 'hoist') notes.push({ kind: 'unmapped-atom', element: key, atom: from, note: 'children to hoist but the element is the root' }); }
    }
  }
  return { doc: out, notes };
}

function selfTest() {
  const map = { atoms: {
    Heading: { props: { variant: 'level', defaultValue: 'text.value', placeHolderText: null } },
    Button: { props: { displayName: 'link.value.text', href: 'link.value.href', target: 'link.value.target', style: { to: 'variant', values: { solid: 'primary' } } }, set: { variant: 'primary' } },
    Title: { to: 'Heading', props: { copy: 'text.value' } },
  } };
  const doc = { root: 'r', state: { fields: { t: { value: 'x' } } }, elements: {
    r: { type: 'Stack', props: {}, children: ['h', 'b', 't', 'bound'] },
    h: { type: 'Heading', props: { variant: 'h3', defaultValue: 'Hello', placeHolderText: 'hint' } },
    b: { type: 'Button', props: { displayName: 'Go', href: '/x', target: '_self', style: 'loud' } },
    t: { type: 'Title', props: { copy: 'Old title' } },
    bound: { type: 'Heading', props: { defaultValue: { $state: '/fields/t' } } },
  } };
  const { doc: d, notes } = migrateDocument(doc, map);
  let bad = 0;
  const check = (label, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) bad++; };
  check('rename + wrap into a field object', d.elements.h.props.level === 'h3' && d.elements.h.props.text?.value === 'Hello');
  check('drop on purpose is reported', notes.some((n) => n.kind === 'dropped' && n.prop === 'placeHolderText'));
  check('compose several props into one link field', JSON.stringify(d.elements.b.props.link) === JSON.stringify({ value: { text: 'Go', href: '/x', target: '_self' } }));
  check('an unmapped value is reported, the default fills in', notes.some((n) => n.kind === 'unmapped-value' && n.value === 'loud') && d.elements.b.props.variant === 'primary');
  check('atom rename', d.elements.t.type === 'Heading' && d.elements.t.props.text?.value === 'Old title');
  check('a binding moves to the whole prop and is flagged', d.elements.bound.props.text?.$state === '/fields/t' && notes.some((n) => n.kind === 'binding-check'));
  check('atoms without a rule are untouched', d.elements.r.type === 'Stack' && d.elements.r.children.length === 4);
  const nested = migrateDocument({ root: 'r', elements: { r: { type: 'Stack', props: {}, children: ['b'] }, b: { type: 'Button', props: {}, children: ['p'] }, p: { type: 'Paragraph', props: {} } } }, { atoms: { Button: { props: {}, children: 'hoist' } } });
  check('children of a slotless atom are hoisted after it', JSON.stringify(nested.doc.elements.r.children) === '["b","p"]' && nested.doc.elements.b.children.length === 0);
  const sub = migrateDocument({ root: 'h', elements: { h: { type: 'Heading', props: { defaultValue: { $state: '/fields/Title/value' } } } } }, map);
  check('a binding to /value moves to the field itself', sub.doc.elements.h.props.text?.$state === '/fields/Title');
  check('the input is not mutated', doc.elements.h.props.variant === 'h3' && doc.elements.h.type === 'Heading' && !('level' in doc.elements.h.props));
  console.log(bad ? `${bad} self-test failure(s)` : 'self-test passed');
  return bad ? 1 : 0;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) return selfTest();
  const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const mapFile = opt('--map');
  const outDir = opt('--out');
  if (!mapFile || !outDir) { console.error('--map <file> and --out <dir> are required'); return 2; }
  let map;
  try { map = JSON.parse(fs.readFileSync(mapFile, 'utf8')); } catch (e) { console.error(`--map: ${e.message}`); return 2; }
  const docs = [];
  args.forEach((a, i) => { if (args[i - 1] === '--doc') docs.push([a, null]); });
  const store = opt('--docs-json');
  if (store) for (const [ref, d] of Object.entries(JSON.parse(fs.readFileSync(store, 'utf8')))) docs.push([ref, d]);
  if (!docs.length) { console.error('no documents: pass --doc or --docs-json'); return 2; }
  fs.mkdirSync(outDir, { recursive: true });
  const report = [];
  for (const [ref, inline] of docs) {
    let doc = inline;
    try { if (!doc) doc = /^https?:/.test(ref) ? await (await fetch(ref)).json() : JSON.parse(fs.readFileSync(ref, 'utf8')); }
    catch (e) { report.push({ doc: ref, error: e.message }); continue; }
    const { doc: migrated, notes } = migrateDocument(doc, map);
    const file = path.join(outDir, `${ref.replace(/^https?:\/\/[^/]+\//, '').replace(/\.json$/i, '').replace(/[^\w.-]+/g, '_')}.json`);
    fs.writeFileSync(file, JSON.stringify(migrated, null, 2));
    report.push({ doc: ref, file, notes });
  }
  fs.writeFileSync(path.join(outDir, 'migration-report.json'), JSON.stringify(report, null, 2));
  let problems = 0;
  for (const r of report) {
    const dropped = r.notes?.filter((n) => n.kind === 'dropped').length ?? 0;
    const unplaced = r.notes?.filter((n) => n.kind === 'unmapped-value' || n.kind === 'kept-unmapped' || n.kind === 'unmapped-atom').length ?? 0;
    const checks = r.notes?.filter((n) => n.kind === 'binding-check').length ?? 0;
    if (r.error || unplaced) problems++;
    console.log(`${r.error ? '✗' : unplaced ? '!' : '✓'} ${r.doc}: ${r.error ?? `${dropped} dropped, ${unplaced} not placed, ${checks} bindings to check`}`);
  }
  console.log(`report: ${path.join(outDir, 'migration-report.json')}`);
  return problems || report.some((r) => r.notes?.some((n) => n.kind === 'dropped')) ? 1 : 0;
}

process.exit(await main());
