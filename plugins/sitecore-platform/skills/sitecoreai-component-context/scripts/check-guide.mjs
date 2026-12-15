#!/usr/bin/env node
// Checks a generated component guide (a skill folder: SKILL.md + references/) before it is reviewed
// or uploaded. Read-only.
//
//   node check-guide.mjs <guide dir> [--target agentic-studio|claude] [--inventory inventory.json --site <site path>]
//                        [--max-ref-kb 12] [--max-body-kb 20] [--json]
//
// Without --inventory only the guide's shape is checked: coverage, site scope, variants and field names are not,
// and the run says so (G040).
//
// Exit: 0 no error (warnings may print) · 1 at least one error · 2 bad usage, an unreadable inventory or nothing to check.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes(k);
const usage = 'usage: check-guide.mjs <guide dir> [--target agentic-studio|claude] [--inventory <file> [--site <path>]] [--max-ref-kb N] [--max-body-kb N] [--json]';
const VALUED = new Set(['--target', '--inventory', '--site', '--max-ref-kb', '--max-body-kb']);
if (flag('--help') || flag('-h')) { console.log(usage); process.exit(0); }
for (const k of VALUED) {
  const i = args.indexOf(k);
  if (i >= 0 && (args[i + 1] === undefined || args[i + 1].startsWith('--'))) { console.error(`${k} needs a value\n${usage}`); process.exit(2); }
}
const dirArg = args.find((a, i) => !a.startsWith('-') && !(i > 0 && VALUED.has(args[i - 1])));
if (!dirArg) { console.error(usage); process.exit(2); }
const dir = resolve(dirArg);
const target = opt('--target', 'agentic-studio');
if (!['agentic-studio', 'claude'].includes(target)) { console.error(usage); process.exit(2); }
const maxRef = Number(opt('--max-ref-kb', 12)) * 1024;
const maxBody = Number(opt('--max-body-kb', 20)) * 1024;
if (!(maxRef > 0) || !(maxBody > 0)) { console.error(`--max-ref-kb and --max-body-kb take a positive number\n${usage}`); process.exit(2); }

const findings = [];
const err = (file, rule, msg) => findings.push({ level: 'error', file, rule, msg });
const warn = (file, rule, msg) => findings.push({ level: 'warn', file, rule, msg });

const skillFile = join(dir, 'SKILL.md');
if (!existsSync(skillFile)) { console.error(`no SKILL.md in ${dir}`); process.exit(2); }
const body = readFileSync(skillFile, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
const hasFrontmatter = body.startsWith('---\n');

// ── SKILL.md ─────────────────────────────────────────────────────────────────
if (target === 'claude' && !hasFrontmatter) err('SKILL.md', 'G001', 'a Claude skill needs YAML frontmatter with name and description');
if (target === 'agentic-studio' && hasFrontmatter) warn('SKILL.md', 'G002', 'frontmatter is uploaded as text in Agentic Studio: strip it from the uploaded body');
const text = hasFrontmatter ? body.replace(/^---\n[\s\S]*?\n---\n/, '') : body;
if (!/^# \S/m.test(text)) err('SKILL.md', 'G003', 'no H1 title');
for (const sec of ['When to use', 'Procedure', 'Quality checks', 'Component index']) {
  if (!new RegExp(`^## ${sec}\\b`, 'mi').test(text)) err('SKILL.md', 'G004', `missing section "## ${sec}"`);
}
if (!/extracted|generated on/i.test(text)) warn('SKILL.md', 'G005', 'no generation date: a reader cannot tell how stale it is');
if (Buffer.byteLength(body) > maxBody) warn('SKILL.md', 'G006', `body is ${(Buffer.byteLength(body) / 1024).toFixed(1)} KB (> ${maxBody / 1024}): move lookup into references`);

// index rows: | `references/x.md` | Component | Job | Variants |
// only table rows under "## Component index" count: a mention in prose does not make the agent open a file
// a section's body: the heading may carry more text ("## Variants (2)"), and the section may be the last one
const sectionOf = (src, name) => src.match(new RegExp(`^## ${name}\\b[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'mi'))?.[1] ?? '';
const indexSection = sectionOf(text, 'Component index');
const indexRefs = indexSection.split('\n').filter((l) => /^\|/.test(l)).flatMap((l) => [...l.matchAll(/`(references\/[^`]+\.md)`/g)].map((m) => m[1]));
const indexed = new Set(indexRefs);
if (!indexed.size) err('SKILL.md', 'G007', 'the component index names no reference file');

// ── references ───────────────────────────────────────────────────────────────
const refDir = join(dir, 'references');
const refFiles = existsSync(refDir) ? readdirSync(refDir).filter((f) => statSync(join(refDir, f)).isFile()) : [];
for (const f of refFiles) if (!f.endsWith('.md')) err(`references/${f}`, 'G010', 'reference files are Markdown only: keep images in screens/, never in references/');
for (const r of indexed) if (!existsSync(join(dir, r))) err('SKILL.md', 'G011', `index names ${r}, which does not exist`);
for (const f of refFiles.filter((x) => x.endsWith('.md'))) if (!indexed.has(`references/${f}`)) err(`references/${f}`, 'G012', 'reference is not in the component index: the agent will never open it');

const STRUCTURE = '_site-structure.md';
if (!refFiles.includes(STRUCTURE)) err('references', 'G013', `no references/${STRUCTURE}: page stories and placement are the first thing an agent reads`);

const COMPONENT_SECTIONS = ['Use when', 'Do not use when', 'Placement', 'Fields', 'Variants', 'Rendering parameters', 'Look and feel', 'Gotchas'];
const STRUCTURE_SECTIONS = ['Page template', 'Placeholders', 'Typical page stories'];
const components = new Map(); // componentName -> file
const variantsNamed = new Map(); // componentName -> [variant names from its Variants table]
const fieldsNamed = new Map(); // componentName -> [field names from its Fields table]
// the first column of every body row of the tables in a section; a table's header is the row above its |---| line
const isSep = (l) => /^\|[\s:|-]+\|?\s*$/.test(l ?? '');
const firstColumn = (sec) => {
  const lines = sec.split('\n');
  return lines.filter((l, i) => /^\|/.test(l) && !isSep(l) && !isSep(lines[i + 1]))
    .map((l) => l.split('|')[1].trim().replace(/[*`]/g, '').replace(/\s*\(.*\)\s*$/, '')).filter(Boolean);
};
// markers in the body count too: an unverified claim in the procedure misleads the agent as much as one in a reference
let unverified = (body.match(/\bunverified\b/gi) ?? []).length;
for (const f of refFiles.filter((x) => x.endsWith('.md'))) {
  const rel = `references/${f}`;
  const src = readFileSync(join(refDir, f), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const h1 = src.match(/^# (.+)$/m);
  if (!h1) err(rel, 'G020', 'no H1 title (Agentic Studio uses it as the reference title)');
  if (!/^\*\*Summary:\*\*\s+\S/m.test(src)) err(rel, 'G021', 'no "**Summary:**" line (Agentic Studio uses it as the reference summary)');
  if (!/^_Source: .+ · extracted \d{4}-\d{2}-\d{2}_\s*$/m.test(src)) err(rel, 'G022', 'no closing "_Source: … · extracted YYYY-MM-DD_" line: every reference names its evidence and date');
  if (Buffer.byteLength(src) > maxRef) warn(rel, 'G023', `${(Buffer.byteLength(src) / 1024).toFixed(1)} KB (> ${maxRef / 1024}): split it or cut repetition`);
  unverified += (src.match(/\bunverified\b/gi) ?? []).length;
  const sections = f === STRUCTURE ? STRUCTURE_SECTIONS : COMPONENT_SECTIONS;
  for (const s of sections) {
    if (!new RegExp(`^## ${s}\\b`, 'mi').test(src)) err(rel, 'G024', `missing section "## ${s}"`);
    // the closing _Source:_ line belongs to the file, not to its last section
    else if (!sectionOf(src, s).replace(/^_Source: .*_\s*$/m, '').trim()) err(rel, 'G039', `section "## ${s}" is empty: write the content, or "None" with the reason`);
  }
  if (f !== STRUCTURE) {
    const comp = h1?.[1].match(/\(`([^`]+)`[^)]*\)\s*$/)?.[1];
    if (!comp) err(rel, 'G025', 'H1 must end with the component name in backticks: "# Display Name (`componentName`)", optionally followed by more text inside the brackets');
    else if (components.has(comp)) err(rel, 'G038', `\`${comp}\` already has a reference (${components.get(comp)}): one reference per component`);
    else components.set(comp, rel);
    const dont = sectionOf(src, 'Do not use when');
    for (const line of dont.split('\n').filter((l) => /^- /.test(l))) {
      if (!/→|use `/.test(line)) warn(rel, 'G026', `"Do not use when" line names no alternative: end it with "→ use \`Other\` instead", or "→ no alternative: <what to do>" when the right move is to leave the component out: ${line.slice(0, 80)}`);
    }
    // the screenshot line is always there: it names the file, or says why there is none
    const shot = src.match(/^\*\*Screenshot:\*\*\s*(.*)$/m);
    if (!shot) warn(rel, 'G029', 'no "**Screenshot:**" line: name the file, or write "**Screenshot:** none taken (<why>)"');
    else for (const m of shot[1].matchAll(/`(screens\/[^`]+)`/g)) if (!existsSync(join(dir, m[1]))) warn(rel, 'G035', `names ${m[1]}, which is not in the guide folder`);
    // publishing, caching and redeploy behaviour changes with later decisions: such a line cites the one it rests on
    for (const line of src.split('\n').filter((l) => !/^_Source:/.test(l) && /\b(redeploy\w*|revalidat\w*|cache\w*|cacheLife)\b/i.test(l))) {
      if (!/ADR-\d+|\(#[\w-]+\)|#[a-z0-9][\w-]*\b|\(unverified\)/i.test(line)) warn(rel, 'G034', `publishing or caching claim cites no decision (an ADR or a decision-note anchor), or is not marked (unverified): ${line.slice(0, 80)}`);
    }
    const fields = sectionOf(src, 'Fields');
    if (/\|/.test(fields) && !/Example/i.test(fields)) warn(rel, 'G027', 'fields table has no Example column: real example content is what makes length guidance concrete');
    if (comp && components.get(comp) === rel) fieldsNamed.set(comp, firstColumn(fields));
    const vnames = firstColumn(sectionOf(src, 'Variants'));
    if (comp && components.get(comp) === rel) variantsNamed.set(comp, vnames);
  }
}

// alternatives named in backticks that are not in the guide
for (const [comp, rel] of components) {
  const src = readFileSync(join(dir, rel), 'utf8');
  for (const m of src.matchAll(/use `([A-Za-z_][\w]*)`/g)) {
    if (!components.has(m[1])) warn(rel, 'G028', `points to \`${m[1]}\`, which has no reference in this guide`);
  }
  void comp;
}

// ── coverage against the inventory (optional) ────────────────────────────────
const invFile = opt('--inventory');
if (!invFile) {
  warn('guide', 'G040', 'no --inventory: only the shape was checked. Offered components without a reference, components of another site, variants and field names were NOT checked');
} else {
  let inv;
  try { inv = JSON.parse(readFileSync(invFile, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { console.error(`cannot read the inventory ${invFile}: ${e.message}`); process.exit(2); }
  if (!Array.isArray(inv?.renderings) || !Array.isArray(inv?.sites)) { console.error(`${invFile} is not an inventory written by inventory.mjs (no renderings or sites)`); process.exit(2); }
  const sitePath = opt('--site')?.replace(/\/+$/, '');
  if (!sitePath && inv.sites.length > 1) { console.error(`the inventory holds ${inv.sites.length} sites: name one with --site`); process.exit(2); }
  const site = sitePath ? inv.sites.find((s) => s.root.toLowerCase() === sitePath.toLowerCase()) : inv.sites[0];
  if (!site) { console.error(`site not in inventory: ${sitePath ?? '(the inventory holds no site)'}`); process.exit(2); }
  // Renderings are joined on their id: two renderings of one collection can share an item name. An inventory
  // written before ids were listed is joined on the name, and that is said.
  const byId = new Map(inv.renderings.map((r) => [r.id, r]));
  const byName = new Map(inv.renderings.map((r) => [r.name, r]));
  let joinedByName = false;
  const offered = new Set();
  for (const g of site.availableRenderings ?? []) {
    if (g.renderingIds) { for (const id of g.renderingIds) if (byId.has(id)) offered.add(byId.get(id).componentName); }
    else { joinedByName = true; for (const n of g.renderings) if (byName.has(n)) offered.add(byName.get(n).componentName); }
  }
  const placed = (r) => (r.renderingId ? byId.get(r.renderingId) : byName.get(r.rendering));
  for (const p of site.partialDesigns ?? []) for (const r of p.renderings) if (placed(r)) offered.add(placed(r).componentName);
  if (joinedByName) warn('inventory', 'G041', 'the inventory lists Available Renderings by name only (written by an older inventory.mjs): two renderings with one name cannot be told apart. Re-run the inventory');
  for (const c of offered) if (!components.has(c)) err('references', 'G030', `\`${c}\` is offered on the site (Available Renderings or a partial design) and has no reference`);
  const known = new Set(inv.renderings.map((r) => r.componentName));
  // on this site = offered (Available Renderings, partial designs) or placed on one of its real pages
  const onSite = new Set(offered);
  // the renderings themselves, for the field check: two renderings can share a componentName
  const siteRenderings = new Set();
  for (const g of site.availableRenderings ?? []) {
    if (g.renderingIds) { for (const id of g.renderingIds) if (byId.has(id)) siteRenderings.add(byId.get(id)); }
    else for (const n of g.renderings) if (byName.has(n)) siteRenderings.add(byName.get(n));
  }
  for (const p of site.partialDesigns ?? []) for (const r of p.renderings) if (placed(r)) siteRenderings.add(placed(r));
  for (const p of site.pages ?? []) {
    if (p.scaffolding) continue;
    for (const lay of Object.values(p.layouts ?? {})) for (const r of lay.renderings) if (placed(r)) { onSite.add(placed(r).componentName); siteRenderings.add(placed(r)); }
    for (const r of p.designRenderings ?? []) if (placed(r)) { onSite.add(placed(r).componentName); siteRenderings.add(placed(r)); }
  }
  for (const [c, rel] of components) {
    if (!known.has(c)) err(rel, 'G031', `\`${c}\` is not a rendering in the inventory: an invented or renamed component`);
    else if (!onSite.has(c)) err(rel, 'G033', `\`${c}\` is a rendering, but this site neither offers it nor places it on a page: it belongs to another site`);
  }
  // variant names must exist as Headless Variants of the component (Default is implicit), and a variant the
  // site has must be named: an agent cannot pick what the reference does not list
  const namesOf = (c) => new Set([c, ...inv.renderings.filter((r) => r.componentName === c).map((r) => r.name)].map((n) => n.toLowerCase()));
  for (const [c, names] of variantsNamed) {
    const hv = (site.headlessVariants ?? []).find((v) => namesOf(c).has(String(v.component).toLowerCase()));
    const real = new Set(['default', ...(hv?.variants ?? []).map((v) => v.name.toLowerCase())]);
    for (const n of names) if (!real.has(n.toLowerCase())) err(components.get(c), 'G032', `variant "${n}" is not a Headless Variant of \`${c}\` on this site`);
    const named = new Set(names.map((n) => n.toLowerCase()));
    for (const v of hv?.variants ?? []) {
      if (v.name.toLowerCase() !== 'default' && !named.has(v.name.toLowerCase())) warn(components.get(c), 'G036', `the site has the Headless Variant "${v.name}" of \`${c}\`, and the Variants table does not name it`);
    }
  }
  // Field names in the Fields table against the datasource template and its child rows. Checked only where the
  // inventory can answer: every template of the component on this site is serialized with all its base
  // templates, and a list component has real rows to read its row fields from.
  for (const [c, names] of fieldsNamed) {
    const tpls = [...siteRenderings].filter((x) => x.componentName === c).map((x) => x.datasourceTemplate).filter(Boolean);
    if (!tpls.length || tpls.some((t) => !t.fields || t.unresolvedBaseTemplates || (t.insertOptions && !t.childRows) || (t.childRows ?? []).some((row) => !row.fields))) continue;
    const real = new Set(tpls.flatMap((t) => [...t.fields.map((f) => f.name), ...(t.childRows ?? []).flatMap((row) => row.fields.map((f) => f.split(':')[0]))]).map((n) => n.toLowerCase()));
    for (const n of names) if (!real.has(n.toLowerCase())) warn(components.get(c), 'G037', `field "${n}" is not on the datasource template of \`${c}\` or its child rows in the inventory: a renamed or invented field, or one that comes from another item (the page, a linked item): then keep it and say so in its Guidance`);
  }
}

// ── report ───────────────────────────────────────────────────────────────────
const errors = findings.filter((f) => f.level === 'error');
if (flag('--json')) {
  console.log(JSON.stringify({ dir, target, components: components.size, references: refFiles.length, unverified, findings }, null, 2));
} else {
  for (const f of findings) console.log(`${f.level === 'error' ? 'ERROR' : 'warn '} ${f.rule} ${f.file}: ${f.msg}`);
  console.log(`${components.size} component reference(s), ${refFiles.length} reference file(s), ${unverified} "unverified" marker(s) to review; ${errors.length} error(s), ${findings.length - errors.length} warning(s).`);
}
process.exit(errors.length ? 1 : 0);
