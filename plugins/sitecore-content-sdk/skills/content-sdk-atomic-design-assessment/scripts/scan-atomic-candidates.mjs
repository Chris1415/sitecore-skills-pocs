#!/usr/bin/env node
// Read-only inventory of a Content SDK head app's src/components/** → atomic-design candidates.
// Usage: node scan-atomic-candidates.mjs --app <head-app-dir> [--json <out.json>] [--md] [--plan <atomic-plan.json>]
// --plan writes the hand-off between the analyse and build phases: per component a verdict with the limit ids of
// design-library-atomic-reference, the reference atoms it needs, and an atom backlog. It starts unapproved.
// Limits: regex heuristics, not a TS parse. Comments are stripped line-preserving; strings are not, so a
// signal word inside a string literal can still match. Local imports (lib/*, components/*, @/*, ./x) are
// followed ONE level, and for named imports only the imported declarations are read, so logic hidden two
// modules deep is invisible. Verdicts are a triage aid for a human
// read, never a migration decision. Exit 0, or exit 2 when --app is not a head app or --json has no path or cannot be written.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
// A value that starts with -- is the next flag, not this flag's value.
const opt = (k) => { const i = args.indexOf(k); const v = i >= 0 ? args[i + 1] : undefined; return v && !v.startsWith('--') ? v : undefined; };
const appDir = opt('--app');
const jsonOut = opt('--json');
const asMd = args.includes('--md');
const planOut = opt('--plan');

for (const [flag, val] of [['--json', jsonOut], ['--plan', planOut]]) if (args.includes(flag) && !val) {
  console.error(`scan-atomic-candidates: ${flag} needs a file path`);
  process.exit(2);
}
if (!appDir || !fs.existsSync(path.join(appDir, 'src', 'components'))) {
  console.error(`scan-atomic-candidates: --app must point at a head app with src/components (got ${appDir ?? 'nothing'})`);
  process.exit(2);
}
const SRC = path.join(appDir, 'src');
const COMPONENTS = path.join(SRC, 'components');

// ---------- file discovery ----------
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return e.name === 'node_modules' ? [] : walk(p);
  return [p];
});
const rel = (p) => path.relative(COMPONENTS, p).split(path.sep).join('/');
const all = walk(COMPONENTS).filter((p) => /\.(tsx|jsx)$/.test(p));
const isSkipped = (r) => /\.(test|spec|stories)\.(tsx|jsx)$/.test(r) || /(^|\/)(__tests__|__mocks__)\//.test(r);
// A file is a rendering only if the app's own componentMap would register it: honor its exclude globs.
const cliConfig = ['sitecore.cli.config.ts', 'sitecore.cli.config.js'].map((f) => path.join(appDir, f)).find((f) => fs.existsSync(f));
const excludeGlobs = (() => {
  if (!cliConfig) return [];
  const m = fs.readFileSync(cliConfig, 'utf8').replace(/\/\/[^\n]*/g, '').match(/componentMap\s*:\s*\{[\s\S]*?exclude\s*:\s*\[([\s\S]*?)\]/);
  return m ? [...m[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map((x) => x[1]) : [];
})();
const globToRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*').replace(/\u0000/g, '(.*/)?') + '$');
const excludeRes = excludeGlobs.map(globToRe);
const zoneOf = (r) =>
  /^atoms\//.test(r) ? 'atoms' : /^content-sdk\//.test(r) ? 'sdk-plumbing' : /^ui\//.test(r) ? 'primitives'
    : excludeRes.some((re) => re.test(`src/components/${r}`)) ? 'excluded-by-componentMap' : 'component';

// ---------- source helpers ----------
const stripComments = (src) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (m, pre) => pre + ' '.repeat(m.length - pre.length));
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length;
const findAll = (src, re) => { const out = []; const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'); let m; while ((m = g.exec(src))) { out.push({ line: lineOf(src, m.index), text: m[0].trim().slice(0, 60) }); if (m[0] === '') g.lastIndex++; } return out; };

// Resolve local imports one level (lib/*, components/*, src/*, @/*, ./x, ../x) to a file path.
const EXT = ['.tsx', '.ts', '.jsx', '.js', '/index.tsx', '/index.ts'];
function resolveLocal(spec, fromFile) {
  let base;
  if (spec.startsWith('.')) base = path.resolve(path.dirname(fromFile), spec);
  else if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith('src/')) base = path.join(appDir, spec);
  else if (/^(lib|components|utils|hooks|helpers)\//.test(spec)) base = path.join(SRC, spec);
  else return null;
  for (const e of ['', ...EXT]) { const p = base + e; if (fs.existsSync(p) && fs.statSync(p).isFile()) return p; }
  return null;
}

// `{ a, b as c, type D }` → ['a', 'b']; a default or namespace import → null (scan the whole module).
function namedImports(clause) {
  const m = clause.match(/^\{([\s\S]*)\}$/);
  if (!m) return null;
  return m[1].split(',').map((s) => s.trim()).filter((s) => s && !s.startsWith('type ')).map((s) => s.split(/\s+as\s+/)[0].trim());
}
// The module minus the exported declarations the component does NOT import, so one shared helper does not pass
// on its other exports. Directives (`'use client'`) and private helpers stay, since the imported code may use them.
// A declaration runs to the next top-level `export`. An unrecognised export (re-export, odd syntax) is kept.
function exportsOf(src, names) {
  if (!names) return src;
  const decl = /^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|class)\s+(\w+)/gm;
  const starts = [...src.matchAll(/^export\s+/gm)].map((m) => m.index);
  let out = src;
  for (const m of [...src.matchAll(decl)].reverse()) {
    if (names.includes(m[1])) continue;
    const end = starts.find((s) => s > m.index) ?? src.length;
    // Blank the span line-preserving, so line numbers in reasons stay true.
    out = out.slice(0, m.index) + out.slice(m.index, end).replace(/[^\n]/g, ' ') + out.slice(end);
  }
  return out;
}

// ---------- signals ----------
// hard = the low-code runtime cannot express it; wrap = needs a thin code wrapper around a low-code
// core (JSON-LD, route-context fields); soft = only with a compromise (editing branches, i18n, logic, lists).
const SIGNALS = [
  ['hard', 'data-fetching', /\b(?:fetch\s*\(|gql`)|\b(?:useSWR|useQuery|graphql|getComponentData|ComponentQuery|GraphQLRequestClient|createGraphQLClient|getStaticProps|getServerSideProps|axios)\b/],
  ['hard', 'server-component-async', /export\s+(?:default\s+)?async\s+function|export\s+const\s+\w+\s*=\s*async\b|^\s*const\s+\w+\s*=\s*async\s*\(\s*\{?\s*(fields|rendering|params)/m],
  ['hard', 'server-action', /['"]use server['"]/],
  ['hard', 'client-state', /\b(useState|useReducer|useEffect|useLayoutEffect|useSyncExternalStore|useTransition|useOptimistic)\s*[(<]/],
  ['hard', 'event-handler', /\bon(Click|Change|Submit|Input|KeyDown|KeyUp|MouseEnter|MouseLeave|Focus|Blur|Scroll|Toggle)\s*=\s*\{/],
  ['hard', 'form', /<(form|input|select|textarea)\b|useForm\b|\bFormProvider\b/],
  ['hard', 'placeholder', /<(Placeholder|AppPlaceholder|DynamicPlaceholder)\b/],
  ['hard', 'personalize-analytics', /@sitecore-content-sdk\/(personalize|events|analytics-core)|\b(personalize|trackEvent|pageView|sendEvent)\s*\(/],
  ['hard', 'browser-api', /\b(window|document|localStorage|sessionStorage|navigator|IntersectionObserver|matchMedia)\./],
  ['hard', 'router', /\b(useRouter|usePathname|useSearchParams|useParams)\s*\(/],
  // SVG shapes whose geometry is computed (`d={…}`, `points={…}`): no atom draws data-driven graphics.
  ['hard', 'computed-graphics', /<(path|polyline|polygon|circle|ellipse|line|rect)\b[^>]*\s(d|points|cx|cy|x1|y1|x2|y2)=\{/],
  // A loop over content kept in code (`PRIMARY_NAV.map(...)`): a list, and not authorable.
  ['wrap', 'list-in-code', /\b[A-Z][A-Z0-9_]{2,}\??\.map\s*\(/],
  // A list over datasource items: the document's `repeat` renders it (L1, measured 2026-11-19); what remains is the data model.
  ['soft', 'list-over-datasource', /\b(fields|children|results|items|rendering\.fields|datasource|targetItems?)\??\.[\w?.]*\.map\s*\(|\.(results|children|items|targetItems)\??\.map\s*\(/],
  // `repeat` keeps the author's order: a list grouped or sorted in code cannot be a document.
  ['wrap', 'derived-list', /\b(?:groupBy\w*|sortBy\w*|Object\.groupBy)\s*\(|\b(?:entries|items|rows|results|list)\??\.(?:sort|reduce)\s*\(/],
  // Native disclosure needs the Accordion item atom, which the reference only proposes.
  ['wrap', 'disclosure', /<details\b/],
  // A collection read into a variable first (`const rows = fields?.items ?? []; rows.map(...)`) or a field typed as an item array.
  ['soft', 'list-over-datasource', /\bfields\??\.(items|children|results|targetItems)\b|\btargetItems\b|^\s*\w+\??\s*:\s*(?:Array<[A-Z]\w*>|[A-Z]\w*\[\])\s*;/m],
  // Integrated GraphQL (ComponentQuery): fields arrive as fields.data.<root>.<Field>.jsonValue, not /fields/<Field>.
  ['wrap', 'component-query', /\bfields\??\.data\??\.datasource\b|\bjsonValue\b/],
  // Roots other than the datasource (the page item, siblings, a search) are data the component asks for.
  ['hard', 'component-query-data', /\bfields\??\.data\??\.(?!datasource\b)\w+/],
  // A field holding another item (droplink, multilist, treelist), a checkbox, or a droplist compared to fixed values.
  ['wrap', 'unsupported-field-type', /\bfields\??\.\w+\??\.fields\b|\bField<boolean>|\bfields\??\.\w+\??\.value\s*[!=]==?\s*['"`]/],
  ['soft', 'editing-branch', /\b(isEditing|pageEditing|isPreview|mode\.isEditing|page\.mode)\b/],
  ['soft', 'i18n-dictionary', /\b(useTranslations|useI18n|useDictionary|getTranslations|t\(['"])/],
  ['wrap', 'structured-data', /application\/ld\+json|<StructuredData\b|JsonLd|itemScope/],
  ['wrap', 'route-context-fields', /\broute\??\.fields\b/],
  ['soft', 'client-directive', /['"]use client['"]/],
  ['soft', 'hook-other', /\buse(Ref|Memo|Callback|Context|Id|Locale|Sitecore)\s*\(/],
  // Content kept in code (a nav array, an address): an author cannot change it until it becomes a field.
  // Only addresses, URLs and link lists; a fallback label for an empty field is not counted.
  ['wrap', 'content-in-code', /^(?:export\s+)?const\s+[A-Z][A-Z0-9_]{2,}\s*(?::[^=]+)?=\s*(?:['"`][^'"`\n]*(?:@\w|https?:\/\/)|\[\s*\{[^\]]{0,200}?\b(?:label|href|url|title)\s*:)/m],
  // A fixed list of allowed values (`['left', 'right'] as const`): the field behind it is a droplist or the
  // value is a rendering parameter, and a document can bind neither (L5).
  ['wrap', 'enum-values', /=\s*\[\s*(?:['"][\w-]*['"]\s*,\s*)+['"][\w-]*['"]\s*,?\s*\]\s*as\s+const\b/],
  ['soft', 'rendering-params', /\b(?:params|rendering\.params)\??\.(?!styles\b|RenderingIdentifier\b|GridParameters\b|DynamicPlaceholderId\b)[A-Z]\w*/],
];
// A shared helper's value lists (anchor ids, slugs) say nothing about this component's fields.
const OWN_FILE_ONLY = new Set(['enum-values']);
const THIRD_PARTY_OK =/^(react|react-dom|next(\/.*)?|@sitecore-content-sdk\/.*|clsx|classnames|tailwind-merge|class-variance-authority|zod|lucide-react|next-intl(\/.*)?|react-i18next)$/;
// Bare specifiers that are app-local aliases, not packages.
const LOCAL_ALIAS = /^(sitecore\.config|\.sitecore\/|temp\/|assets\/|lib\/|components\/|src\/|@\/|utils\/|hooks\/|helpers\/)/;
// SDK plumbing wrappers (CompatibleLink, CdpPageView …) are primitives, not logic to inherit.
const PLUMBING = /[\\/]components[\\/](atoms|ui|content-sdk)[\\/]/;

// Leaf primitives → the atom that would cover them.
const PRIMS = [
  ['Heading', /<Text\b[^>]*\btag=\{?['"]h[1-6]['"]|<h[1-6]\b/g],
  ['Text', /<(Text|ContentSdkText)\b(?![^>]*\btag=\{?['"]h[1-6])/g],
  ['Paragraph', /<RichText\b|<ContentSdkRichText\b|<p\b/g],
  ['Image', /<(NextImage|ContentSdkImage|Image|img)\b/g],
  ['Button/Link', /<(Link|ContentSdkLink|CompatibleLink|NextLink|a|button)\b/g],
  ['Date', /<DateField\b/g],
  ['List', /<(ul|ol|li)\b/g],
  ['Media(video/iframe)', /<(video|iframe|audio)\b/g],
];
const LAYOUT_RE = /className=\{?[`'"][^`'"]*\b(flex|grid|gap-|stack|row|col-|columns|wrap|container)\b/g;

function analyse(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const src = stripComments(raw);
  const reasons = [];
  const addSignals = (code, via) => {
    for (const [kind, name, re] of SIGNALS) {
      if (via && OWN_FILE_ONLY.has(name)) continue;
      for (const hit of findAll(code, re)) reasons.push({ kind, name, line: hit.line, via, text: hit.text });
    }
  };
  addSignals(src, null);

  // imports: third-party widgets + one-level local follow
  const imports = [...src.matchAll(/import\s+(?:type\s+)?([^'"]*?)\s*from\s+['"]([^'"]+)['"]/g)].map((m) => ({ spec: m[2], line: lineOf(src, m.index), typeOnly: /^import\s+type\b/.test(m[0]), named: namedImports(m[1]) }));
  const followed = [];
  const followedSrc = [];
  for (const imp of imports) {
    if (imp.typeOnly) continue;
    const local = resolveLocal(imp.spec, file);
    if (local) {
      if (PLUMBING.test(local)) continue;
      followed.push(path.relative(SRC, local).split(path.sep).join('/'));
      const before = reasons.length;
      const localSrc = exportsOf(stripComments(fs.readFileSync(local, 'utf8')), imp.named);
      followedSrc.push(localSrc);
      addSignals(localSrc, path.relative(SRC, local).split(path.sep).join('/'));
      // Derived logic in a helper is at least soft: the Document cannot call it.
      if (reasons.length === before && /^lib\//.test(path.relative(SRC, local).split(path.sep).join('/')) && !/\.props(\.ts)?$|component-props/.test(local))
        reasons.push({ kind: 'soft', name: 'local-helper-logic', line: imp.line, via: null, text: imp.spec });
    } else if (!imp.spec.startsWith('.') && !THIRD_PARTY_OK.test(imp.spec) && !LOCAL_ALIAS.test(imp.spec) && !/\.(css|scss)$/.test(imp.spec)) {
      reasons.push({ kind: 'hard', name: 'third-party-widget', line: imp.line, via: null, text: imp.spec });
    }
  }

  const prims = {};
  // Markup delegated to a local module (lib/ui/*) still counts toward the atom inventory.
  const markup = [src, ...followedSrc].join('\n');
  for (const [atom, re] of PRIMS) { const n = (markup.match(re) || []).length; if (n) prims[atom] = n; }
  const layoutHits = (markup.match(LAYOUT_RE) || []).length;
  if (layoutHits) prims['Stack(container)'] = layoutHits;

  const exportsNamed = [...src.matchAll(/export\s+(?:const|function)\s+([A-Z]\w*)/g)].map((m) => m[1]);
  const variants = exportsNamed.filter((n) => n !== 'Default');
  const fields = new Set([...src.matchAll(/\bfields\??\.(\w+)/g)].map((m) => m[1]));
  for (const m of src.matchAll(/(\w+)\??\s*:\s*(TextField|RichTextField|ImageField|LinkField|DateField|Field<[^>]+>|FileField)/g)) fields.add(m[1]);
  const jsxLines = (src.match(/^\s*<[A-Za-z]/gm) || []).length;

  const kinds = new Set(reasons.map((r) => r.kind));
  // An editing branch only costs the editing placeholders, which every low-code component loses (L4): a cost, not a verdict.
  const softNames = new Set(reasons.filter((r) => r.kind === 'soft' && r.name !== 'editing-branch').map((r) => r.name));
  let verdict;
  if (kinds.has('hard')) verdict = 'keep-code';
  else if (kinds.has('wrap') || softNames.size >= 2 || jsxLines > 60) verdict = 'partial';
  else verdict = 'low-code-candidate';
  if (verdict !== 'keep-code' && !/<[A-Za-z]/.test(src) && followed.length) {
    verdict = 'partial';
    reasons.push({ kind: 'soft', name: 'delegates-markup', line: 1, via: null, text: `markup lives in ${followed.join(', ')}` });
  }
  if (jsxLines > 60) reasons.push({ kind: 'soft', name: 'large-jsx', line: 1, via: null, text: `${jsxLines} JSX lines` });
  return { verdict, reasons, prims, variants, fields: [...fields], jsxLines, followed };
}

// ---------- run ----------
const results = [];
const primitivesZone = [];
for (const f of all) {
  const r = rel(f);
  if (isSkipped(r)) continue;
  const zone = zoneOf(r);
  // `Card.Rack.tsx` is a second file of the Card component, not a component of its own.
  if (zone === 'component') results.push({ file: r, component: path.basename(r).split('.')[0], part: path.basename(r).split('.').length > 2, ...analyse(f) });
  else primitivesZone.push({ file: r, zone });
}

const counts = { 'low-code-candidate': 0, partial: 0, 'keep-code': 0 };
for (const r of results) counts[r.verdict]++;
const componentCount = new Set(results.map((r) => path.dirname(r.file) + '/' + r.component)).size;

// Atom inventory: frequency over components that are not keep-code, then greedy cumulative coverage.
const pool = results.filter((r) => r.verdict !== 'keep-code');
const freq = {};
for (const r of pool) for (const a of Object.keys(r.prims)) freq[a] = (freq[a] || 0) + 1;
// Greedy: next is the atom that fully covers the most further components (ties: the most used), so the
// percentage reads "components whose every primitive is covered once the atoms up to this row exist".
const inventory = [];
const chosen = new Set();
const coveredBy = (set) => pool.filter((r) => Object.keys(r.prims).length && Object.keys(r.prims).every((p) => set.has(p))).length;
const left = new Set(Object.keys(freq));
while (left.size) {
  let best = null; let bestCov = -1;
  for (const a of left) {
    const cov = coveredBy(new Set([...chosen, a]));
    if (cov > bestCov || (cov === bestCov && freq[a] > freq[best])) { best = a; bestCov = cov; }
  }
  chosen.add(best); left.delete(best);
  inventory.push({ atom: best, usedBy: freq[best], cumulativeCoverage: pool.length ? Math.round((bestCov / pool.length) * 100) : 0 });
}
const ranked = inventory.map((i) => i.atom);
const ATOM_OF = { Heading: ['Heading'], Text: ['Text'], Paragraph: ['Paragraph'], Image: ['Image'], 'Button/Link': ['Button', 'Link'], Date: ['Date'], 'Media(video/iframe)': ['Video'], List: ['Stack'], 'Stack(container)': ['Stack'] }; // a list is a Stack with the document's repeat
const REFERENCE = { Heading: 'built', Text: 'built', Paragraph: 'built', Date: 'built', Image: 'built', Icon: 'built', Video: 'proposed', Button: 'built', Link: 'built', Stack: 'built', Container: 'built', 'Accordion item': 'proposed', Number: 'built' };
// A primitive is covered when every atom it maps to is built in the reference set (design-library-atomic-reference).
const inReference = (prim) => { const atoms = ATOM_OF[prim] ?? []; return atoms.length > 0 && atoms.every((a) => REFERENCE[a] === 'built'); };
const summary = {
  app: path.resolve(appDir), scanned: results.length, components: componentCount, counts,
  inventory: inventory.map((i) => ({ ...i, inReference: inReference(i.atom) })),
  notes: [
    ...(ranked.filter((a) => !inReference(a)).map((a) => `"${a}" has no built reference atom (${(ATOM_OF[a] ?? []).map((x) => `${x}: ${REFERENCE[x] ?? 'not in reference'}`).join(', ') || 'keep as code'}): check design-library-atomic-reference before authoring one.`)),
  ],
  skippedZones: primitivesZone,
};

// One entry per signal and source: first line, plus how many more hits.
const RANK = { hard: 0, wrap: 1, soft: 2 };
const fmtReasons = (r) => {
  if (!r.reasons.length) return '—';
  const groups = new Map();
  for (const x of r.reasons) {
    const k = `${x.kind}:${x.name}@${x.via ? x.via + ':' : ''}`;
    const g = groups.get(k);
    if (g) g.n++; else groups.set(k, { kind: x.kind, line: x.line, n: 0 });
  }
  return [...groups].sort((a, b) => RANK[a[1].kind] - RANK[b[1].kind])
    .map(([k, g]) => `${k}${g.line}${g.n ? `(+${g.n})` : ''}`).join(', ');
};
const order = { 'low-code-candidate': 0, partial: 1, 'keep-code': 2 };
results.sort((a, b) => order[a.verdict] - order[b.verdict] || a.file.localeCompare(b.file));

if (asMd) {
  const out = [];
  out.push(`# Atomic design assessment — ${path.basename(path.resolve(appDir))}`, '');
  out.push(`Scanned ${results.length} component files (${componentCount} components): **${counts['low-code-candidate']} low-code-candidate · ${counts.partial} partial · ${counts['keep-code']} keep-code**.`, '');
  out.push('A verdict is a first sort, not a decision: read every low-code candidate and partial before planning.', '');
  out.push('| Component file | Verdict | Primitives | Variants | Fields | Reasons |', '|---|---|---|---|---|---|');
  for (const r of results) out.push(`| ${r.file} | ${r.verdict} | ${Object.entries(r.prims).map(([k, v]) => `${k}×${v}`).join(', ') || '—'} | ${r.variants.join(', ') || '—'} | ${r.fields.join(', ') || '—'} | ${fmtReasons(r)} |`);
  out.push('', '## Atom inventory proposal (over non-keep-code components)', '', '| Atom | Used by | Components fully covered with this and the rows above | Built in the reference set |', '|---|---|---|---|');
  for (const i of summary.inventory) out.push(`| ${i.atom} | ${i.usedBy} | ${i.cumulativeCoverage}% | ${i.inReference ? 'yes' : 'no'} |`);
  if (summary.notes.length) out.push('', '## Notes', '', ...summary.notes.map((n) => `- ${n}`));
  if (primitivesZone.length) out.push('', `Skipped zones (existing primitives / SDK plumbing / atoms): ${primitivesZone.map((p) => p.file).join(', ')}`);
  console.log(out.join('\n'));
} else {
  const pad = (s, n) => String(s).padEnd(n);
  const W = Math.max(16, ...results.map((r) => r.file.length)) + 2;
  console.log(`${pad('COMPONENT FILE', W)}${pad('VERDICT', 20)}REASONS`);
  for (const r of results) console.log(`${pad(r.file, W)}${pad(r.verdict, 20)}${fmtReasons(r)}`);
  console.log(`\n${results.length} component files (${componentCount} components): ${counts['low-code-candidate']} low-code-candidate, ${counts.partial} partial, ${counts['keep-code']} keep-code`);
  console.log('Atom inventory (rank · atom · used by · components fully covered with the rows above · reference):');
  summary.inventory.forEach((i, n) => console.log(`  ${n + 1}. ${pad(i.atom, 22)}${pad(i.usedBy, 4)}${pad(i.cumulativeCoverage + '%', 6)}${i.inReference ? 'adopt' : 'see reference'}`));
  for (const n of summary.notes) console.log(`NOTE: ${n}`);
}
// ---------- plan (analyse → build hand-off) ----------
// Signal → limit id in design-library-atomic-reference (references/limits.md). Costs are not blockers.
const LIMIT_OF = {
  'data-fetching': 'L2', 'server-component-async': 'L2', 'server-action': 'L2', 'personalize-analytics': 'L2',
  'client-state': 'L3', 'event-handler': 'L3', 'browser-api': 'L3', router: 'L3', 'third-party-widget': 'L3',
  form: 'L9', placeholder: 'L11', 'list-over-datasource': 'L1', 'derived-list': 'L1', disclosure: 'L3', 'i18n-dictionary': 'L6',
  'structured-data': 'L12', 'route-context-fields': 'L13',
  'component-query': 'L10', 'component-query-data': 'L2', 'unsupported-field-type': 'L5', 'enum-values': 'L5', 'list-in-code': 'L1',
};
const COST_OF = { 'list-over-datasource': 'a list: rebuild it with the document\'s repeat; Multilist rows convert as they are, child-item rows need the children resolver on the new rendering (undocumented, and it drops the parent\'s own fields) or a move to a Multilist', 'client-directive': 'a client component (its own or a helper\'s) may do work no atom does, such as rewriting links per locale: read it', 'computed-graphics': 'graphics computed from data (SVG): no atom draws them; keep as code or export a static image', 'content-in-code': 'content kept in code: make it a field first, or authors cannot change it', 'rendering-params': 'rendering parameters: check each one maps to an atom prop or a field','editing-branch': 'editing placeholders are lost (L4: fields edit in the side panel)', 'large-jsx': 'large markup: check it is one component, not several', 'delegates-markup': 'markup lives in a helper: read it before deciding', 'local-helper-logic': 'logic in a local helper: read it before deciding' };
// Scanner primitive → reference atom (status from the reference set).
function planFor(r) {
  const limits = [...new Set(r.reasons.map((x) => LIMIT_OF[x.name]).filter(Boolean))].sort();
  const costs = [...new Set(r.reasons.map((x) => COST_OF[x.name]).filter(Boolean))];
  const atoms = [...new Set(Object.keys(r.prims).flatMap((p) => ATOM_OF[p] ?? []))];
  return {
    component: r.component, file: r.file, scannerVerdict: r.verdict, verdict: r.verdict, reviewed: false,
    limits, costs, atoms, missingAtoms: atoms.filter((a) => REFERENCE[a] !== 'built'),
    fields: r.fields, variants: r.variants, notes: '',
  };
}
if (planOut) {
  const components = results.map(planFor);
  const backlog = new Map();
  for (const c of components) if (c.verdict !== 'keep-code') for (const a of c.atoms) {
    const b = backlog.get(a) ?? { atom: a, reference: REFERENCE[a] ?? 'not in reference', action: REFERENCE[a] === 'built' ? 'adopt' : 'build', unlocks: [] };
    b.unlocks.push(c.component);
    backlog.set(a, b);
  }
  const plan = {
    schema: 'atomic-plan/1', app: path.basename(path.resolve(appDir)), generated: new Date().toISOString(),
    reference: 'design-library-atomic-reference', approved: false, approvedBy: null,
    counts, components,
    atomBacklog: [...backlog.values()].sort((a, b) => b.unlocks.length - a.unlocks.length),
    limitsHit: Object.fromEntries(Object.entries(components.flatMap((c) => c.limits).reduce((m, l) => ((m[l] = (m[l] ?? 0) + 1), m), {})).sort()),
  };
  try {
    fs.mkdirSync(path.dirname(path.resolve(planOut)), { recursive: true });
    fs.writeFileSync(planOut, JSON.stringify(plan, null, 2));
  } catch (e) {
    console.error(`scan-atomic-candidates: cannot write ${planOut}: ${e.message}`);
    process.exit(2);
  }
}
if (jsonOut) {
  try {
    fs.mkdirSync(path.dirname(path.resolve(jsonOut)), { recursive: true });
    fs.writeFileSync(jsonOut, JSON.stringify({ summary, components: results }, null, 2));
  } catch (e) {
    console.error(`scan-atomic-candidates: cannot write ${jsonOut}: ${e.message}`);
    process.exit(2);
  }
}
process.exit(0);
