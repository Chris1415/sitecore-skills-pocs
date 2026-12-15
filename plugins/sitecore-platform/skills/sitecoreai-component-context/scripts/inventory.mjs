#!/usr/bin/env node
// Read-only inventory of a SitecoreAI site's components from serialized items (+ optional head app).
// It collects the FACTS a component guide is written from; it writes nothing but its own output file.
//
//   node inventory.mjs --items <serialized items dir>[,<dir>…] [--site <site item path>] [--app <head app dir>]
//                      [--out inventory.json] [--md]
//
// Exit: 0 inventory written · 1 a site was named but not found · 2 bad usage or nothing to read.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';
import {
  loadItems, languageFields, childrenOf, descendantsOf, nameOf, parentPath, normId, isGuid,
  TEMPLATE_TEMPLATE, TEMPLATE_FIELD, TEMPLATE_SECTION,
} from './lib/scs.mjs';
import { parseLayout, resolveOrder, parseParams } from './lib/layout.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const flag = (k) => args.includes(k);
const usage = 'usage: inventory.mjs --items <dir>[,<dir>] [--site <site item path>] [--app <head app dir>] [--lang <code>] [--out <file>] [--md]';

if (flag('--help') || flag('-h')) { console.log(usage); process.exit(0); }
const itemsArg = opt('--items');
if (!itemsArg) { console.error(usage); process.exit(2); }
const roots = itemsArg.split(',').map((p) => resolve(p));
for (const r of roots) if (!existsSync(r)) { console.error(`items dir not found: ${r}`); process.exit(2); }

const { items, byId, byPath } = loadItems(roots);
if (!items.length) { console.error('no serialized items found'); process.exit(2); }

// Paths in the output are relative to the --items / --app root they came from, so they do not depend on the cwd.
const appRoot = opt('--app') ? resolve(opt('--app')) : null;
const shortFile = (f) => {
  for (const r of [...roots, appRoot].filter(Boolean)) {
    if (f === r || f.startsWith(r + sep)) return `${basename(r)}/${relative(r, f)}`.replace(/\\/g, '/');
  }
  return relative(process.cwd(), f).replace(/\\/g, '/');
};
// Language for titles, help text, display names and Final Renderings of partial designs.
const LANG_ARG = opt('--lang');
const pickLang = (lf) => (LANG_ARG && lf[LANG_ARG]) || lf.en || Object.values(lf)[0] || {};
const resolveRef = (v) => {
  if (!v) return null;
  const s = String(v).trim();
  if (isGuid(s)) { const it = byId.get(normId(s)); return it ? it.path : `{${normId(s)}} (not serialized here)`; }
  return s;
};
const itemByRef = (v) => {
  if (!v) return null;
  const s = String(v).trim();
  return isGuid(s) ? byId.get(normId(s)) : byPath.get(s.toLowerCase());
};

// ── templates ────────────────────────────────────────────────────────────────
// Standard values of the derived template win over a base template's, also for inherited fields.
function templateFields(tpl, seen = new Set(), outer = []) {
  if (!tpl || seen.has(tpl.id)) return { fields: [], unresolvedBases: [] };
  seen.add(tpl.id);
  const fields = [];
  const own = byPath.get(`${tpl.path.toLowerCase()}/__standard values`);
  const svChain = [...outer, own].filter(Boolean);
  const svOf = (name) => {
    for (const sv of svChain) {
      const v = sv.shared[name] ?? pickLang(languageFields(sv))[name];
      if (v) return v;
    }
    return undefined;
  };
  for (const sec of childrenOf(items, tpl.path).filter((i) => i.template === TEMPLATE_SECTION)) {
    for (const f of childrenOf(items, sec.path).filter((i) => i.template === TEMPLATE_FIELD)) {
      const en = pickLang(languageFields(f));
      const name = nameOf(f.path);
      const svVal = svOf(name);
      fields.push({
        name,
        section: nameOf(sec.path),
        type: f.shared.Type ?? '(unset)',
        source: f.shared.Source || undefined,
        shared: f.shared.Shared === '1' || undefined,
        unversioned: f.shared.Unversioned === '1' || undefined,
        title: en.Title || undefined,
        helpShort: en['__Short description'] || undefined,
        helpLong: en['__Long description'] || undefined,
        standardValue: svVal || undefined,
        sortorder: Number(f.shared.__Sortorder ?? 0),
        template: nameOf(tpl.path),
      });
    }
  }
  fields.sort((a, b) => a.sortorder - b.sortorder);
  const unresolvedBases = [];
  for (const b of String(tpl.shared['__Base template'] ?? '').split(/[\n|]/).map((s) => s.trim()).filter(Boolean)) {
    const base = byId.get(normId(b));
    if (!base) { unresolvedBases.push(`{${normId(b)}}`); continue; }
    const inner = templateFields(base, seen, svChain);
    fields.push(...inner.fields);
    unresolvedBases.push(...inner.unresolvedBases);
  }
  return { fields, unresolvedBases };
}

function describeTemplate(ref) {
  const tpl = itemByRef(ref);
  if (!tpl) return ref ? { ref: resolveRef(ref), serialized: false } : null;
  const { fields, unresolvedBases } = templateFields(tpl);
  // insert options (child-row templates of list components) normally sit on the standard values
  const sv = byPath.get(`${tpl.path.toLowerCase()}/__standard values`);
  const children = String(sv?.shared.__Masters ?? tpl.shared.__Masters ?? '');
  // list rows as they really exist: templates of the children of every serialized item of this template
  const rowTemplates = {};
  const instances = items.filter((i) => i.template === tpl.id);
  for (const inst of instances) {
    for (const c of childrenOf(items, inst.path)) {
      const ct = byId.get(c.template);
      const key = ct ? ct.path : `{${c.template}}`;
      rowTemplates[key] = (rowTemplates[key] ?? 0) + 1;
    }
  }
  const rows = Object.entries(rowTemplates).map(([path, count]) => {
    const ct = byPath.get(path.toLowerCase());
    return { template: path, rows: count, perDatasource: +(count / instances.length).toFixed(1), fields: ct ? templateFields(ct).fields.map((f) => `${f.name}:${f.type}`) : undefined };
  });
  return {
    path: tpl.path,
    id: tpl.id,
    instances: instances.length,
    childRows: rows.length ? rows : undefined,
    fields: fields.map(({ sortorder, ...f }) => f),
    unresolvedBaseTemplates: unresolvedBases.length ? unresolvedBases : undefined,
    file: shortFile(tpl.file),
    insertOptions: children ? children.split(/[\n|]/).map((s) => resolveRef(s.trim())).filter(Boolean) : undefined,
  };
}

// ── renderings ───────────────────────────────────────────────────────────────
const renderings = items.filter((i) => i.shared.componentName !== undefined).map((r) => {
  const lf = pickLang(languageFields(r));
  return {
    id: r.id,
    name: nameOf(r.path),
    displayName: lf['__Display name'] || undefined,
    componentName: r.shared.componentName,
    path: r.path,
    file: shortFile(r.file),
    datasourceTemplate: describeTemplate(r.shared['Datasource Template']),
    datasourceLocation: r.shared['Datasource Location'] || undefined,
    parametersTemplate: describeTemplate(r.shared['Parameters Template']),
    otherProperties: r.shared.OtherProperties || undefined,
    icon: r.shared.__Icon || undefined,
    hasThumbnail: Boolean(r.shared.__Thumbnail) || undefined,
    shortDescription: lf['__Short description'] || undefined,
    longDescription: lf['__Long description'] || undefined,
    usedOn: [],
  };
});
const renderingById = new Map(renderings.map((r) => [r.id, r]));
const rName = (id) => renderingById.get(normId(id))?.name ?? (byId.get(normId(id)) ? nameOf(byId.get(normId(id)).path) : `{${normId(id)}}`);

// ── sites ────────────────────────────────────────────────────────────────────
const siteArg = opt('--site');
let siteRoots = items.filter((i) => nameOf(i.path) === 'Presentation' && byPath.has(`${parentPath(i.path).toLowerCase()}/home`)).map((i) => parentPath(i.path));
if (siteArg) {
  siteRoots = siteRoots.filter((p) => p.toLowerCase() === siteArg.toLowerCase());
  if (!siteRoots.length) { console.error(`site not found in the serialized items: ${siteArg}`); process.exit(1); }
}

// Layout = page template standard values' __Renderings, then the page's own __Renderings, then
// __Final Renderings of the language; each later layer is a delta when it says p:p="1".
const templateSv = (item) => {
  const tpl = byId.get(item.template);
  return tpl ? byPath.get(`${tpl.path.toLowerCase()}/__standard values`) : undefined;
};
function applyLayer(list, xml) {
  if (!xml) return list;
  const parsed = parseLayout(xml);
  return parsed.delta ? resolveOrder(list, parsed.renderings) : resolveOrder([], parsed.renderings);
}
function layoutOf(item, lang) {
  const sources = [];
  let list = [];
  const sv = templateSv(item);
  if (sv?.shared.__Renderings) { list = applyLayer(list, sv.shared.__Renderings); sources.push('template standard values __Renderings'); }
  if (item.shared.__Renderings) { list = applyLayer(list, item.shared.__Renderings); sources.push('__Renderings'); }
  const fin = lang ? languageFields(item)[lang]?.['__Final Renderings'] : undefined;
  if (fin) { list = applyLayer(list, fin); sources.push('__Final Renderings'); }
  return { list, source: sources.join(' + ') || null };
}
const hasLayout = (item) => Boolean(item.shared.__Renderings || templateSv(item)?.shared.__Renderings
  || Object.values(languageFields(item)).some((l) => l['__Final Renderings']));

function variantName(site, rendering, fieldNames) {
  if (!fieldNames) return undefined;
  if (!isGuid(fieldNames)) return fieldNames;
  const v = byId.get(normId(fieldNames));
  return v ? nameOf(v.path) : `{${normId(fieldNames)}}`;
}

function describeDatasource(ds, pagePath) {
  if (!ds) return undefined;
  if (ds.startsWith('local:')) return `${pagePath}${ds.slice('local:'.length)}`;
  return resolveRef(ds);
}

function describeLayout(item, lang, site) {
  const { list, source } = layoutOf(item, lang);
  return {
    source,
    renderings: list.map((r) => {
      const p = parseParams(r.params);
      return {
        rendering: rName(r.renderingId),
        renderingId: r.renderingId,
        placeholder: r.placeholder,
        variant: variantName(site, r.renderingId, p.FieldNames),
        personalized: r.personalized,
        datasource: describeDatasource(r.datasource, item.path),
        params: Object.fromEntries(Object.entries(p).filter(([k, v]) => v && !['FieldNames', 'GridParameters', 'DynamicPlaceholderId', 'CSSStyles', 'Styles', 'RenderingIdentifier'].includes(k))),
      };
    }),
  };
}

const sites = siteRoots.map((root) => {
  const pres = `${root}/Presentation`;
  const avail = childrenOf(items, `${pres}/Available Renderings`).map((g) => {
    const ids = String(g.shared.Renderings ?? '').split(/[\n|]/).map((s) => s.trim()).filter(Boolean);
    const outside = ids.filter((id) => !byId.has(normId(id)));
    return {
      group: nameOf(g.path),
      renderings: ids.filter((id) => byId.has(normId(id))).map(rName),
      // renderings from outside the serialized project (e.g. Forms, FEaaS): name them in site structure, no reference needed
      notSerialized: outside.length ? outside.map((id) => `{${normId(id)}}`) : undefined,
    };
  });
  const variants = childrenOf(items, `${pres}/Headless Variants`).map((c) => ({
    component: nameOf(c.path),
    variants: childrenOf(items, c.path).map((v) => ({ name: nameOf(v.path), id: v.id })),
  }));
  const partials = descendantsOf(items, `${pres}/Partial Designs`).filter(hasLayout);
  const langOf = (it) => { const ls = Object.keys(languageFields(it)); return (LANG_ARG && ls.includes(LANG_ARG) && LANG_ARG) || (ls.includes('en') ? 'en' : ls[0]); };
  const pageDesigns = descendantsOf(items, `${pres}/Page Designs`).filter((d) => d.shared.PartialDesigns !== undefined).map((d) => ({
    name: nameOf(d.path),
    id: d.id,
    partialDesigns: String(d.shared.PartialDesigns ?? '').split('|').filter(Boolean).map((id) => resolveRef(id)),
  }));
  const mapping = byPath.get(`${pres}/Page Designs`.toLowerCase())?.shared.TemplatesMapping;
  const templateMapping = mapping ? decodeURIComponent(decodeURIComponent(mapping)).split('&').filter(Boolean).map((pair) => {
    const [t, d] = pair.split('=');
    return { template: resolveRef(t), pageDesign: resolveRef(d) };
  }) : [];
  const placeholderSettings = descendantsOf(items, `${pres}/Placeholder Settings`).filter((p) => p.shared['Placeholder Key'] !== undefined).map((p) => ({
    key: p.shared['Placeholder Key'],
    path: p.path,
    allowedControls: String(p.shared['Allowed Controls'] ?? '').split(/[\n|]/).map((s) => s.trim()).filter(Boolean).map(rName),
  }));
  const styles = descendantsOf(items, `${pres}/Styles`).map((s) => s.path.slice(`${pres}/Styles/`.length));

  // pages: anything under Home that carries a layout or a Page Design, and is not inside a Data folder
  const home = `${root}/Home`;
  const pageItems = [byPath.get(home.toLowerCase()), ...descendantsOf(items, home)].filter(Boolean)
    .filter((p) => !/\/Data(\/|$)/.test(p.path.slice(home.length)))
    .filter((p) => hasLayout(p) || p.shared['Page Design']);
  const designByTemplate = new Map(templateMapping.map((m) => [String(m.template).toLowerCase(), m.pageDesign]));
  const pages = pageItems.map((p) => {
    const langs = Object.keys(languageFields(p));
    const tpl = byId.get(p.template);
    // a Components Preview tree (or similar) is scaffolding: its stories are not how real pages are built
    const scaffolding = /\/Components Preview(\/|$)/i.test(p.path) || undefined;
    const layouts = {};
    for (const l of langs.length ? langs : [null]) {
      const lay = describeLayout(p, l, root);
      if (lay.renderings.length) layouts[l ?? 'shared'] = lay;
      for (const r of lay.renderings) {
        const rr = renderingById.get(r.renderingId);
        if (rr && !scaffolding && !rr.usedOn.includes(p.path)) rr.usedOn.push(p.path);
      }
    }
    const lf = pickLang(languageFields(p));
    const warnings = [];
    for (const [lang, lay] of Object.entries(layouts)) {
      const seen = new Map();
      for (const r of lay.renderings) {
        const key = `${r.renderingId}|${r.datasource ?? ''}|${r.placeholder.replace(/^\//, '')}`;
        if (seen.has(key)) warnings.push(`[${lang}] ${r.rendering} appears twice with the same datasource in ${r.placeholder.replace(/^\//, '')}: check whether the page renders it twice`);
        seen.set(key, true);
      }
    }
    return {
      path: p.path,
      template: tpl ? tpl.path : `{${p.template}}`,
      pageDesign: resolveRef(p.shared['Page Design']) ?? (tpl ? designByTemplate.get(tpl.path.toLowerCase()) : undefined) ?? undefined,
      pageDesignFrom: p.shared['Page Design'] ? 'page' : (tpl && designByTemplate.has(tpl.path.toLowerCase()) ? 'template mapping' : undefined),
      scaffolding,
      navigationTitle: lf.NavigationTitle || undefined,
      languages: langs,
      layouts,
      warnings: warnings.length ? warnings : undefined,
      file: shortFile(p.file),
    };
  });

  return {
    root,
    availableRenderings: avail,
    headlessVariants: variants,
    pageDesigns,
    templateMapping,
    partialDesigns: partials.map((p) => ({ name: p.path.slice(`${pres}/Partial Designs/`.length), ...describeLayout(p, langOf(p), root) })),
    placeholderSettings,
    styles,
    pages,
  };
});

// ── head app (optional) ──────────────────────────────────────────────────────
let app;
const appDir = opt('--app');
if (appDir) {
  const compDir = join(resolve(appDir), 'src', 'components');
  if (!existsSync(compDir)) { console.error(`no src/components under ${appDir}`); process.exit(2); }
  const walk = (d, acc = []) => {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) walk(p, acc);
      else if (/\.(tsx|ts|jsx|js)$/.test(e) && !/\.(test|spec|stories)\./.test(e)) acc.push(p);
    }
    return acc;
  };
  const uniq = (a) => [...new Set(a)].sort();
  const srcDir = join(resolve(appDir), 'src');
  // project-local imports (relative, src/…, @/…, lib/…) resolved to files: the helpers an evidence pack must include
  const resolveImport = (from, spec) => {
    let base;
    if (spec.startsWith('.')) base = resolve(join(from, '..'), spec);
    else if (spec.startsWith('@/')) base = join(srcDir, spec.slice(2));
    else if (spec.startsWith('src/')) base = join(resolve(appDir), spec);
    else if (existsSync(join(srcDir, spec.split('/')[0]))) base = join(srcDir, spec);
    else return null;
    for (const c of [base, ...['.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx'].map((e) => base + e)]) {
      if (existsSync(c) && statSync(c).isFile()) return c;
    }
    return null;
  };
  const isComponentName = (n) => /^[A-Z]/.test(n);
  const entries = readdirSync(compDir).map((e) => ({ e, p: join(compDir, e), dir: statSync(join(compDir, e)).isDirectory() }));
  const units = [
    ...entries.filter((x) => x.dir).map((x) => ({ name: x.e, files: walk(x.p) })),
    ...entries.filter((x) => !x.dir && /\.(tsx|jsx)$/.test(x.e)).map((x) => ({ name: x.e.replace(/\.(tsx|jsx)$/, ''), files: [x.p] })),
  ];
  const components = units.filter((u) => isComponentName(u.name)).map(({ name, files }) => {
    let exports = []; let params = []; let fieldsRead = []; const imports = new Set();
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      exports.push(...[...src.matchAll(/export\s+(?:const|function|async function)\s+([A-Za-z_]\w*)/g)].map((m) => m[1]));
      if (/export\s+default\b/.test(src)) exports.push('default');
      params.push(...[...src.matchAll(/params\??\.\s*([A-Za-z_]\w*)/g)].map((m) => m[1]));
      params.push(...[...src.matchAll(/params\??\.?\[\s*['"]([^'"]+)['"]\s*\]/g)].map((m) => m[1]));
      fieldsRead.push(...[...src.matchAll(/fields\??\.\s*([A-Za-z_]\w*)/g)].map((m) => m[1]));
      for (const m of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const r = resolveImport(f, m[1]);
        if (r && !files.includes(r)) imports.add(shortFile(r));
      }
    }
    return {
      name,
      files: files.map(shortFile),
      exports: uniq(exports),
      paramsReadInComponent: uniq(params),
      fieldsReadInComponent: uniq(fieldsRead),
      localImports: [...imports].sort(),
    };
  });
  const names = new Set(renderings.map((r) => r.componentName));
  app = {
    dir: shortFile(resolve(appDir)),
    note: 'Only the component files themselves are scanned for params/fields reads; helpers in localImports are not. Variant names come from Headless Variants items, not from exports.',
    components,
    otherEntries: units.filter((u) => !isComponentName(u.name)).map((u) => u.name),
    codeWithoutRendering: components.map((c) => c.name).filter((f) => !names.has(f)),
    renderingWithoutCode: renderings.map((r) => r.componentName).filter((n) => !components.some((c) => c.name === n)),
  };
}

const inventory = {
  generatedAt: new Date().toISOString(),
  grounding: { kind: 'serialization', roots: roots.map(shortFile), note: 'A serialized snapshot is only as fresh as the last pull. Confirm anything load-bearing on the live tenant.' },
  counts: { items: items.length, renderings: renderings.length, sites: sites.length },
  renderings,
  sites,
  app,
};

const outFile = opt('--out');
if (outFile) writeFileSync(outFile, `${JSON.stringify(inventory, null, 2)}\n`);

if (flag('--md') || !outFile) {
  const L = [];
  L.push(`# Component inventory`, '', `Generated ${inventory.generatedAt} from ${inventory.grounding.roots.join(', ')} (serialized; confirm on the live tenant).`, '');
  for (const s of sites) {
    L.push(`## Site ${s.root}`, '');
    for (const g of s.availableRenderings) L.push(`- Available Renderings **${g.group}** (${g.renderings.length}): ${g.renderings.join(', ') || '—'}${g.notSerialized ? ` + ${g.notSerialized.length} not serialized here` : ''}`);
    for (const d of s.pageDesigns) L.push(`- Page design **${d.name}** → partial designs: ${d.partialDesigns.join(', ') || '—'}`);
    for (const p of s.partialDesigns) L.push(`- Partial design **${p.name}**: ${p.renderings.map((r) => `${r.rendering} @ ${r.placeholder}`).join(' → ') || '—'}`);
    for (const v of s.headlessVariants) L.push(`- Variants **${v.component}**: ${v.variants.map((x) => x.name).join(', ') || '—'}`);
    for (const ph of s.placeholderSettings) L.push(`- Placeholder settings **${ph.key}**: ${ph.allowedControls.join(', ') || 'no allowed list'}`);
    L.push('', '### Page stories', '');
    for (const p of s.pages) {
      for (const [lang, lay] of Object.entries(p.layouts)) {
        const body = lay.renderings.map((r) => `${r.rendering}${r.variant ? ` (${r.variant})` : ''}${r.personalized ? ' [personalized]' : ''}`).join(' → ');
        L.push(`- ${p.path.slice(s.root.length) || '/'} [${lang}]${p.scaffolding ? ' (scaffolding)' : ''}: ${body}`);
      }
      for (const w of p.warnings ?? []) L.push(`  - ⚠ ${w}`);
    }
    L.push('');
  }
  L.push('## Renderings', '');
  for (const r of renderings) {
    const f = r.datasourceTemplate?.fields?.map((x) => `${x.name}:${x.type}`).join(', ') ?? (r.datasourceTemplate ? '(template not serialized here)' : 'no datasource');
    const pf = r.parametersTemplate?.fields?.map((x) => `${x.name}:${x.type}`).join(', ');
    const rows = r.datasourceTemplate?.childRows?.map((c) => `${nameOf(c.template)} (~${c.perDatasource} per datasource): ${c.fields?.join(', ') ?? '?'}`).join('; ');
    L.push(`- **${r.name}**${r.displayName ? ` "${r.displayName}"` : ''} (\`${r.componentName}\`, used on ${r.usedOn.length} real page(s)) — fields: ${f}${rows ? ` — child rows: ${rows}` : ''}${pf ? ` — params: ${pf}` : ''}`);
  }
  if (app) {
    L.push('', '## Head app', '', `- Code without a rendering: ${app.codeWithoutRendering.join(', ') || 'none'}`, `- Rendering without code: ${app.renderingWithoutCode.join(', ') || 'none'}`);
  }
  console.log(L.join('\n'));
}
process.exit(0);
