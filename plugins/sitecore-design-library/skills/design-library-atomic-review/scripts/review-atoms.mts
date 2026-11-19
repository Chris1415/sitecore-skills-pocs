#!/usr/bin/env -S npx tsx
// Judges a project's atom SET against the reference set: coverage, same-name divergence, duplicates,
// component-sized or empty atoms, set size and category balance. Each finding carries a proposed change.
// Run from the head app folder:
//   npx tsx <skill>/scripts/review-atoms.mts --reference <design-library-atomic-reference>/assets/reference-contract.json
//   npx tsx <skill>/scripts/review-atoms.mts --self-test
// Options: --json · --strict (warnings fail too). Exit: 0 advisory findings only · 1 errors · 2 could not run.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export type Level = 'error' | 'warn' | 'info';
export type Finding = { atom: string; rule: string; level: Level; message: string; proposal: string };
export type PropSig = { type: string; optional: boolean; field?: string; values?: string[] };
export type AtomSig = { version?: string; legacy?: boolean; slots: string[]; props: Record<string, PropSig>; category?: string };

const CATEGORIES = ['Typography', 'Media', 'Action', 'Layout', 'Form', 'Data'];
const ESSENTIAL = ['Typography', 'Action', 'Layout', 'Media'];

// Same unwrap and signature as design-library-atomic-validate, kept here so the skill runs on its own.
function unwrap(schema: any): { inner: any; optional: boolean } {
  let s = schema;
  let optional = false;
  for (let i = 0; i < 6 && s; i++) {
    const t = s.def?.type ?? s._def?.typeName;
    if (['optional', 'default', 'ZodOptional', 'ZodDefault'].includes(t)) optional = true;
    if (['optional', 'default', 'nullable', 'ZodOptional', 'ZodDefault', 'ZodNullable'].includes(t)) s = s.def?.innerType ?? s._def?.innerType;
    else break;
  }
  return { inner: s, optional };
}
const typeOf = (s: any) => String(s?.def?.type ?? s?._def?.typeName ?? 'unknown').replace(/^Zod/, '').toLowerCase();
const fieldTypeOf = (schema: any): string | undefined => schema?.meta?.()?.meta?.fieldType ?? unwrap(schema).inner?.meta?.()?.meta?.fieldType;
export function signatureOf(def: any): AtomSig {
  const props: Record<string, PropSig> = {};
  for (const [name, schema] of Object.entries<any>(def?.props?.shape ?? {})) {
    const { inner, optional } = unwrap(schema);
    const sig: PropSig = { type: typeOf(inner), optional };
    const field = fieldTypeOf(schema);
    if (field) sig.field = field;
    const e = inner?.def?.entries ?? inner?._def?.values;
    if (e) sig.values = [...new Set(Object.values(e).map(String))].sort();
    props[name] = sig;
  }
  const category = new RegExp(`^(?:Category:\\s*)?(${CATEGORIES.join('|')})\\b`).exec(String(def?.description ?? ''))?.[1];
  return { version: def?.version, legacy: def?.legacy || undefined, slots: [...(def?.slots ?? [])].sort(), props, category };
}

const contentFields = (a: AtomSig) => Object.values(a.props).filter((p) => p.field).map((p) => p.field!).sort();
const freeContent = (a: AtomSig) => Object.entries(a.props).filter(([n, p]) => !p.field && p.type === 'string' && n !== 'className').map(([n]) => n);
const REFERENCE_CATEGORY: Record<string, string> = {
  Heading: 'Typography', Text: 'Typography', Paragraph: 'Typography', Date: 'Typography', Image: 'Media', Icon: 'Media', Video: 'Media',
  Button: 'Action', Link: 'Action', Stack: 'Layout', Container: 'Layout', 'Accordion item': 'Layout', Number: 'Form',
};

/** Pure: reviews a project's set against the reference set. */
export function reviewSet(project: Record<string, AtomSig>, reference: Record<string, AtomSig>): Finding[] {
  const out: Finding[] = [];
  const add = (atom: string, rule: string, level: Level, message: string, proposal: string) => out.push({ atom, rule, level, message, proposal });
  const names = Object.keys(project).filter((n) => !project[n].legacy);

  // R1 coverage: reference atoms the project lacks.
  for (const ref of Object.keys(reference)) {
    if (project[ref]) continue;
    if (reference[ref].legacy) continue; // a legacy reference atom is kept for old documents, not adopted

    const twin = names.find((n) => !reference[n] && contentFields(project[n]).join() === contentFields(reference[ref]).join() && contentFields(reference[ref]).length);
    if (twin) continue; // reported as R3 on the twin
    add(ref, 'R1', 'info', `the reference atom ${ref} is missing`, `adopt ${ref} from the reference set when a component needs it`);
  }
  // R2 same name, different contract: documents and agents built against the reference fail on it.
  for (const name of names) {
    const ref = reference[name];
    if (!ref) continue;
    const p = project[name];
    const missing = Object.keys(ref.props).filter((k) => !p.props[k]);
    const extra = Object.keys(p.props).filter((k) => !ref.props[k] && k !== 'className');
    const changed = Object.keys(ref.props).filter((k) => p.props[k] && ((p.props[k].field ?? p.props[k].type) !== (ref.props[k].field ?? ref.props[k].type)));
    const narrower = Object.keys(ref.props).filter((k) => p.props[k]?.values && ref.props[k].values?.some((v) => !p.props[k].values!.includes(v)));
    if (changed.length) add(name, 'R2', 'error', `same name as the reference atom, different prop types: ${changed.map((k) => `${k} ${p.props[k].field ?? p.props[k].type} (reference ${ref.props[k].field ?? ref.props[k].type})`).join(', ')}`, `migrate ${name} to the reference contract (design-library-atomic-migrate), or rename it so nothing assumes the reference`);
    const missingFields = missing.filter((k) => ref.props[k].field);
    if (missingFields.length) add(name, 'R2', 'warn', `content contract differs from the reference: lacks the field props ${missingFields.join(', ')}${missing.length > missingFields.length ? `, and ${missing.filter((k) => !ref.props[k].field).join(', ')}` : ''}`, `migrate ${name} and its documents to the reference contract (design-library-atomic-migrate)`);
    else if (missing.length) add(name, 'R2', 'warn', `behind the reference: lacks ${missing.join(', ')}`, `add ${missing.join(', ')} as optional props; existing documents keep working`);
    if (narrower.length) add(name, 'R2', 'warn', `allows fewer values than the reference for ${narrower.join(', ')}`, 'add the missing enum values (compatible)');
    if (extra.length) add(name, 'R2', 'info', `extends the reference with ${extra.join(', ')}`, 'keep it if the reason is written down; otherwise drop it');
  }
  // R3 duplicates: two atoms doing one job.
  for (const name of names.filter((n) => !reference[n])) {
    const fields = contentFields(project[name]).join();
    if (!fields) continue;
    const twin = Object.keys(reference).find((r) => contentFields(reference[r]).join() === fields);
    if (twin) add(name, 'R3', 'warn', `binds the same field types as the reference atom ${twin} (${fields})`, `use ${twin}, with its props for the look, and retire ${name} with legacy: true`);
    const sibling = names.find((o) => o < name && !reference[o] && contentFields(project[o]).join() === fields);
    if (sibling) add(name, 'R3', 'warn', `binds the same field types as ${sibling}`, `merge them into one atom with an enum for the difference`);
  }
  // R4 granularity: component-sized or empty atoms.
  for (const name of names) {
    const a = project[name];
    const fields = contentFields(a).length;
    if (new Set(contentFields(a)).size >= 3 || (a.slots.length && fields >= 2)) add(name, 'R4', 'warn', `${fields} field props${a.slots.length ? ' and a slot' : ''}: this is a component, not an atom`, 'rebuild it as a low-code component from smaller atoms (design-library-atomic-build)');
    if (!fields && !freeContent(a).length && !a.slots.length && Object.keys(a.props).filter((k) => k !== 'className').length <= 1) add(name, 'R4', 'warn', 'no content, no slot and at most one setting', 'fold it into another atom as an enum, or remove it');
    if (!contentFields(a).length && freeContent(a).length) add(name, 'R5', 'warn', `content comes from free text (${freeContent(a).join(', ')}), so authors cannot edit or translate it`, 'bind a Sitecore field schema instead (migrate the documents with design-library-atomic-migrate)');
  }
  // R6 set size, R7 category balance, R8 naming.
  if (names.length < 8) add('(set)', 'R6', 'warn', `${names.length} atoms: composers will fall back to className`, 'adopt the reference atoms the components need');
  if (names.length > 15) add('(set)', 'R6', 'warn', `${names.length} atoms: some have probably become components`, 'check the R4 findings and merge duplicates');
  const cats = new Set(names.map((n) => REFERENCE_CATEGORY[n] ?? project[n].category).filter(Boolean));
  for (const n of names) if (REFERENCE_CATEGORY[n] && project[n].category && project[n].category !== REFERENCE_CATEGORY[n]) add(n, 'R7', 'warn', `categorised ${project[n].category}, the reference says ${REFERENCE_CATEGORY[n]}`, `start the description with "${REFERENCE_CATEGORY[n]}:" so composers find it in the right group`);
  const uncategorised = names.filter((n) => !project[n].category);
  if (uncategorised.length) add('(set)', 'R7', 'info', `no category in the description: ${uncategorised.join(', ')}`, `start each description with one of ${CATEGORIES.join(', ')}`);
  for (const c of ESSENTIAL) if (!cats.has(c)) add('(set)', 'R7', 'warn', `no ${c} atom`, c === 'Layout' ? 'adopt Stack and Container, or every component is one flat column' : `adopt the reference ${c} atoms`);
  for (const n of names) if (!/^[A-Z][A-Za-z0-9]*$/.test(n)) add(n, 'R8', 'info', 'not PascalCase', 'rename while no document uses it');
  return out;
}

const app = process.cwd();
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const opt = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };

async function selfTest(): Promise<number> {
  const { z } = await import(pathToFileURL(path.join(app, 'node_modules', 'zod', 'index.js')).href).catch(() => import('zod'));
  const f = (type: string) => z.object({ value: z.string() }).meta({ meta: { fieldType: type } }).describe('Field.');
  const sig = (props: any, description = 'Typography: x.', slots: string[] = []) => signatureOf({ props: z.object(props), description, slots, version: '1.0.0' });
  const reference = {
    Heading: sig({ text: f('Text'), level: z.enum(['h1', 'h2']).optional() }),
    Paragraph: sig({ richText: f('RichText') }),
    Button: sig({ link: f('Link') }, 'Action: x.'),
    Image: sig({ image: f('Image') }, 'Media: x.'),
    Stack: sig({ gap: z.enum(['sm']).optional() }, 'Layout: x.', ['default']),
    Link: sig({ link: f('Link'), tone: z.enum(['a']).optional() }, 'Action: x.'),
    Date: sig({ date: f('Date'), format: z.enum(['short']).optional() }),
    Container: sig({ breakpoints: z.array(z.object({ gap: z.string().optional() })).optional() }, 'Layout: x.', ['default']),
  };
  const good = { ...reference };
  let bad = 0;
  const check = (label: string, ok: boolean) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) bad++; };
  const fires = (p: Record<string, AtomSig>, rule: string, level: Level, atom?: string) => reviewSet(p, reference).some((x) => x.rule === rule && x.level === level && (!atom || x.atom === atom));
  check('the reference set reviews clean (no warnings or errors)', !reviewSet(good, reference).some((x) => x.level !== 'info'));
  check('R1 info for a missing reference atom', fires({ ...good, Link: undefined as any } && Object.fromEntries(Object.entries(good).filter(([k]) => k !== 'Link')), 'R1', 'info', 'Link'));
  check('no R1 for a missing legacy reference atom', !reviewSet(Object.fromEntries(Object.entries(good).filter(([k]) => k !== 'Date')), { ...reference, Date: { ...reference.Date, legacy: true } }).some((x) => x.rule === 'R1' && x.atom === 'Date'));
  check('R2 error for same name, different field type', fires({ ...good, Heading: sig({ text: f('RichText') }) }, 'R2', 'error', 'Heading'));
  check('R2 warn for an atom behind the reference', fires({ ...good, Heading: sig({ text: f('Text') }) }, 'R2', 'warn', 'Heading'));
  check('R3 warn for a custom twin of a reference atom', fires({ ...good, Title: sig({ copy: f('RichText') }) }, 'R3', 'warn', 'Title'));
  check('R4 warn for a component-sized atom', fires({ ...good, Card: sig({ a: f('Text'), b: f('RichText'), c: f('Image'), d: f('Link') }) }, 'R4', 'warn', 'Card'));
  check('R5 warn for content in free text', fires({ ...good, Quote: sig({ quote: z.string().describe('Quote.') }) }, 'R5', 'warn', 'Quote'));
  check('R4 does not fire for an atom with one field and composer hints', !fires({ ...good, Button: sig({ link: f('Link'), accessibleName: f('Text'), hint: z.string().describe('Hint.') }, 'Action: x.') }, 'R4', 'warn', 'Button'));
  check('R7 warn for a reference atom in the wrong category', fires({ ...good, Button: sig({ link: f('Link') }, 'Media: x.') }, 'R7', 'warn', 'Button'));
  check('R6 warn for a set that is too small', fires({ Heading: good.Heading }, 'R6', 'warn'));
  check('R7 warn for a set without layout', fires(Object.fromEntries(Object.entries(good).filter(([k]) => k !== 'Stack' && k !== 'Container')), 'R7', 'warn'));
  console.log(bad ? `${bad} self-test failure(s)` : 'self-test passed');
  return bad ? 1 : 0;
}

async function main(): Promise<number> {
  if (flag('--self-test')) return selfTest();
  const refFile = opt('--reference');
  if (!refFile || !fs.existsSync(refFile)) { console.error('--reference <reference-contract.json> is required'); return 2; }
  let components: Record<string, any>;
  try {
    const { catalog } = await import(pathToFileURL(path.join(app, 'src', 'atoms', 'catalog.ts')).href);
    components = catalog?.data?.components ?? catalog?.components;
    if (!components) throw new Error('src/atoms/catalog.ts exports no components');
  } catch (err) {
    console.error(`Run this from the head app folder. ${(err as Error).message}`);
    return 2;
  }
  const reference: Record<string, AtomSig> = JSON.parse(fs.readFileSync(refFile, 'utf8')).atoms;
  const project = Object.fromEntries(Object.entries(components).map(([k, d]) => [k, signatureOf(d)]));
  const findings = reviewSet(project, reference);
  if (flag('--json')) console.log(JSON.stringify({ atoms: Object.keys(project), findings }, null, 2));
  else {
    console.log(`${Object.keys(project).length} atoms reviewed against ${Object.keys(reference).length} reference atoms`);
    const order = { error: 0, warn: 1, info: 2 };
    for (const x of [...findings].sort((a, b) => order[a.level] - order[b.level] || a.rule.localeCompare(b.rule)))
      console.log(`${x.level === 'error' ? '✗' : x.level === 'warn' ? '!' : 'i'} ${x.rule} ${x.atom}: ${x.message}\n    → ${x.proposal}`);
    const n = (l: Level) => findings.filter((x) => x.level === l).length;
    console.log(findings.length ? `${n('error')} error(s), ${n('warn')} warning(s), ${n('info')} note(s)` : 'no findings: the set matches the reference');
  }
  const errors = findings.filter((f) => f.level === 'error').length;
  const warns = findings.filter((f) => f.level === 'warn').length;
  return errors || (flag('--strict') && warns) ? 1 : 0;
}

process.exit(await main());
