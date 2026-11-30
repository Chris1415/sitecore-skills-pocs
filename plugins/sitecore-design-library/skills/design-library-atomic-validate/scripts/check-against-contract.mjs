#!/usr/bin/env node
// Checks low-code documents, and the examples in Markdown files, against an atom contract file
// (a check-atoms.mts --snapshot, such as design-library-atomic-reference/assets/reference-contract.json).
// Needs no head app: use it to plan a document before the atoms exist, or to keep skill examples honest.
//   node check-against-contract.mjs --contract <file> --doc <document.json> [--doc ...]
//   node check-against-contract.mjs --contract <file> --markdown <file.md|dir> [...]
//   node check-against-contract.mjs --self-test
// Markdown mode reads ```json blocks that hold "elements" (documents) and ```ts/tsx blocks (atom code):
// palette classes, dark: variants and unknown categories in atom code are faults, as in check-atoms.mts.
// A block preceded by <!-- example:skip reason --> is left out; the reason is required.
// Exit: 0 clean · 1 faults · 2 could not run.
import fs from 'node:fs';
import path from 'node:path';

const CATEGORIES = ['Typography', 'Media', 'Action', 'Layout', 'Form', 'Data'];
const PALETTE =
  /\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|divide|placeholder|shadow|accent|caret|decoration)-(?:zinc|slate|gray|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)(?:-\d{2,3})?\b/g;

const isBinding = (v) => v && typeof v === 'object' && !Array.isArray(v) && typeof v.$state === 'string';
const isItem = (v) => v && typeof v === 'object' && !Array.isArray(v) && (typeof v.$item === 'string' || '$index' in v);
const typeOf = (v) => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);

/** Pure: faults of one document against atom signatures ({ Atom: { slots, props: { p: { type, optional, field?, values? } } } }). */
export function contractFaults(doc, atoms) {
  const faults = [];
  const at = (o, p) => p.split('/').filter(Boolean).reduce((x, k) => x?.[k], o);
  const read = (p) => at(doc?.state, p);
  const elements = doc?.elements ?? {};
  // `repeat` renders an element's children once per item of a state array; inside, `$item` reads the current item.
  const parent = {};
  for (const [k, el] of Object.entries(elements)) for (const c of el.children ?? []) parent[c] = k;
  const repeatOf = (key) => {
    const seen = new Set([key]);
    for (let p = parent[key]; p && !seen.has(p); p = parent[p]) { if (elements[p]?.repeat) return p; seen.add(p); }
  };
  const sampleItem = (key, depth = 0) => {
    const r = repeatOf(key);
    if (!r || depth > 16) return undefined;
    const sp = elements[r].repeat.statePath;
    const list = typeof sp === 'string' ? read(sp) : sp && typeof sp.$item === 'string' ? at(sampleItem(r, depth + 1), sp.$item) : undefined;
    return Array.isArray(list) ? list[0] : undefined;
  };
  if (!elements[doc?.root]) faults.push(`root "${doc?.root}" is not an element`);
  for (const [key, el] of Object.entries(elements)) {
    const sig = atoms[el.type];
    if (!sig) { faults.push(`${key}: unknown atom "${el.type}"`); continue; }
    if (sig.legacy) faults.push(`${key} (${el.type}): atom is legacy; use its replacement`);
    if (el.repeat) {
      const sp = el.repeat.statePath;
      if (!(el.children ?? []).length) faults.push(`${key} (${el.type}): has "repeat" but no child to repeat`);
      if (sp && typeof sp === 'object' && !repeatOf(key)) faults.push(`${key} (${el.type}): repeat.statePath uses $item outside another repeat`);
      if (doc.state && typeof sp === 'string' && !Array.isArray(read(sp))) faults.push(`${key} (${el.type}): repeat.statePath ${sp} is not an array in state`);
    }
    const props = el.props ?? {};
    for (const [name, v] of Object.entries(props)) {
      const p = sig.props[name];
      if (!p) { faults.push(`${key} (${el.type}): unknown prop "${name}"`); continue; }
      if (name === 'className') faults.push(`${key} (${el.type}): className blanks the Design Studio canvas; use the atom's props`);
      if (isBinding(v)) {
        if (doc.state && read(v.$state) === undefined) faults.push(`${key} (${el.type}): ${v.$state} has no value in state`);
        continue;
      }
      if (isItem(v)) {
        if (!repeatOf(key)) faults.push(`${key} (${el.type}): ${name} reads $item/$index outside a repeat`);
        const item = sampleItem(key);
        if (item !== undefined && typeof v.$item === 'string' && v.$item !== '' && at(item, v.$item) === undefined) faults.push(`${key} (${el.type}): $item ${v.$item} has no value in the first repeated item`);
        continue;
      }
      if (p.field) { faults.push(`${key} (${el.type}): ${name} is a ${p.field} field; bind it with {"$state": "/fields/<Field>"}`); continue; }
      if (p.values && !p.values.includes(v)) faults.push(`${key} (${el.type}): ${name} "${v}" is not one of ${p.values.join(' | ')}`);
      else if (!p.values && p.type !== 'unknown' && typeOf(v) !== p.type) faults.push(`${key} (${el.type}): ${name} is ${typeOf(v)}, expected ${p.type}`);
    }
    for (const [name, p] of Object.entries(sig.props)) if (!p.optional && !(name in props)) faults.push(`${key} (${el.type}): required prop "${name}" missing`);
    if ((el.children ?? []).length && !(sig.slots ?? []).length) faults.push(`${key} (${el.type}): has children but the atom has no slot`);
    for (const child of el.children ?? []) if (!doc.elements[child]) faults.push(`${key}: child "${child}" does not exist`);
  }
  return faults;
}

/** Pure: faults in atom source shown in a code example. */
export function codeFaults(src) {
  const faults = [];
  for (const m of src.match(PALETTE) ?? []) faults.push(`palette class "${m}": use a token (C2)`);
  for (const m of src.match(/\bdark:[\w-[\]/:()]+/g) ?? []) faults.push(`"${m}": dark: follows the viewer's OS, not the page (C3)`);
  for (const m of src.matchAll(/Category:\s*([A-Za-z]+)/g)) if (!CATEGORIES.includes(m[1])) faults.push(`category "${m[1]}" is not one of ${CATEGORIES.join(', ')} (A3)`);
  for (const m of src.matchAll(/description:\s*["'`]([A-Za-z]+):/g)) if (m[1] !== 'Category' && !CATEGORIES.includes(m[1])) faults.push(`description starts with "${m[1]}:", not a category (A3)`);
  return faults;
}

/** Pure: the checkable code blocks of a Markdown text. */
export function blocksOf(md) {
  const out = [];
  const re = /(<!--\s*example:skip([^>]*)-->\s*\n)?```(\w*)\n([\s\S]*?)```/g;
  for (const m of md.matchAll(re)) {
    const line = md.slice(0, m.index).split('\n').length + (m[1] ? 1 : 0);
    if (m[1]) { out.push({ line, kind: 'skip', reason: m[2].trim() }); continue; }
    if (m[3] === 'json' && /"elements"\s*:/.test(m[4])) out.push({ line, kind: 'doc', text: m[4] });
    else if (/^(ts|tsx)$/.test(m[3])) out.push({ line, kind: 'code', text: m[4] });
  }
  return out;
}

export function checkMarkdown(md, atoms) {
  const res = [];
  for (const b of blocksOf(md)) {
    if (b.kind === 'skip') { if (!b.reason) res.push({ line: b.line, faults: ['example:skip needs a reason'] }); continue; }
    if (b.kind === 'code') { const f = codeFaults(b.text); if (f.length) res.push({ line: b.line, faults: f }); continue; }
    let doc;
    try { doc = JSON.parse(b.text); } catch (err) { res.push({ line: b.line, faults: [`not valid JSON: ${err.message}`] }); continue; }
    const f = contractFaults(doc, atoms);
    if (f.length) res.push({ line: b.line, faults: f });
  }
  return res;
}

function selfTest() {
  let bad = 0;
  const check = (label, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) bad++; };
  const atoms = {
    Heading: { slots: [], props: { text: { type: 'object', optional: false, field: 'Text' }, level: { type: 'enum', optional: true, values: ['h2', 'h3'] }, className: { type: 'string', optional: true } } },
    Stack: { slots: ['default'], props: { gap: { type: 'enum', optional: true, values: ['sm', 'md'] }, wrap: { type: 'boolean', optional: true } } },
    Old: { legacy: true, slots: [], props: {} },
  };
  const good = { root: 's', elements: { s: { type: 'Stack', props: { gap: 'md', wrap: false }, children: ['h'] }, h: { type: 'Heading', props: { text: { $state: '/fields/Title' }, level: 'h2' }, children: [] } }, state: { fields: { Title: { value: 'Hi' } } } };
  check('a valid document passes', contractFaults(good, atoms).length === 0);
  const mut = (fn) => { const d = structuredClone(good); fn(d); return contractFaults(d, atoms); };
  const cases = [
    ['unknown atom', (d) => { d.elements.h.type = 'Hero'; }, /unknown atom/],
    ['legacy atom', (d) => { d.elements.h.type = 'Old'; d.elements.h.props = {}; }, /legacy/],
    ['unknown prop', (d) => { d.elements.h.props.colour = 'red'; }, /unknown prop/],
    ['enum value outside the set', (d) => { d.elements.h.props.level = 'h1'; }, /not one of/],
    ['wrong literal type', (d) => { d.elements.s.props.wrap = 'yes'; }, /expected boolean/],
    ['field given a literal', (d) => { d.elements.h.props.text = { value: 'Hi' }; }, /bind it/],
    ['required prop missing', (d) => { delete d.elements.h.props.text; }, /required prop/],
    ['binding without state', (d) => { d.elements.h.props.text = { $state: '/fields/Nope' }; }, /no value in state/],
    ['className', (d) => { d.elements.h.props.className = 'mt-4'; }, /className/],
    ['children without a slot', (d) => { d.elements.h.children = ['s']; }, /no slot/],
    ['missing child', (d) => { d.elements.s.children.push('gone'); }, /does not exist/],
    ['bad root', (d) => { d.root = 'x'; }, /root/],
  ];
  for (const [label, fn, re] of cases) check(`${label} is a fault`, mut(fn).some((f) => re.test(f)));
  const list = { root: 's', elements: { s: { type: 'Stack', props: {}, repeat: { statePath: '/fields/Cards', key: 'id' }, children: ['h'] }, h: { type: 'Heading', props: { text: { $item: 'fields/Title' } }, children: [] } }, state: { fields: { Cards: [{ id: 'a', fields: { Title: { value: 'A' } } }] } } };
  check('a repeat with $item rows passes', contractFaults(list, atoms).length === 0);
  const lmut = (fn) => { const d = structuredClone(list); fn(d); return contractFaults(d, atoms); };
  const listCases = [
    ['$item outside a repeat', (d) => { delete d.elements.s.repeat; }, /outside a repeat/],
    ['$item path missing in the item', (d) => { d.elements.h.props.text = { $item: 'fields/Titel' }; }, /first repeated item/],
    ['repeat over a non-array', (d) => { d.state.fields.Cards = { value: 'x' }; }, /not an array/],
    ['repeat without a child', (d) => { d.elements.s.children = []; d.elements.h = { type: 'Stack', props: {}, children: [] }; }, /no child to repeat/],
    ['nested $item statePath outside a repeat', (d) => { d.elements.s.repeat.statePath = { $item: 'fields/x' }; }, /outside another repeat/],
  ];
  for (const [label, fn, re] of listCases) check(`${label} is a fault`, lmut(fn).some((f) => re.test(f)));
  const noState = structuredClone(good); delete noState.state;
  check('a document without state skips the binding values', contractFaults(noState, atoms).length === 0);
  check('palette class is a code fault', codeFaults('const T = { info: "bg-sky-50" };').length === 1);
  check('dark: is a code fault', codeFaults('"dark:bg-black/20"').some((f) => /dark:/.test(f)));
  check('unknown category is a code fault', codeFaults('description: "Category: Content. x"').length === 1);
  check('a description led by a non-category is a code fault', codeFaults('description: "Content: x"').length === 1);
  check('a description led by a category passes', codeFaults('description:\n  "Typography: x"').length === 0);
  check('token classes pass', codeFaults('"bg-[var(--ds-color-surface)] text-[color:var(--ds-color-text)]" description: "Category: Action."').length === 0);
  const md = 'x\n```json\n' + JSON.stringify({ ...good, root: 'x' }) + '\n```\n<!-- example:skip shows a broken document on purpose -->\n```json\n{"elements":{}}\n```\n```tsx\nconst c = "text-red-600";\n```\n';
  const r = checkMarkdown(md, atoms);
  check('markdown: a bad document and bad code are reported, a skipped block is not', r.length === 2 && r[0].line === 2);
  check('markdown: a skip without a reason is a fault', checkMarkdown('<!-- example:skip -->\n```json\n{}\n```', atoms).length === 1);
  console.log(bad ? `${bad} self-test check(s) failed` : 'self-test passed');
  return bad ? 1 : 0;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) return selfTest();
  const many = (n) => args.flatMap((a, i) => (args[i - 1] === n ? [a] : []));
  const contractFile = many('--contract')[0];
  if (!contractFile) { console.error('usage: check-against-contract.mjs --contract <file> (--doc <file> | --markdown <file|dir>)...'); return 2; }
  let atoms;
  try { atoms = JSON.parse(fs.readFileSync(contractFile, 'utf8')).atoms; if (!atoms) throw new Error('no "atoms" key'); }
  catch (err) { console.error(`${contractFile}: ${err.message}`); return 2; }
  let faults = 0;
  for (const f of many('--doc')) {
    let doc;
    try { doc = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (err) { console.error(`${f}: ${err.message}`); return 2; }
    const r = contractFaults(doc, atoms);
    console.log(`${f}: ${r.length ? `${r.length} fault(s)` : 'valid'}${doc.state ? '' : ' (no sample state: binding values not checked)'}`);
    r.forEach((x) => console.log(`  ✗ ${x}`));
    faults += r.length;
  }
  const walk = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap((n) => walk(path.join(p, n))) : p.endsWith('.md') ? [p] : []);
  for (const f of many('--markdown').flatMap(walk)) {
    for (const r of checkMarkdown(fs.readFileSync(f, 'utf8'), atoms)) {
      console.log(`${f}:${r.line}`);
      r.faults.forEach((x) => console.log(`  ✗ ${x}`));
      faults += r.faults.length;
    }
  }
  console.log(faults ? `${faults} fault(s)` : 'clean');
  return faults ? 1 : 0;
}

process.exit(main());
