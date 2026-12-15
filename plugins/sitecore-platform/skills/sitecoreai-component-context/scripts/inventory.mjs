#!/usr/bin/env node
// Read-only inventory of a SitecoreAI site's components from serialized items (+ optional head app).
// It collects the FACTS a component guide is written from; it writes nothing but its own output file.
//
//   node inventory.mjs --items <serialized items dir>[,<dir>…] [--site <site item path>] [--app <head app dir>]
//                      [--out inventory.json] [--md]
//
// Run it from the project, never from the skill's folder: --out is resolved against the current directory.
// --out is refused inside an --items or --app folder, so the output can never replace an input.
//
// Exit: 0 inventory written · 1 a site was named but not found, or no site was found (nothing is written)
//       · 2 bad usage, nothing to read, or an output path that cannot be used.
import { existsSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import {
  loadItems, languageFields, childrenOf, descendantsOf, nameOf, parentPath, normId, isGuid,
  TEMPLATE_TEMPLATE, TEMPLATE_FIELD, TEMPLATE_SECTION,
} from './lib/scs.mjs';
import { parseLayout, resolveOrder, parseParams } from './lib/layout.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const flag = (k) => args.includes(k);
const usage = 'usage: inventory.mjs --items <dir>[,<dir>] [--site <site item path>] [--app <head app dir>] [--lang <code>] [--scaffolding <page name>[,<name>]] [--out <file>] [--md]';

if (flag('--help') || flag('-h')) { console.log(usage); process.exit(0); }
for (const k of ['--items', '--site', '--app', '--lang', '--scaffolding', '--out']) {
  const i = args.indexOf(k);
  if (i >= 0 && (args[i + 1] === undefined || args[i + 1].startsWith('--'))) { console.error(`${k} needs a value\n${usage}`); process.exit(2); }
}
const itemsArg = opt('--items');
if (!itemsArg) { console.error(usage); process.exit(2); }
const roots = [...new Set(itemsArg.split(',').filter(Boolean).map((p) => resolve(p)))];
for (const r of roots) if (!existsSync(r)) { console.error(`items dir not found: ${r}`); process.exit(2); }

// Paths in the output are relative to the --items / --app root they came from, so they do not depend on the cwd.
const appRoot = opt('--app') ? resolve(opt('--app')) : null;

// The one file this script writes. Checked before any work: its folder must exist, it is never a directory and
// never inside an input folder. Real paths are compared, so a symlink to an input folder is refused too.
const outFile = opt('--out') ? resolve(opt('--out')) : null;
if (outFile) {
  if (!existsSync(dirname(outFile))) { console.error(`--out: the folder ${dirname(outFile)} does not exist`); process.exit(2); }
  if (existsSync(outFile) && statSync(outFile).isDirectory()) { console.error(`--out ${outFile} is a directory`); process.exit(2); }
  const fold = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
  const real = (p) => fold(existsSync(p) ? realpathSync(p) : p);
  const outReal = join(real(dirname(outFile)), fold(basename(outFile)));
  const inside = [...roots, appRoot].filter(Boolean).find((dir) => outReal === real(dir) || outReal.startsWith(real(dir) + sep));
  if (inside) { console.error(`--out ${outFile} is inside the input folder ${inside}: write the inventory somewhere else`); process.exit(2); }
}

const { items, byId, byPath, duplicates } = loadItems(roots);
if (!items.length) { console.error('no serialized items found'); process.exit(2); }
const shortFile = (f) => {
  for (const r of [...roots, appRoot].filter(Boolean)) {
    if (f === r || f.startsWith(r + sep)) return `${basename(r)}/${relative(r, f)}`.replace(/\\/g, '/');
  }
  return relative(process.cwd(), f).replace(/\\/g, '/');
};
// Language for titles, help text, display names and Final Renderings of partial designs.
const LANG_ARG = opt('--lang');
// test or probe pages whose stories are not how real pages are built (Components Preview by default)
const SCAFFOLDING = ['components preview', ...String(opt('--scaffolding') ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)];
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

const siteArg = opt('--site')?.replace(/\/+$/, '');
const notices = [];
if (duplicates.length) {
  const ex = duplicates[0];
  notices.push(`${duplicates.length} item file(s) repeat an item id already read and were left out (first: ${shortFile(ex.ignored)}, kept ${shortFile(ex.kept)})`);
}
// Datasource instances and their rows are counted inside the named site only: another site's content says
// nothing about how this site fills a component.
// A datasource elsewhere that one of the site's real pages uses (a shared site's Data folder) counts as well.
const inScope = (path) => !siteArg || path.toLowerCase().startsWith(`${siteArg.toLowerCase()}/`);
const usedByRealPage = new Set(); // filled in once the pages are read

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

// A datasource under a scaffolding page (Components Preview, probes) holds demo rows: it is left out of the counts.
const underScaffolding = (path) => path.toLowerCase().split('/').some((seg) => SCAFFOLDING.includes(seg));
// datasources that only scaffolding pages use (filled in once the pages are read); also left out of the counts
const scaffoldingOnly = new Set();
// list rows as they really exist: templates of the children of every real datasource of this template.
// The template's own __Standard Values, branch templates and $name items are not datasources.
function rowStats(tplId) {
  const everywhere = items.filter((i) => i.template === tplId && !i.path.toLowerCase().startsWith('/sitecore/templates/'));
  // only the named site's datasources count: another site's content says nothing about how this site fills a component
  const all = everywhere.filter((i) => inScope(i.path) || usedByRealPage.has(i.path.toLowerCase()));
  const outside = everywhere.length - all.length;
  const instances = all.filter((i) => !underScaffolding(i.path) && !scaffoldingOnly.has(i.path.toLowerCase()));
  const rowTemplates = {};
  let withRows = 0;
  for (const inst of instances) {
    const kids = childrenOf(items, inst.path);
    if (kids.length) withRows += 1;
    for (const c of kids) {
      const ct = byId.get(c.template);
      const key = ct ? ct.path : `{${c.template}}`;
      rowTemplates[key] = (rowTemplates[key] ?? 0) + 1;
    }
  }
  const rows = Object.entries(rowTemplates).map(([path, count]) => {
    const ct = byPath.get(path.toLowerCase());
    return { template: path, rows: count, perDatasource: +(count / Math.max(instances.length, 1)).toFixed(1), fields: ct ? templateFields(ct).fields.map((f) => `${f.name}:${f.type}`) : undefined };
  });
  return {
    instances: instances.length,
    excludedAsScaffolding: all.length - instances.length || undefined,
    instancesOutsideSite: outside || undefined,
    instancesWithRows: rows.length ? withRows : undefined,
    childRows: rows.length ? rows : undefined,
  };
}

const BRANCH_TEMPLATE = '35e75c72-4985-4e09-88c3-0eac6cd1e64f';
function describeTemplate(ref) {
  let tpl = itemByRef(ref);
  if (!tpl) return ref ? { ref: resolveRef(ref), serialized: false } : null;
  // a branch (Datasource Template pointing at /sitecore/templates/Branches/…) creates its $name child:
  // that child's template is the real datasource template, and its children are the default rows
  let branch;
  if (tpl.template === BRANCH_TEMPLATE) {
    const root = childrenOf(items, tpl.path)[0];
    const real = root ? byId.get(root.template) : undefined;
    branch = {
      path: tpl.path,
      defaultRows: root ? childrenOf(items, root.path).map((c) => ({ name: nameOf(c.path), template: byId.get(c.template)?.path ?? `{${c.template}}` })) : [],
    };
    if (!real) return { ref: tpl.path, branch, serialized: false, note: 'branch whose created item template is not serialized here' };
    tpl = real;
  }
  const { fields, unresolvedBases } = templateFields(tpl);
  // insert options (child-row templates of list components) normally sit on the standard values
  const sv = byPath.get(`${tpl.path.toLowerCase()}/__standard values`);
  const children = String(sv?.shared.__Masters ?? tpl.shared.__Masters ?? '');
  // list rows as they really exist: templates of the children of every serialized item of this template
  // the template's own __Standard Values, branch templates and $name items are not datasources
  return {
    path: tpl.path,
    id: tpl.id,
    branch,
    ...rowStats(tpl.id),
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
    // the GraphQL stored on the rendering: the fields it really delivers, row limits, linked items (evidence when code is missing)
    componentQuery: r.shared.ComponentQuery || undefined,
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
// A site is a folder holding Presentation; its start item comes from Settings/Site Grouping (StartItem),
// else from a child named Home. A Presentation folder with neither is reported, never silently dropped.
function startItemOf(root) {
  for (const g of descendantsOf(items, `${root}/Settings/Site Grouping`)) {
    if (!g.shared.StartItem) continue;
    const it = itemByRef(g.shared.StartItem);
    if (it) return { item: it, from: 'Site Grouping StartItem' };
    return { item: null, from: `Site Grouping StartItem ${resolveRef(g.shared.StartItem)}` };
  }
  const home = byPath.get(`${root.toLowerCase()}/home`);
  return home ? { item: home, from: 'child item named Home' } : null;
}
const presentationParents = [...new Set(items.filter((i) => nameOf(i.path) === 'Presentation').map((i) => parentPath(i.path)))];
const isSiteRoot = (root) => Boolean(startItemOf(root) || byPath.has(`${root.toLowerCase()}/settings/site grouping`));
const validRoots = presentationParents.filter(isSiteRoot);
// an item named Presentation below a site (a page of that name) is not a second site, and not worth a notice
const below = (root) => validRoots.some((o) => o !== root && root.toLowerCase().startsWith(`${o.toLowerCase()}/`));
let siteRoots = validRoots.filter((root) => !below(root));
for (const root of presentationParents.filter((r) => !isSiteRoot(r) && !below(r))) {
  notices.push(`${root} has a Presentation folder but no start item (no Site Grouping StartItem, no child named Home): not read as a site`);
}
if (siteArg) {
  siteRoots = siteRoots.filter((p) => p.toLowerCase() === siteArg.toLowerCase());
  if (!siteRoots.length) { for (const n of notices) console.error(`warning: ${n}`); console.error(`site not found in the serialized items: ${siteArg}`); process.exit(1); }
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
  // an item without its own final layout falls back to the standard value of its template
  const own = lang ? languageFields(item)[lang]?.['__Final Renderings'] : undefined;
  const svFin = lang && sv ? (languageFields(sv)[lang]?.['__Final Renderings'] ?? sv.shared['__Final Renderings']) : undefined;
  const fin = own || svFin;
  if (fin) { list = applyLayer(list, fin); sources.push(own ? '__Final Renderings' : 'template standard values __Final Renderings'); }
  return { list, source: sources.join(' + ') || null };
}
const hasFinal = (it) => Boolean(it && (it.shared['__Final Renderings'] || Object.values(languageFields(it)).some((l) => l['__Final Renderings'])));
const hasLayout = (item) => Boolean(item.shared.__Renderings || templateSv(item)?.shared.__Renderings
  || hasFinal(item) || hasFinal(templateSv(item)));

function variantName(site, rendering, fieldNames) {
  if (!fieldNames) return undefined;
  if (!isGuid(fieldNames)) return fieldNames;
  const v = byId.get(normId(fieldNames));
  return v ? nameOf(v.path) : `{${normId(fieldNames)}}`;
}

function describeDatasource(ds, pagePath) {
  if (!ds) return undefined;
  // local: and page: are relative to the page (page: is what a partial design uses for per-page datasources)
  if (ds.startsWith('local:')) return `${pagePath}${ds.slice('local:'.length)}`;
  if (ds.startsWith('page:')) return `${pagePath}${ds.slice('page:'.length)}`;
  return resolveRef(ds);
}

// relativeTo: the page a page:/local: datasource is relative to (a partial design's renderings resolve against each page)
function describeLayout(item, lang, site, relativeTo = item.path) {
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
        datasource: describeDatasource(r.datasource, relativeTo),
        params: Object.fromEntries(Object.entries(p).filter(([k, v]) => v && !['FieldNames', 'GridParameters', 'DynamicPlaceholderId', 'CSSStyles', 'Styles', 'RenderingIdentifier'].includes(k))),
      };
    }),
  };
}

// datasources each rendering uses on real pages, and those that only scaffolding pages use
const realDs = new Map(); // renderingId -> Set of datasource paths
const scaffoldDs = new Set();
const noteDs = (r, scaffolding) => {
  if (!r.datasource || !r.datasource.startsWith('/')) return;
  if (scaffolding) { scaffoldDs.add(r.datasource.toLowerCase()); return; }
  if (!realDs.has(r.renderingId)) realDs.set(r.renderingId, new Set());
  realDs.get(r.renderingId).add(r.datasource);
};

const sites = siteRoots.map((root) => {
  const pres = `${root}/Presentation`;
  const noComponentName = new Set();
  const avail = childrenOf(items, `${pres}/Available Renderings`).map((g) => {
    const ids = String(g.shared.Renderings ?? '').split(/[\n|]/).map((s) => s.trim()).filter(Boolean);
    const outside = ids.filter((id) => !byId.has(normId(id)));
    const here = ids.filter((id) => byId.has(normId(id)));
    for (const id of here) if (!renderingById.has(normId(id))) noComponentName.add(rName(id));
    return {
      group: nameOf(g.path),
      renderings: here.map(rName),
      // same order as renderings: two renderings can share a name, so a reader joins on the id
      renderingIds: here.map(normId),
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
  const decode = (v) => { try { return decodeURIComponent(v); } catch { return v; } };
  const templateMapping = mapping ? decode(decode(mapping)).split('&').filter(Boolean).map((pair) => {
    const [t, d] = pair.split('=');
    return { template: resolveRef(t), pageDesign: resolveRef(d) };
  }) : [];
  const placeholderSettings = descendantsOf(items, `${pres}/Placeholder Settings`).filter((p) => p.shared['Placeholder Key'] !== undefined).map((p) => ({
    key: p.shared['Placeholder Key'],
    path: p.path,
    allowedControls: String(p.shared['Allowed Controls'] ?? '').split(/[\n|]/).map((s) => s.trim()).filter(Boolean).map(rName),
    allowedControlIds: String(p.shared['Allowed Controls'] ?? '').split(/[\n|]/).map((s) => s.trim()).filter(Boolean).map(normId),
  }));
  const styles = descendantsOf(items, `${pres}/Styles`).map((s) => s.path.slice(`${pres}/Styles/`.length));

  // pages: anything under the start item that carries a layout or a Page Design, and is not inside a Data folder
  const siteWarnings = [];
  const start = startItemOf(root);
  if (!start?.item) siteWarnings.push(start ? `start item not serialized here (${start.from}): no pages read` : 'no start item found: no pages read');
  const home = start?.item?.path ?? `${root}/Home`;
  const designByTemplate = new Map(templateMapping.map((m) => [String(m.template).toLowerCase(), m.pageDesign]));
  const designOf = (p) => { const t = byId.get(p.template); return t ? designByTemplate.get(t.path.toLowerCase()) : undefined; };
  // a page is anything under the start item (outside Data folders) with its own layout, a Page Design, or a
  // template mapped to a page design: design-driven pages often carry no layout of their own
  const pageItems = (start?.item ? [start.item, ...descendantsOf(items, home)] : [])
    .filter((p) => !/\/Data(\/|$)/.test(p.path.slice(home.length)))
    .filter((p) => hasLayout(p) || p.shared['Page Design'] || designOf(p));
  const partialByPath = new Map(partials.map((pd) => [pd.path.toLowerCase(), pd]));
  const designRenderings = (designPath, pagePath) => {
    const d = pageDesigns.find((x) => byId.get(x.id)?.path.toLowerCase() === String(designPath ?? '').toLowerCase());
    return (d?.partialDesigns ?? []).flatMap((pp) => {
      const pd = partialByPath.get(String(pp).toLowerCase());
      if (!pd) return [];
      return describeLayout(pd, langOf(pd), root, pagePath).renderings.map((r) => ({ ...r, from: pd.path.slice(`${pres}/Partial Designs/`.length) }));
    });
  };
  const pages = pageItems.map((p) => {
    const langs = Object.keys(languageFields(p));
    const tpl = byId.get(p.template);
    // a Components Preview tree (or similar) is scaffolding: its stories are not how real pages are built
    const scaffolding = SCAFFOLDING.some((n) => p.path.toLowerCase().split('/').includes(n)) || undefined;
    const pageDesign = resolveRef(p.shared['Page Design']) ?? designOf(p) ?? undefined;
    const design = pageDesign ? designRenderings(pageDesign, p.path) : [];
    for (const r of design) {
      noteDs(r, scaffolding);
      const rr = renderingById.get(r.renderingId);
      if (rr && !scaffolding && !rr.usedOn.includes(p.path)) rr.usedOn.push(p.path);
    }
    const layouts = {};
    for (const l of langs.length ? langs : [null]) {
      const lay = describeLayout(p, l, root);
      if (lay.renderings.length) layouts[l ?? 'shared'] = lay;
      for (const r of lay.renderings) {
        noteDs(r, scaffolding);
        const rr = renderingById.get(r.renderingId);
        if (rr && !scaffolding && !rr.usedOn.includes(p.path)) rr.usedOn.push(p.path);
      }
    }
    const lf = pickLang(languageFields(p));
    const warnings = [];
    const missing = (ds) => ds && (/not serialized here/.test(ds) || (ds.startsWith('/') && !byPath.has(ds.toLowerCase())));
    for (const r of design) if (missing(r.datasource)) warnings.push(`[design] ${r.rendering} (from ${r.from}) points at a datasource that is not in the snapshot: ${r.datasource}`);
    for (const [lang, lay] of Object.entries(layouts)) {
      const seen = new Map();
      for (const r of lay.renderings) {
        if (missing(r.datasource)) {
          warnings.push(`[${lang}] ${r.rendering} points at a datasource that is not in the snapshot: ${r.datasource}`);
        }
        const key = `${r.renderingId}|${r.datasource ?? ''}|${r.placeholder.replace(/^\//, '')}`;
        if (seen.has(key)) warnings.push(`[${lang}] ${r.rendering} appears twice with the same datasource in ${r.placeholder.replace(/^\//, '')}: check whether the page renders it twice`);
        seen.set(key, true);
      }
    }
    return {
      path: p.path,
      template: tpl ? tpl.path : `{${p.template}}`,
      pageDesign,
      pageDesignFrom: p.shared['Page Design'] ? 'page' : (designOf(p) ? 'template mapping' : undefined),
      // components the page design's partial designs add, by partial; the page's own layout is in layouts
      designRenderings: design.length ? design : undefined,
      scaffolding,
      navigationTitle: lf.NavigationTitle || undefined,
      languages: langs,
      layouts,
      warnings: warnings.length ? warnings : undefined,
      file: shortFile(p.file),
    };
  });

  if (start?.item && !pages.some((p) => !p.scaffolding)) siteWarnings.push('no page with a layout or page design under the start item');
  if (!avail.some((g) => g.renderings.length || g.notSerialized)) siteWarnings.push('no Available Renderings: authors cannot add any component');
  if (noComponentName.size) siteWarnings.push(`offered in Available Renderings but serialized without a componentName, so not listed under renderings and not asked for by the checker: ${[...noComponentName].join(', ')}`);
  return {
    root,
    startItem: start?.item?.path,
    startItemFrom: start?.from,
    warnings: siteWarnings.length ? siteWarnings : undefined,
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

// ── after the pages: scaffolding-only datasources out of the row counts, linked items of real datasources ──
const realPaths = new Set([...realDs.values()].flatMap((s) => [...s].map((p) => p.toLowerCase())));
for (const p of scaffoldDs) if (!realPaths.has(p)) scaffoldingOnly.add(p);
for (const p of realPaths) usedByRealPage.add(p);
for (const r of renderings) {
  for (const key of ['datasourceTemplate', 'parametersTemplate']) {
    const t = r[key];
    if (t?.id) Object.assign(t, { instances: undefined, excludedAsScaffolding: undefined, instancesWithRows: undefined, childRows: undefined }, rowStats(t.id));
  }
}
// One level of linked items: a field whose value is item IDs (Multilist, Treelist, Droplink…) lists its targets
// in stored order, so an agent sees what a real datasource picks and in which order.
const linkedOf = (it) => {
  const fields = { ...it.shared, ...pickLang(languageFields(it)) };
  const out = {};
  for (const [name, v] of Object.entries(fields)) {
    if (name.startsWith('__') || !v) continue;
    const parts = String(v).split(/[\n|]/).map((x) => x.trim()).filter(Boolean);
    if (!parts.length || !parts.every(isGuid)) continue;
    out[name] = parts.map((id) => { const t = byId.get(normId(id)); return t ? { name: nameOf(t.path), path: t.path } : { name: `{${normId(id)}}`, notSerialized: true }; });
  }
  return Object.keys(out).length ? out : undefined;
};
for (const r of renderings) {
  const ds = [...(realDs.get(r.id) ?? [])].sort();
  if (!ds.length) continue;
  r.realDatasources = ds.map((path) => {
    const it = byPath.get(path.toLowerCase());
    return it ? { path, linked: linkedOf(it) } : { path, notSerialized: true };
  });
}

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
  const paramReads = (src) => [
    // not a method call (URLSearchParams.get), not part of a longer name or a file path (searchParams, lib/params.ts)
    ...[...src.matchAll(/(?<![\w/.$-])params\??\.\s*([A-Za-z_]\w*)\b(?!\s*\()(?!\.?(ts|tsx|js|mjs)\b)/g)].map((m) => m[1]),
    ...[...src.matchAll(/(?<![\w/.$-])params\??\.?\[\s*['"]([^'"]+)['"]\s*\]/g)].map((m) => m[1]),
  ];
  // set by the platform, never a field on a project parameters template
  const SYSTEM_PARAMS = new Set(['fieldnames', 'gridparameters', 'styles', 'cssstyles', 'dynamicplaceholderid', 'renderingidentifier', 'enabledplaceholders', 'sig', 'ph']);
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
  // The component map is keyed on the file name (before the first dot), not the folder: a kebab-case or
  // lowercase folder holding HeroBanner.tsx is the component HeroBanner.
  const isComponentName = (n) => /^[A-Z]/.test(n);
  const norm = (n) => n.replace(/[-_\s]/g, '').toLowerCase();
  const unitName = (dirName, files) => {
    if (isComponentName(dirName)) return dirName;
    const own = files.map((f) => basename(f).split('.')[0]).find((b) => isComponentName(b) && norm(b) === norm(dirName));
    return own ?? dirName;
  };
  // A folder is one component when it holds a file named like it (or an index file): Hero/Hero.tsx plus its
  // helpers. A folder without one only groups components (Layout/Header.tsx + Layout/Footer.tsx,
  // sections/AlphaHero/AlphaHero.tsx): each file and subfolder in it is read on its own.
  const isCode = (e) => /\.(tsx|ts|jsx|js)$/.test(e) && !/\.(test|spec|stories)\./.test(e);
  const units = [];
  const otherEntries = [];
  const collect = (d, top) => {
    const before = units.length;
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) {
        const direct = readdirSync(p).filter((f) => statSync(join(p, f)).isFile() && isCode(f));
        const own = direct.find((f) => norm(f.split('.')[0]) === norm(e)) ?? (isComponentName(e) ? direct.find((f) => f.split('.')[0] === 'index') : undefined);
        const comps = direct.filter((f) => /\.(tsx|jsx)$/.test(f) && isComponentName(f.split('.')[0]));
        const subdirs = readdirSync(p).some((f) => statSync(join(p, f)).isDirectory());
        if (own) units.push({ name: unitName(e, direct.map((f) => join(p, f))), files: walk(p) });
        // one component file and its helpers, under a folder with another name: still one unit, named by the file
        else if (comps.length === 1 && !subdirs) units.push({ name: comps[0].split('.')[0], files: walk(p) });
        else { const n = units.length; collect(p, false); if (top && units.length === n) otherEntries.push(e); }
      } else if (/\.(tsx|jsx)$/.test(e) && isCode(e)) {
        // an index file is named by its folder
        units.push({ name: e.split('.')[0] === 'index' && d !== compDir ? basename(d) : e.split('.')[0], files: [p] });
      }
    }
    return units.length - before;
  };
  collect(compDir, true);
  // Hero.tsx and Hero.client.tsx, or two folders holding a file of one name, are one component name: one entry
  for (let i = units.length - 1; i >= 0; i -= 1) {
    const first = units.findIndex((u) => u.name === units[i].name);
    if (first !== i) { units[first].files.push(...units[i].files.filter((f) => !units[first].files.includes(f))); units.splice(i, 1); }
  }
  // the generated map, when present, is the app's own list of component names
  const mapFile = join(resolve(appDir), '.sitecore', 'component-map.ts');
  const mapKeys = existsSync(mapFile) ? [...readFileSync(mapFile, 'utf8').matchAll(/^\s*\[\s*['"]([^'"]+)['"]\s*,/gm)].map((m) => m[1]) : null;
  // names destructured in { A, B: alias, C = 1 }
  const keysIn = (body) => body.split(',').map((x) => x.trim().match(/^([A-Za-z_]\w*)\s*(?:[:=]|$)/)?.[1]).filter(Boolean);
  // property names of a type body or a nested pattern { A: T; B?: T }: a name counts only where a colon follows it,
  // so a type argument on a line of its own is not taken for a field
  const typedKeysIn = (body) => [...body.matchAll(/(?:^|[,;{\n])\s*([A-Za-z_]\w*)\??\s*:/g)].map((m) => m[1]);
  // const { A, B } = props.fields   and   ({ fields: { A, B } })   and   fields: { A: Field<string>; }
  const patternReads = (src, word) => [
    ...[...src.matchAll(new RegExp(`\\{([^{}]*)\\}\\s*=\\s*(?:[\\w$]+\\??\\.)*${word}\\b(?![\\w.([])`, 'g'))].flatMap((m) => keysIn(m[1])),
    ...[...src.matchAll(new RegExp(`(?<![\\w.$-])${word}\\??\\s*:\\s*\\{([^{}]*)\\}`, 'g'))].flatMap((m) => (/:/.test(m[1]) ? typedKeysIn(m[1]) : keysIn(m[1]))),
  ];
  const fieldReads = (src) => [
    ...[...src.matchAll(/fields\??\.\s*([A-Za-z_]\w*)/g)].map((m) => m[1]),
    ...[...src.matchAll(/fields\??\.?\[\s*['"]([^'"]+)['"]\s*\]/g)].map((m) => m[1]),
    ...patternReads(src, 'fields'),
  ];
  const components = units.filter((u) => isComponentName(u.name)).map(({ name, files }) => {
    let exports = []; let params = []; let fieldsRead = []; const imports = new Set(); const importParams = [];
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      exports.push(...[...src.matchAll(/export\s+(?:const|function|async function)\s+([A-Za-z_]\w*)/g)].map((m) => m[1]));
      // export { Cards as Grid, Other }
      for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) {
        exports.push(...m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop()).filter((x) => /^[A-Za-z_]\w*$/.test(x)));
      }
      if (/export\s+default\b/.test(src)) exports.push('default');
      // property access on params keeps paramReads' guards (no method call, no file path); patterns are added
      params.push(...paramReads(src), ...patternReads(src, 'params'));
      fieldsRead.push(...fieldReads(src));
      for (const m of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const r = resolveImport(f, m[1]);
        if (r && !files.includes(r) && !imports.has(shortFile(r))) {
          imports.add(shortFile(r));
          importParams.push(...paramReads(readFileSync(r, 'utf8')));
        }
      }
    }
    // params the code reads that the rendering's parameters template has no field for: an author cannot set them
    const rends = renderings.filter((r) => r.componentName === name);
    const read = uniq([...params, ...importParams]);
    const notOnTemplate = rends.length ? read.filter((p) => !SYSTEM_PARAMS.has(p.toLowerCase())
      && rends.every((r) => !(r.parametersTemplate?.fields ?? []).some((f) => f.name.toLowerCase() === p.toLowerCase()))) : [];
    const templateIncomplete = rends.some((r) => !r.parametersTemplate || r.parametersTemplate.serialized === false || r.parametersTemplate.unresolvedBaseTemplates);
    return {
      name,
      files: files.map(shortFile),
      exports: uniq(exports),
      paramsReadInComponent: uniq(params),
      paramsReadInImports: importParams.length ? uniq(importParams) : undefined,
      paramsWithoutTemplateField: notOnTemplate.length ? notOnTemplate : undefined,
      parametersTemplateIncomplete: notOnTemplate.length && templateIncomplete ? true : undefined,
      fieldsReadInComponent: uniq(fieldsRead),
      localImports: [...imports].sort(),
    };
  });
  const names = new Set(renderings.map((r) => r.componentName));
  app = {
    dir: shortFile(resolve(appDir)),
    note: 'params are read from the component files and their direct project-local imports; fields only from the component files. Reads are found by pattern (property access, destructuring, a fields/params type body), so an empty list is not evidence that the component reads nothing: open the code. paramsWithoutTemplateField lists params no parameters template field defines (parametersTemplateIncomplete: a base template is not serialized, so check live). Variant names come from Headless Variants items, not from exports.',
    components,
    otherEntries: [...otherEntries, ...units.filter((u) => !isComponentName(u.name)).map((u) => u.name)].sort(),
    componentMap: mapKeys ? { file: shortFile(mapFile), keys: mapKeys } : undefined,
    codeWithoutRendering: components.map((c) => c.name).filter((f) => !names.has(f)),
    renderingWithoutCode: renderings.map((r) => r.componentName).filter((n) => !components.some((c) => c.name === n) && !(mapKeys ?? []).includes(n)),
  };
}

const inventory = {
  generatedAt: new Date().toISOString(),
  grounding: { kind: 'serialization', roots: roots.map(shortFile), note: 'A serialized snapshot is only as fresh as the last pull. Confirm anything load-bearing on the live tenant.' },
  counts: { items: items.length, renderings: renderings.length, sites: sites.length },
  notices: notices.length ? notices : undefined,
  renderings,
  sites,
  app,
};

// decided before anything is written: a run that found no site leaves no inventory behind
if (!sites.length) {
  for (const n of notices) console.error(`warning: ${n}`);
  console.error('no site found in the serialized items (a site needs a Presentation folder and a start item)');
  process.exit(1);
}
if (!siteArg && sites.length > 1) notices.push(`${sites.length} sites read and no --site named: datasource instance and row counts span all of them`);
inventory.notices = notices.length ? notices : undefined;
if (outFile) writeFileSync(outFile, `${JSON.stringify(inventory, null, 2)}\n`);

if (flag('--md') || !outFile) {
  const L = [];
  L.push(`# Component inventory`, '', `Generated ${inventory.generatedAt} from ${inventory.grounding.roots.join(', ')} (serialized; confirm on the live tenant).`, '');
  for (const n of notices) L.push(`- ⚠ ${n}`);
  if (notices.length) L.push('');
  for (const s of sites) {
    L.push(`## Site ${s.root}`, '', `- Start item: ${s.startItem ?? '—'} (${s.startItemFrom ?? 'not found'})`);
    for (const w of s.warnings ?? []) L.push(`- ⚠ ${w}`);
    for (const g of s.availableRenderings) L.push(`- Available Renderings **${g.group}** (${g.renderings.length}): ${g.renderings.join(', ') || '—'}${g.notSerialized ? ` + ${g.notSerialized.length} not serialized here` : ''}`);
    for (const d of s.pageDesigns) L.push(`- Page design **${d.name}** → partial designs: ${d.partialDesigns.join(', ') || '—'}`);
    for (const p of s.partialDesigns) L.push(`- Partial design **${p.name}**: ${p.renderings.map((r) => `${r.rendering} @ ${r.placeholder}`).join(' → ') || '—'}`);
    for (const v of s.headlessVariants) L.push(`- Variants **${v.component}**: ${v.variants.map((x) => x.name).join(', ') || '—'}`);
    for (const ph of s.placeholderSettings) L.push(`- Placeholder settings **${ph.key}**: ${ph.allowedControls.join(', ') || 'no allowed list'}`);
    L.push('', '### Page stories', '');
    const fmt = (r) => `${r.rendering}${r.variant ? ` (${r.variant})` : ''}${r.personalized ? ' [personalized]' : ''}`;
    for (const p of s.pages) {
      const at = p.path.slice(s.root.length) || '/';
      if (p.designRenderings) {
        const byPartial = [];
        for (const r of p.designRenderings) {
          const last = byPartial[byPartial.length - 1];
          if (last && last.from === r.from) last.list.push(fmt(r)); else byPartial.push({ from: r.from, list: [fmt(r)] });
        }
        L.push(`- ${at}${p.scaffolding ? ' (scaffolding)' : ''} design ${nameOf(p.pageDesign)} (${p.pageDesignFrom}): ${byPartial.map((x) => `[${x.from}] ${x.list.join(' → ')}`).join(' · ')}`);
      }
      for (const [lang, lay] of Object.entries(p.layouts)) {
        L.push(`  - ${at} [${lang}] page's own layout: ${lay.renderings.map(fmt).join(' → ')}`);
      }
      if (!p.designRenderings && !Object.keys(p.layouts).length) L.push(`- ${at}: no components found`);
      for (const w of p.warnings ?? []) L.push(`  - ⚠ ${w}`);
    }
    L.push('');
  }
  L.push('## Renderings', '');
  for (const r of renderings) {
    const f = (r.datasourceTemplate?.fields?.map((x) => `${x.name}:${x.type}`).join(', ') || (r.datasourceTemplate?.fields ? 'none of its own' : undefined)) ?? (r.datasourceTemplate ? '(template not serialized here)' : 'no datasource');
    const pf = r.parametersTemplate?.fields?.map((x) => `${x.name}:${x.type}`).join(', ');
    const rows = r.datasourceTemplate?.childRows?.map((c) => `${nameOf(c.template)} (~${c.perDatasource} per datasource): ${c.fields?.join(', ') ?? '?'}`).join('; ');
    const br = r.datasourceTemplate?.branch ? ` — branch ${nameOf(r.datasourceTemplate.branch.path)} creates ${r.datasourceTemplate.branch.defaultRows.length} default row(s)` : '';
    const scaf = r.datasourceTemplate?.excludedAsScaffolding ? ` (${r.datasourceTemplate.excludedAsScaffolding} scaffolding datasource(s) not counted)` : '';
    L.push(`- **${r.name}**${r.displayName ? ` "${r.displayName}"` : ''} (\`${r.componentName}\`, used on ${r.usedOn.length} real page(s)) — fields: ${f}${rows ? ` — child rows: ${rows}${scaf}` : ''}${br}${pf ? ` — params: ${pf}` : ''}${r.componentQuery ? ' — has a ComponentQuery (read it)' : ''}`);
    for (const d of r.realDatasources ?? []) {
      for (const [field, targets] of Object.entries(d.linked ?? {})) L.push(`  - ${nameOf(d.path)} · ${field} → ${targets.map((t) => t.name).join(', ')}`);
    }
  }
  if (app) {
    L.push('', '## Head app', '', `- Code without a rendering: ${app.codeWithoutRendering.join(', ') || 'none'}`, `- Rendering without code: ${app.renderingWithoutCode.join(', ') || 'none'}`);
    for (const c of app.components.filter((x) => x.paramsWithoutTemplateField)) {
      L.push(`- ⚠ ${c.name} reads params with no field on its parameters template${c.parametersTemplateIncomplete ? ' (template incomplete here: check live)' : ''}: ${c.paramsWithoutTemplateField.join(', ')}`);
    }
  }
  console.log(L.join('\n'));
}
for (const n of notices) console.error(`warning: ${n}`);
for (const s of sites) for (const w of s.warnings ?? []) console.error(`warning: ${s.root}: ${w}`);
process.exit(0);
