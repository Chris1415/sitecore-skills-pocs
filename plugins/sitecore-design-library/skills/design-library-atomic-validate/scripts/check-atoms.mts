#!/usr/bin/env -S npx tsx
// Checks atoms against the atomic design principles, the atom contracts, and low-code documents against the atoms.
// Run from the head app folder:
//   npx tsx <skill>/scripts/check-atoms.mts                       audit every atom (principles, structure, imports, schema)
//   npx tsx <skill>/scripts/check-atoms.mts --doc <file|url>...   also validate documents
//   npx tsx <skill>/scripts/check-atoms.mts --doc-only --doc <f>  validate documents only (before activating)
//   npx tsx <skill>/scripts/check-atoms.mts --diff <git-ref|file> classify catalog changes since a ref or a snapshot
//   npx tsx <skill>/scripts/check-atoms.mts --snapshot <file>     write the catalog contract for a later --diff
//   npx tsx <skill>/scripts/check-atoms.mts --catalog <out.html|out.md>  write a read-only overview of every atom
//   npx tsx <skill>/scripts/check-atoms.mts --self-test           prove every rule can fail
// Options: --atoms-dir <dir> (default src/components/atoms) · --skip principles,structure,imports,schema
//          --json · --strict (warnings fail too). Allowed extra imports: atoms-check.json {"allowImports":{"pkg":"reason"}}
// Exit: 0 clean · 1 errors (or warnings with --strict) · 2 could not run.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export type Level = 'error' | 'warn' | 'info';
export type Finding = { atom: string; rule: string; level: Level; message: string };
export type PropSig = { type: string; optional: boolean; field?: string; values?: string[] };
export type AtomSig = { version?: string; legacy?: boolean; slots: string[]; props: Record<string, PropSig> };

const CATEGORIES = ['Typography', 'Media', 'Action', 'Layout', 'Form', 'Data'];
const PALETTE =
  /\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|divide|placeholder|shadow|accent|caret|decoration)-(?:zinc|slate|gray|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)(?:-\d{2,3})?\b/g;
const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const STATE = /\b(fetch\(|useEffect|useLayoutEffect|useState|useReducer|ComponentQuery|graphql)\b/g;
const IMPORT = /(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g;
const ALLOWED_PACKAGES = ['react', 'react-dom', 'next/link', 'next/image', 'zod', '@sitecore-content-sdk/'];
const SERVER_ONLY = /^(node:|fs$|path$|child_process$|server-only$|next\/headers$|next\/server$)/;
const SEMVER = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;

const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

/** Unwraps optional/default/nullable: returns the inner schema and whether the prop may be left out. */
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
const baseType = (schema: any) => typeOf(unwrap(schema).inner);
const describeOf = (schema: any): string => schema?.description ?? schema?.def?.innerType?.description ?? '';
/** The SDK field schemas carry meta.fieldType; `.optional().describe()` keeps it only on the inner schema. */
const fieldTypeOf = (schema: any): string | undefined =>
  schema?.meta?.()?.meta?.fieldType ?? unwrap(schema).inner?.meta?.()?.meta?.fieldType;
const enumValues = (s: any): string[] | undefined => {
  const e = s?.def?.entries ?? s?._def?.values;
  return e ? [...new Set(Object.values(e).map(String))].sort() : undefined;
};

/** Pure: the contract of one atom, the part existing documents depend on. */
export function signatureOf(def: any): AtomSig {
  const props: Record<string, PropSig> = {};
  for (const [name, schema] of Object.entries<any>(def?.props?.shape ?? {})) {
    const { inner, optional } = unwrap(schema);
    const sig: PropSig = { type: typeOf(inner), optional };
    const field = fieldTypeOf(schema);
    if (field) sig.field = field;
    const values = enumValues(inner);
    if (values) sig.values = values;
    props[name] = sig;
  }
  return { version: def?.version, legacy: def?.legacy || undefined, slots: [...(def?.slots ?? [])].sort(), props };
}

const defaultOf = (schema: any): unknown => {
  let s = schema;
  for (let i = 0; i < 6 && s; i++) {
    const t = s.def?.type ?? s._def?.typeName;
    if (t === 'default' || t === 'ZodDefault') { const d = s.def?.defaultValue ?? s._def?.defaultValue; return typeof d === 'function' ? d() : d; }
    if (['optional', 'nullable', 'ZodOptional', 'ZodNullable'].includes(t)) s = s.def?.innerType ?? s._def?.innerType;
    else return undefined;
  }
  return undefined;
};
export type CatalogRow = { name: string; category?: string; version?: string; legacy: boolean; slots: string[]; description: string; example?: unknown;
  props: { name: string; type: string; required: boolean; values?: string[]; default?: unknown; description: string }[] };

/** Pure: the read-only overview of a catalog, one row per atom in catalog order. */
export function catalogRows(components: Record<string, any>): CatalogRow[] {
  return Object.entries(components).map(([name, def]) => {
    const sig = signatureOf(def);
    const description = String(def?.description ?? '');
    const category = new RegExp(`^(?:Category:\\s*)?(${CATEGORIES.join('|')})\\b`).exec(description)?.[1];
    const props = Object.entries<any>(def?.props?.shape ?? {}).map(([p, schema]) => {
      const ps = sig.props[p];
      return { name: p, type: ps.field ? `${ps.field} field` : ps.type, required: !ps.optional, values: ps.values, default: defaultOf(schema), description: describeOf(schema) };
    });
    return { name, category, version: sig.version, legacy: !!sig.legacy, slots: sig.slots, description, example: def?.example, props };
  });
}

/** Pure: renders the overview as Markdown or a self-contained HTML page. */
export function catalogPage(rows: CatalogRow[], format: 'md' | 'html', meta: { app?: string; generated?: string } = {}): string {
  const fmt = (v: unknown) => (v === undefined ? '' : JSON.stringify(v));
  const head = `${rows.length} atoms (${rows.filter((r) => r.legacy).length} legacy)${meta.app ? ` in ${meta.app}` : ''}${meta.generated ? `, generated ${meta.generated}` : ''}. Read from src/atoms/catalog.ts; Design Studio shows only the names.`;
  if (format === 'md') {
    const cell = (v: string) => v.replace(/\|/g, '\\|').replace(/\n/g, ' ');
    const out = ['# Atom catalog', '', head, '', '| Atom | Category | Version | Status | Slots |', '|---|---|---|---|---|',
      ...rows.map((r) => `| [${r.name}](#${r.name.toLowerCase()}) | ${r.category ?? '?'} | ${r.version ?? '?'} | ${r.legacy ? '**legacy**' : 'active'} | ${r.slots.join(', ') || 'none'} |`)];
    for (const r of rows) {
      out.push('', `## ${r.name}`, '', `${r.legacy ? '**Legacy: do not use in new components.** ' : ''}${cell(r.description)}`, '',
        '| Prop | Type | Required | Values | Default | Description |', '|---|---|---|---|---|---|',
        ...r.props.map((p) => `| \`${p.name}\` | ${p.type} | ${p.required ? 'yes' : ''} | ${cell(p.values?.join(', ') ?? '')} | ${cell(fmt(p.default))} | ${cell(p.description)} |`));
      if (r.example !== undefined) out.push('', 'Example: `' + JSON.stringify(r.example) + '`');
    }
    return out.join('\n') + '\n';
  }
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cats = [...new Set(rows.map((r) => r.category ?? 'Other'))];
  const catClass = (c?: string) => `c-${(c ?? 'other').toLowerCase()}`;
  // The category prefix is for agents; the tile shows the rest of the sentence.
  const blurb = (d: string) => d.replace(/^(?:Category:\s*)?\w+[:.]\s*/, '').replace(/^./, (c) => c.toUpperCase());
  const chip = (text: string, cls = '') => `<span class="chip ${cls}">${esc(text)}</span>`;
  const tile = (r: CatalogRow, i: number) => `<button type="button" class="tile${r.legacy ? ' legacy' : ''}" data-i="${i}" data-cat="${esc(r.category ?? 'Other')}" data-search="${esc((r.name + ' ' + (r.category ?? '') + ' ' + r.description + ' ' + r.props.map((p) => p.name).join(' ')).toLowerCase())}">
<span class="tile-top"><span class="glyph ${catClass(r.category)}" aria-hidden="true">${esc(r.name.slice(0, 2))}</span>${r.legacy ? chip('legacy', 'warn') : ''}</span>
<span class="tile-name">${esc(r.name)}</span>
<span class="tile-desc">${esc(blurb(r.description))}</span>
<span class="tile-meta">${chip(r.category ?? 'no category', catClass(r.category))}${chip('v' + (r.version ?? '?'), 'plain')}<span class="count">${r.props.length} prop${r.props.length === 1 ? '' : 's'}${r.slots.length ? ' · slot' : ''}</span></span>
</button>`;
  const detail = (r: CatalogRow) => `<header class="d-head"><span class="glyph big ${catClass(r.category)}" aria-hidden="true">${esc(r.name.slice(0, 2))}</span><div><h2>${esc(r.name)}</h2>
<div class="d-chips">${chip(r.category ?? 'no category', catClass(r.category))}${chip('v' + (r.version ?? '?'), 'plain')}${r.legacy ? chip('legacy: do not use in new components', 'warn') : chip('active', 'ok')}${chip(r.slots.length ? 'slot: ' + r.slots.join(', ') : 'no slot', 'plain')}</div></div>
<button type="button" class="close" aria-label="Close" data-close>&#x2715;</button></header>
<p class="d-desc">${esc(r.description)}</p>
<h3>Props</h3>
<div class="props">${r.props.map((p) => `<div class="prop"><div class="p-head"><code>${esc(p.name)}</code>${p.required ? chip('required', 'req') : ''}<span class="p-type${/field$/.test(p.type) ? ' field' : ''}">${esc(p.type)}</span>${p.default !== undefined ? `<span class="p-def">default <code>${esc(fmt(p.default))}</code></span>` : ''}</div>
${p.values ? `<div class="p-values">${p.values.map((v) => `<code>${esc(v)}</code>`).join('')}</div>` : ''}${p.description ? `<p>${esc(p.description)}</p>` : ''}</div>`).join('\n')}</div>
${r.example !== undefined ? `<h3>Example</h3><pre>${esc(JSON.stringify(r.example, null, 2))}</pre>` : ''}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Atom catalog</title>
<style>
:root{--bg:#f7f7f9;--surface:#fff;--fg:#1d1d24;--muted:#646475;--line:#e4e4ec;--hover:#f1effd;--accent:#6e3fff;--accent-fg:#fff;--accent-soft:#efeaff;--warn:#9a4a00;--warn-bg:#fff1e0;--ok:#1f7a4d;--ok-bg:#e5f6ec;--shadow:0 1px 2px rgba(20,20,40,.06),0 4px 16px rgba(20,20,40,.06);
--t-bg:#efeaff;--t-fg:#5a2fd6;--a-bg:#e6f0ff;--a-fg:#1f5fd1;--l-bg:#e2f5f2;--l-fg:#0f7666;--m-bg:#fff2dc;--m-fg:#9a5a00;--f-bg:#fde8ef;--f-fg:#b0275a;--o-bg:#eeeef3;--o-fg:#55556a}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#111114;--surface:#1a1a20;--fg:#ececf2;--muted:#a1a1b3;--line:#2c2c36;--hover:#24203a;--accent:#9d83ff;--accent-fg:#111114;--accent-soft:#2a2342;--warn:#ffb877;--warn-bg:#3a2614;--ok:#7fd6a6;--ok-bg:#16301f;--shadow:0 1px 2px rgba(0,0,0,.4),0 4px 16px rgba(0,0,0,.3);
--t-bg:#2a2342;--t-fg:#b9a6ff;--a-bg:#1a2a45;--a-fg:#8ab4ff;--l-bg:#14302b;--l-fg:#6fd3c1;--m-bg:#3a2a12;--m-fg:#f5c06b;--f-bg:#3a1a27;--f-fg:#f59ab9;--o-bg:#26262f;--o-fg:#b5b5c6}}
:root[data-theme=dark]{--bg:#111114;--surface:#1a1a20;--fg:#ececf2;--muted:#a1a1b3;--line:#2c2c36;--hover:#24203a;--accent:#9d83ff;--accent-fg:#111114;--accent-soft:#2a2342;--warn:#ffb877;--warn-bg:#3a2614;--ok:#7fd6a6;--ok-bg:#16301f;--shadow:0 1px 2px rgba(0,0,0,.4),0 4px 16px rgba(0,0,0,.3);
--t-bg:#2a2342;--t-fg:#b9a6ff;--a-bg:#1a2a45;--a-fg:#8ab4ff;--l-bg:#14302b;--l-fg:#6fd3c1;--m-bg:#3a2a12;--m-fg:#f5c06b;--f-bg:#3a1a27;--f-fg:#f59ab9;--o-bg:#26262f;--o-fg:#b5b5c6}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 Inter,"Segoe UI",system-ui,sans-serif}
code,pre{font:12px/1.5 ui-monospace,"Cascadia Code",Consolas,monospace}
.bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:12px;padding:0 24px;height:56px;background:var(--surface);border-bottom:1px solid var(--line)}
.logo{width:28px;height:28px;border-radius:8px;background:var(--accent);display:grid;place-items:center;color:var(--accent-fg);font-weight:700;font-size:13px}
.bar h1{font-size:15px;font-weight:600;margin:0}.bar .sub{color:var(--muted);font-size:13px}.bar .grow{flex:1}
.theme{display:flex;border:1px solid var(--line);border-radius:8px;overflow:hidden}.theme button{border:0;background:none;color:var(--muted);font:inherit;font-size:12px;padding:5px 10px;cursor:pointer}.theme button[aria-pressed=true]{background:var(--accent-soft);color:var(--accent);font-weight:600}
main{max-width:1240px;margin:0 auto;padding:24px}
.stats{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:20px}.stat{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px 16px;min-width:130px}.stat b{display:block;font-size:22px;font-weight:600}.stat span{color:var(--muted);font-size:12px}
.tools{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:16px}
.search{flex:1 1 260px;max-width:360px;padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--fg);font:inherit}.search:focus{outline:2px solid var(--accent);outline-offset:1px}
.filters{display:flex;gap:6px;flex-wrap:wrap}.filters button{border:1px solid var(--line);background:var(--surface);color:var(--fg);border-radius:999px;padding:4px 12px;font:inherit;font-size:13px;cursor:pointer}.filters button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--accent-fg)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
.tile{display:flex;flex-direction:column;gap:6px;text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:14px;cursor:pointer;color:inherit;font:inherit;box-shadow:var(--shadow);transition:border-color .15s,transform .15s}
.tile:hover{border-color:var(--accent);transform:translateY(-1px)}.tile:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.tile.legacy{opacity:.6}
.tile-top{display:flex;justify-content:space-between;align-items:flex-start}.tile-name{font-weight:600;font-size:15px}.tile-desc{color:var(--muted);font-size:13px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;min-height:58px}
.tile-meta{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:auto}.count{color:var(--muted);font-size:12px;margin-left:auto}
.glyph{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;font-weight:700;font-size:13px}.glyph.big{width:48px;height:48px;font-size:16px;flex:none}
.chip{display:inline-block;font-size:11px;font-weight:600;border-radius:999px;padding:2px 8px;white-space:nowrap}.chip.plain{background:var(--o-bg);color:var(--o-fg)}.chip.warn{background:var(--warn-bg);color:var(--warn)}.chip.ok{background:var(--ok-bg);color:var(--ok)}.chip.req{background:var(--accent-soft);color:var(--accent)}
.c-typography{background:var(--t-bg);color:var(--t-fg)}.c-action{background:var(--a-bg);color:var(--a-fg)}.c-layout{background:var(--l-bg);color:var(--l-fg)}.c-media{background:var(--m-bg);color:var(--m-fg)}.c-form{background:var(--f-bg);color:var(--f-fg)}.c-data,.c-other{background:var(--o-bg);color:var(--o-fg)}
.empty{color:var(--muted);padding:32px;text-align:center}
dialog{border:0;padding:0;margin:0 0 0 auto;height:100vh;max-height:100vh;width:min(640px,100vw);background:var(--surface);color:var(--fg);box-shadow:-8px 0 32px rgba(0,0,0,.2)}dialog::backdrop{background:rgba(10,10,20,.4)}
.d-body{padding:24px;overflow:auto;height:100%}.d-head{display:flex;gap:14px;align-items:flex-start}.d-head h2{margin:0 0 6px;font-size:20px}.d-chips{display:flex;gap:6px;flex-wrap:wrap}
.close{margin-left:auto;border:1px solid var(--line);background:none;color:var(--muted);width:32px;height:32px;border-radius:8px;cursor:pointer;font-size:14px}.close:hover{color:var(--fg);background:var(--hover)}
.d-desc{color:var(--muted);margin:16px 0}h3{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:20px 0 8px}
.props{display:flex;flex-direction:column;gap:8px}.prop{border:1px solid var(--line);border-radius:10px;padding:10px 12px}.prop p{margin:6px 0 0;color:var(--muted);font-size:13px}
.p-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.p-head>code{font-weight:600;font-size:13px}.p-type{font-size:12px;color:var(--muted)}.p-type.field{color:var(--accent);font-weight:600}.p-def{font-size:12px;color:var(--muted);margin-left:auto}
.p-values{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px}.p-values code{background:var(--o-bg);border-radius:6px;padding:1px 6px}
pre{background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:12px;overflow:auto;margin:0}
@media (max-width:600px){.bar{padding:0 16px}.bar .sub{display:none}main{padding:16px}.d-body{padding:16px}}
</style></head>
<body>
<div class="bar"><div class="logo" aria-hidden="true">A</div><h1>Atom catalog</h1><span class="sub">${esc(meta.app ?? '')}${meta.generated ? ' · generated ' + esc(meta.generated) : ''}</span><span class="grow"></span>
<div class="theme" role="group" aria-label="Theme"><button type="button" data-theme-set="light">Light</button><button type="button" data-theme-set="system">System</button><button type="button" data-theme-set="dark">Dark</button></div></div>
<main>
<div class="stats"><div class="stat"><b>${rows.length}</b><span>atoms</span></div><div class="stat"><b>${rows.length - rows.filter((r) => r.legacy).length}</b><span>active</span></div><div class="stat"><b>${rows.filter((r) => r.legacy).length}</b><span>legacy</span></div><div class="stat"><b>${cats.length}</b><span>categories</span></div></div>
<div class="tools"><input class="search" type="search" placeholder="Search atoms or props" aria-label="Search atoms or props">
<div class="filters" role="group" aria-label="Category"><button type="button" aria-pressed="true" data-cat="">All</button>${cats.map((c) => `<button type="button" aria-pressed="false" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
<div class="grid">${rows.map(tile).join('\n')}</div>
<p class="empty" hidden>No atom matches.</p>
<p class="sub" style="color:var(--muted);font-size:12px;margin-top:24px">Read from src/atoms/catalog.ts. Design Studio lists atoms only under Create component, by name.</p>
</main>
<dialog aria-label="Atom details"><div class="d-body"></div></dialog>
${rows.map((r, i) => `<template id="d${i}">${detail(r)}</template>`).join('\n')}
<script>
(function(){
  var root=document.documentElement,btns=document.querySelectorAll('[data-theme-set]');
  function setTheme(t){if(t==='system')root.removeAttribute('data-theme');else root.setAttribute('data-theme',t);btns.forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.themeSet===t))});try{localStorage.setItem('atom-catalog-theme',t)}catch(e){}}
  var saved='system';try{saved=localStorage.getItem('atom-catalog-theme')||'system'}catch(e){}
  setTheme(saved);btns.forEach(function(b){b.addEventListener('click',function(){setTheme(b.dataset.themeSet)})});
  var q='',cat='',tiles=document.querySelectorAll('.tile'),empty=document.querySelector('.empty');
  function apply(){var n=0;tiles.forEach(function(t){var show=(!cat||t.dataset.cat===cat)&&t.dataset.search.indexOf(q)>=0;t.hidden=!show;if(show)n++});empty.hidden=n>0}
  document.querySelector('.search').addEventListener('input',function(e){q=e.target.value.toLowerCase();apply()});
  document.querySelectorAll('.filters button').forEach(function(b){b.addEventListener('click',function(){cat=b.dataset.cat;document.querySelectorAll('.filters button').forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});apply()})});
  var dlg=document.querySelector('dialog'),body=dlg.querySelector('.d-body'),last=null;
  function open(t){last=t;body.replaceChildren(document.getElementById('d'+t.dataset.i).content.cloneNode(true));dlg.showModal();body.scrollTop=0}
  tiles.forEach(function(t){t.addEventListener('click',function(){open(t)})});
  dlg.addEventListener('click',function(e){if(e.target===dlg||e.target.closest('[data-close]'))dlg.close()});
  dlg.addEventListener('close',function(){if(last)last.focus()});
})();
</script>
</body></html>
`;
}

/** Pure: audits one atom against the principles, from its catalog definition and the text of its source files. */
export function auditAtom(atom: string, def: any, sources: string[]): Finding[] {
  const out: Finding[] = [];
  const add = (rule: string, level: Level, message: string) => out.push({ atom, rule, level, message });
  const code = sources.map(stripComments).join('\n');
  const shape: Record<string, any> = def?.props?.shape ?? {};
  const slots: string[] = def?.slots ?? [];

  const state = [...new Set([...code.matchAll(STATE)].map((m) => m[1]))];
  if (state.length) add('A1', 'error', `fetches data or holds state (${state.join(', ')}); atoms are leaves or layout`);
  const usesChildren = /\bchildren\b/.test(code);
  if (!slots.length && usesChildren) add('A2', 'error', 'renders children but declares no slot');
  if (slots.length && !usesChildren) add('A2', 'warn', 'declares a slot but never renders children');
  const desc = String(def?.description ?? '');
  const cat = new RegExp(`^(?:Category:\\s*)?(${CATEGORIES.join('|')})\\b`).exec(desc);
  if (!cat) add('A3', 'warn', `description should start with a category (${CATEGORIES.join(', ')})`);
  if (cat?.[1] === 'Media' && Object.values(shape).some((s) => /link/i.test(describeOf(s))) && !Object.values(shape).some((s) => /image|video/i.test(describeOf(s))))
    add('A3', 'warn', 'categorised Media but its main field is a link: is it an Action?');

  for (const [name, schema] of Object.entries(shape)) {
    if (name === 'className') continue;
    if (baseType(schema) === 'string' && !/^(https?:|url|href|src)$/i.test(name))
      add('B1', 'warn', `"${name}" is free text: if an author writes it, make it a field schema (B1/B2)`);
  }
  if (/dangerouslySetInnerHTML/.test(code)) {
    const textField = Object.values(shape).some((s) => /single-line text/i.test(describeOf(s)));
    const richField = Object.values(shape).some((s) => /rich text/i.test(describeOf(s)));
    if (textField && !richField) add('B3', 'error', 'injects a single-line text field as raw HTML');
    else add('B3', 'warn', 'renders HTML with dangerouslySetInnerHTML: sanitize it or use SDK field rendering');
  }
  const palette = [...new Set([...code.matchAll(PALETTE)].map((m) => m[0]))];
  if (palette.length) add('C2', 'error', `fixed palette classes instead of tokens: ${palette.slice(0, 6).join(' ')}${palette.length > 6 ? ' …' : ''}`);
  const hex = [...new Set([...code.matchAll(HEX)].map((m) => m[0]))];
  if (hex.length) add('C2', 'error', `hex colours in code: ${hex.slice(0, 4).join(' ')}`);
  const dark = code.match(/\bdark:[\w[\]-]+/g) ?? [];
  if (dark.length) add('C3', 'error', `dark: variants follow the OS, not the page: ${[...new Set(dark)].slice(0, 4).join(' ')}`);
  if (!('className' in shape)) add('C4', 'warn', 'no className escape hatch');
  else if (!/extra|escape/i.test(describeOf(shape.className))) add('C4', 'warn', 'describe className as an escape hatch');
  return out;
}

/** Pure: what an atom's files import. Atoms render; they do not pull in libraries, server code or other components. */
export function auditImports(atom: string, files: { file: string; text: string }[], allow: Record<string, string> = {}): Finding[] {
  const out: Finding[] = [];
  const add = (rule: string, level: Level, message: string) => out.push({ atom, rule, level, message });
  const seen = new Set<string>();
  for (const { file, text } of files) {
    for (const m of stripComments(text).matchAll(IMPORT)) {
      const spec = m[1] ?? m[2] ?? m[3];
      if (!spec || seen.has(spec)) continue;
      seen.add(spec);
      const where = `${file} imports "${spec}"`;
      if (spec.startsWith('./')) continue;
      if (spec.startsWith('../')) { add('I2', 'warn', `${where}: reaches outside the atom's folder; compose atoms in the document, share code through a lib`); continue; }
      if (spec.startsWith('@/lib/')) continue;
      if (spec.startsWith('@/components/ui/')) { add('I2', 'warn', `${where}: builds on a UI-library primitive, whose own styling sits outside the atom's tokens; check it maps to --ds-* tokens`); continue; }
      if (spec.startsWith('@/components/atoms/')) { add('I2', 'warn', `${where}: an atom using another atom; compose them in the document instead`); continue; }
      if (spec.startsWith('@/components/')) { add('I1', 'error', `${where}: an atom must not depend on a code component`); continue; }
      if (spec.startsWith('@/')) { add('I2', 'warn', `${where}: outside atoms and lib`); continue; }
      if (SERVER_ONLY.test(spec)) { add('I1', 'error', `${where}: server-only code cannot run in an atom`); continue; }
      const pkg = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
      if (ALLOWED_PACKAGES.some((a) => (a.endsWith('/') ? spec.startsWith(a) : spec === a || pkg === a))) continue;
      if (pkg in allow) { if (!String(allow[pkg]).trim()) add('I1', 'warn', `${where}: allowed in atoms-check.json without a reason`); continue; }
      add('I1', 'error', `${where}: not on the allowed list; it adds weight and a look outside the design tokens (allow it in atoms-check.json with a reason)`);
    }
  }
  return out;
}

/** Pure: the quality of the contract. Design Studio's props panel and the AI composer read the schema, not the code. */
export function auditSchema(atom: string, def: any): Finding[] {
  const out: Finding[] = [];
  const add = (rule: string, level: Level, message: string) => out.push({ atom, rule, level, message });
  const shape: Record<string, any> = def?.props?.shape ?? {};
  const undescribed = Object.keys(shape).filter((n) => !describeOf(shape[n]).trim());
  if (undescribed.length) add('Z1', 'warn', `props without .describe(), so the composer has to guess: ${undescribed.join(', ')}`);
  const loose = Object.keys(shape).filter((n) => ['any', 'unknown'].includes(baseType(shape[n])));
  if (loose.length) add('Z2', 'error', `z.any() or z.unknown() accepts anything: ${loose.join(', ')}`);
  for (const [name, schema] of Object.entries(shape)) {
    const inner = unwrap(schema).inner;
    const keys = Object.keys(inner?.def?.shape ?? inner?.shape ?? {});
    if (typeOf(inner) === 'object' && keys.includes('value') && !fieldTypeOf(schema))
      add('Z3', 'warn', `"${name}" looks like a hand-made Sitecore field; use the SDK field schema so Studio shows a field control`);
  }
  if (def?.example === undefined) add('Z4', 'warn', 'no example: the composer and Studio start from an empty atom');
  else if (def?.props?.safeParse) {
    const r = def.props.safeParse(def.example);
    if (!r.success) add('Z4', 'error', `the example does not pass the atom's own schema: ${r.error.issues.map((i: any) => `${i.path.join('.') || '(props)'} ${i.message}`).slice(0, 3).join('; ')}`);
  }
  if (def?.version === undefined) add('Z5', 'warn', 'no version, so a schema change cannot be told apart from the previous contract');
  else if (!SEMVER.test(String(def.version))) add('Z5', 'error', `version "${def.version}" is not semver`);
  return out;
}

export type StructureInput = {
  catalogKeys: string[];
  registryKeys: string[] | null;
  lockKeys: string[] | null;
  dirs: Record<string, string[]>;
  indexText: string | null;
};

/** Pure: each atom must be wired in every place the SDK and the team read it from. */
export function auditStructure(s: StructureInput): Finding[] {
  const out: Finding[] = [];
  const add = (atom: string, rule: string, level: Level, message: string) => out.push({ atom, rule, level, message });
  const lower = (k: string) => k.toLowerCase();
  for (const key of s.catalogKeys) {
    if (s.registryKeys && !s.registryKeys.includes(key)) add(key, 'S1', 'error', 'in the catalog but not in the registry: documents using it render nothing');
    if (s.lockKeys && !s.lockKeys.includes(key)) add(key, 'S2', 'warn', 'missing from the lock file: regenerate the lock');
    const dir = Object.keys(s.dirs).find((d) => lower(d) === lower(key));
    if (!dir) { add(key, 'S3', 'warn', 'no source folder named after the atom; code rules were skipped'); continue; }
    const files = s.dirs[dir];
    for (const want of [`${dir}.tsx`, `${dir}.schema.ts`]) if (!files.includes(want)) add(key, 'S3', 'warn', `folder ${dir}/ has no ${want}`);
    if (s.indexText !== null && !new RegExp(`['"]\\./${dir}/`).test(s.indexText)) add(key, 'S4', 'warn', `not exported from the atoms index.ts`);
  }
  for (const key of s.registryKeys ?? []) if (!s.catalogKeys.includes(key)) add(key, 'S1', 'error', 'in the registry but not in the catalog');
  for (const key of s.lockKeys ?? [])
    if (!s.catalogKeys.includes(key)) add(key, 'V1', 'error', 'in the lock file but gone from the catalog: published components that use it render nothing; mark it legacy: true instead of removing it');
  for (const dir of Object.keys(s.dirs)) if (!s.catalogKeys.some((k) => lower(k) === lower(dir))) add(dir, 'S3', 'warn', 'folder without a catalog entry');
  return out;
}

/** Pure: classifies every contract change between two catalogs as breaking (V1), unversioned (V2) or compatible (V3). */
export function diffSignatures(before: Record<string, AtomSig>, after: Record<string, AtomSig>): Finding[] {
  const out: Finding[] = [];
  const add = (atom: string, rule: string, level: Level, message: string) => out.push({ atom, rule, level, message });
  for (const [atom, old] of Object.entries(before)) {
    const cur = after[atom];
    if (!cur) { add(atom, 'V1', 'error', 'atom removed: published components that use it render nothing; mark it legacy: true instead'); continue; }
    const breaking: string[] = [];
    const compatible: string[] = [];
    for (const slot of old.slots) if (!cur.slots.includes(slot)) breaking.push(`slot "${slot}" removed`);
    for (const [name, p] of Object.entries(old.props)) {
      const q = cur.props[name];
      if (!q) { breaking.push(`prop "${name}" removed or renamed`); continue; }
      if (p.type !== q.type || p.field !== q.field) breaking.push(`prop "${name}" changed type (${p.field ?? p.type} → ${q.field ?? q.type})`);
      if (p.optional && !q.optional) breaking.push(`prop "${name}" became required`);
      if (!p.optional && q.optional) compatible.push(`prop "${name}" became optional`);
      const gone = (p.values ?? []).filter((v) => q.values && !q.values.includes(v));
      if (gone.length) breaking.push(`prop "${name}" no longer allows ${gone.join(', ')}`);
      const added = (q.values ?? []).filter((v) => p.values && !p.values.includes(v));
      if (added.length) compatible.push(`prop "${name}" now also allows ${added.join(', ')}`);
    }
    for (const [name, q] of Object.entries(cur.props))
      if (!old.props[name]) (q.optional ? compatible : breaking).push(`prop "${name}" added${q.optional ? '' : ' as required'}`);
    for (const slot of cur.slots) if (!old.slots.includes(slot)) compatible.push(`slot "${slot}" added`);
    if (!old.legacy && cur.legacy) compatible.push('marked legacy');
    for (const b of breaking) add(atom, 'V1', 'error', `${b}: existing documents break; add a new prop instead`);
    for (const c of compatible) add(atom, 'V3', 'info', c);
    if (breaking.length + compatible.length) {
      if (cur.version === undefined) add(atom, 'V2', 'error', 'contract changed and the atom has no version: give it one');
      else if (cur.version === old.version) add(atom, 'V2', 'error', `contract changed but the version is still ${cur.version}: bump it`);
    }
  }
  for (const atom of Object.keys(after)) if (!before[atom]) add(atom, 'V3', 'info', 'new atom');
  return out;
}

/** Pure: validates one low-code document against the atom definitions. */
export function documentFaults(doc: any, defs: Record<string, any>): string[] {
  const faults: string[] = [];
  const at = (o: any, p: string) => p.split('/').filter(Boolean).reduce((x: any, k) => x?.[k], o);
  const read = (p: string) => at(doc?.state, p);
  const elements = doc?.elements ?? {};
  // `repeat` renders an element's children once per item of a state array; inside, `$item` reads the current item.
  const parent: Record<string, string> = {};
  for (const [k, el] of Object.entries<any>(elements)) for (const c of el.children ?? []) parent[c] = k;
  const repeatOf = (key: string): string | undefined => {
    const seen = new Set([key]);
    for (let p = parent[key]; p && !seen.has(p); p = parent[p]) { if (elements[p]?.repeat) return p; seen.add(p); }
  };
  const isItem = (v: any) => v && typeof v === 'object' && !Array.isArray(v) && ('$item' in v || '$index' in v);
  // The first item of the nearest repeat's array in the sample state: what `$item` is checked against.
  const sampleItem = (key: string, depth = 0): any => {
    const r = repeatOf(key);
    if (!r || depth > 16) return undefined;
    const sp = elements[r].repeat.statePath;
    const list = typeof sp === 'string' ? read(sp) : sp && '$item' in sp ? at(sampleItem(r, depth + 1), sp.$item) : undefined;
    return Array.isArray(list) ? list[0] : undefined;
  };
  if (!elements[doc?.root]) faults.push(`root "${doc?.root}" is not an element`);
  for (const [key, el] of Object.entries<any>(elements)) {
    const def = defs[el.type];
    if (!def) { faults.push(`${key}: unknown atom "${el.type}"`); continue; }
    if (el.repeat) {
      const sp = el.repeat.statePath;
      if (!(el.children ?? []).length) faults.push(`${key} (${el.type}): has "repeat" but no child to repeat`);
      if (sp && typeof sp === 'object' && '$item' in sp && !repeatOf(key)) faults.push(`${key} (${el.type}): repeat.statePath uses $item outside another repeat`);
      if (doc?.state && typeof sp === 'string' && !Array.isArray(read(sp))) faults.push(`${key} (${el.type}): repeat.statePath ${sp} is not an array in state`);
    }
    const raw = el.props ?? {};
    const item = sampleItem(key);
    for (const name of Object.keys(raw)) {
      if (def.props.shape && !(name in def.props.shape)) faults.push(`${key} (${el.type}): unknown prop "${name}"`);
      if (name === 'className' && raw[name]) faults.push(`${key} (${el.type}): uses className, which blanks the Design Studio canvas; use the atom's props`);
      const v = raw[name];
      if (doc?.state && v && typeof v === 'object' && '$state' in v && read(v.$state) === undefined) faults.push(`${key} (${el.type}): ${v.$state} has no value in state`);
      if (isItem(v) && !repeatOf(key)) faults.push(`${key} (${el.type}): ${name} reads $item/$index outside a repeat`);
      if (item !== undefined && v && typeof v === 'object' && '$item' in v && v.$item !== '' && at(item, v.$item) === undefined) faults.push(`${key} (${el.type}): $item ${v.$item} has no value in the first repeated item`);
    }
    const resolve = (v: any) => {
      if (v && typeof v === 'object' && !Array.isArray(v) && '$state' in v) return read(v.$state);
      if (isItem(v)) return '$index' in v ? 0 : v.$item === '' ? item : at(item, v.$item);
      return v;
    };
    // Bindings without sample state (a template, a mock, an empty list) cannot be checked: skip those props.
    const unchecked = new Set(Object.keys(raw).filter((n) => raw[n] && typeof raw[n] === 'object' && (('$state' in raw[n] && !doc?.state) || (isItem(raw[n]) && item === undefined))));
    const parsed = def.props.safeParse(Object.fromEntries(Object.entries(raw).map(([n, v]) => [n, resolve(v)])));
    if (!parsed.success) for (const i of parsed.error.issues) if (!unchecked.has(String(i.path[0]))) faults.push(`${key} (${el.type}): ${i.path.join('.') || '(props)'} ${i.message}`);
    if ((el.children ?? []).length && !(def.slots ?? []).length) faults.push(`${key} (${el.type}): has children but the atom has no slot`);
    for (const child of el.children ?? []) if (!doc.elements[child]) faults.push(`${key}: child "${child}" does not exist`);
  }
  return faults;
}

const app = process.cwd();
const fromApp = (...p: string[]) => pathToFileURL(path.join(app, ...p)).href;
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const opt = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const componentsOf = (catalog: any) => catalog?.data?.components ?? catalog?.components;
const signatures = (components: Record<string, any>) => Object.fromEntries(Object.entries(components).map(([k, d]) => [k, signatureOf(d)]));

/** Loads the catalog as it was at a git ref: copies the atom files into a scratch folder that still resolves the app's node_modules. */
async function signaturesAtRef(ref: string): Promise<Record<string, AtomSig>> {
  if (!/^[\w./~^@{}-]+$/.test(ref)) throw new Error(`not a git ref: ${ref}`);
  const git = (...a: string[]) => execFileSync('git', a, { cwd: app, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const prefix = git('rev-parse', '--show-prefix').trim();
  const sha = git('rev-parse', '--short', ref).trim();
  const files = git('ls-tree', '-r', '--name-only', '--full-tree', ref, '--', `${prefix}src/atoms`, `${prefix}src/components/atoms`).split('\n').filter(Boolean);
  if (!files.some((f) => f.endsWith('src/atoms/catalog.ts'))) throw new Error(`no src/atoms/catalog.ts at ${ref}`);
  const root = path.join(app, 'node_modules', '.cache', 'check-atoms', sha);
  try {
    for (const f of files) {
      const rel = f.slice(prefix.length);
      const dest = path.join(root, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      let text = git('show', `${ref}:${f}`);
      text = text.replace(/(['"])@\/([^'"]+)\1/g, (_m, q, p) => {
        const local = ['', '.ts', '.tsx', '/index.ts'].some((x) => fs.existsSync(path.join(root, 'src', p + x)) || files.includes(`${prefix}src/${p}${x}`));
        const target = local ? path.join(root, 'src', p) : path.join(app, 'src', p);
        let r = path.relative(path.dirname(dest), target).split(path.sep).join('/');
        if (!r.startsWith('.')) r = './' + r;
        return `${q}${r}${q}`;
      });
      fs.writeFileSync(dest, text);
    }
    const { catalog } = await import(pathToFileURL(path.join(root, 'src', 'atoms', 'catalog.ts')).href);
    return signatures(componentsOf(catalog));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function selfTest(): Promise<number> {
  const { z } = await import(fromApp('node_modules', 'zod', 'index.js')).catch(() => import('zod'));
  const text = z.object({ value: z.string() }).meta({ meta: { fieldType: 'Text' } }).describe('Sitecore Single-Line Text field.');
  const clean = {
    props: z.object({ text, size: z.enum(['sm', 'md']).optional().describe('Size.'), className: z.string().optional().describe('Optional extra classes (escape hatch).') }),
    description: 'Typography: a heading.', example: { text: { value: 'Hello' }, size: 'sm' }, slots: [], version: '1.0.0',
  };
  const cleanSrc = 'import { cn } from "@/lib/atoms-utils";\nimport type { P } from "./a.schema";\nexport function A({ text }) { return <h2 className="text-[color:var(--ds-color-text)]">{text?.value}</h2>; }';
  let bad = 0;
  const check = (label: string, ok: boolean) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) bad++; };
  const fires = (list: Finding[], rule: string, level: Level) => list.some((f) => f.rule === rule && f.level === level);

  check('clean atom passes the principles', auditAtom('Clean', clean, [cleanSrc]).length === 0);
  const principleCases: [string, any, string, Level][] = [
    ['A1', clean, cleanSrc + ' const [x] = useState(0);', 'error'],
    ['A2', clean, cleanSrc + ' function B({ children }) { return children; }', 'error'],
    ['A3', { ...clean, description: 'A heading.' }, cleanSrc, 'warn'],
    ['B1', { ...clean, props: clean.props.extend({ ariaLabel: z.string().optional() }) }, cleanSrc, 'warn'],
    ['B3', clean, cleanSrc + ' <div dangerouslySetInnerHTML={{ __html: text.value }} />', 'error'],
    ['C2', clean, cleanSrc + ' const c = "border-zinc-300";', 'error'],
    ['C3', clean, cleanSrc + ' const c = "dark:bg-zinc-950/30";', 'error'],
    ['C4', { ...clean, props: z.object({ text }) }, cleanSrc, 'warn'],
  ];
  for (const [rule, def, src, level] of principleCases) check(`${rule} ${level} fires`, fires(auditAtom('Seed', def, [src]), rule, level));

  const file = (t: string) => [{ file: 'a.tsx', text: cleanSrc + '\n' + t }];
  check('clean atom passes the import rules', auditImports('Clean', file('import { z } from "zod";\nimport Link from "next/link";\nimport { Text } from "@sitecore-content-sdk/nextjs";')).length === 0);
  check('I1 error fires for an unlisted package', fires(auditImports('Seed', file('import { motion } from "framer-motion";')), 'I1', 'error'));
  check('I1 error fires for a code component', fires(auditImports('Seed', file('import { Hero } from "@/components/hero/hero";')), 'I1', 'error'));
  check('I1 error fires for server-only code', fires(auditImports('Seed', file('import "server-only";')), 'I1', 'error'));
  check('I2 warn (not I1) for a UI-library primitive', (() => { const f = auditImports('Seed', file('import { Button } from "@/components/ui/button";')); return fires(f, 'I2', 'warn') && !fires(f, 'I1', 'error'); })());
  check('I2 warn fires for another atom', fires(auditImports('Seed', file('import { Icon } from "@/components/atoms/icon/icon";')), 'I2', 'warn'));
  check('I1 passes a package allowed with a reason', auditImports('Seed', file('import { motion } from "framer-motion";'), { 'framer-motion': 'brand motion' }).length === 0);

  check('clean atom passes the schema rules', auditSchema('Clean', clean).length === 0);
  check('Z1 warn fires for a prop without describe', fires(auditSchema('Seed', { ...clean, props: clean.props.extend({ size: z.enum(['sm']).optional() }) }), 'Z1', 'warn'));
  check('Z2 error fires for z.any()', fires(auditSchema('Seed', { ...clean, props: clean.props.extend({ data: z.any().describe('Anything.') }) }), 'Z2', 'error'));
  check('Z3 warn fires for a hand-made field', fires(auditSchema('Seed', { ...clean, props: clean.props.extend({ title: z.object({ value: z.string() }).describe('Title.') }) }), 'Z3', 'warn'));
  check('Z4 error fires for an example that fails', fires(auditSchema('Seed', { ...clean, example: { text: { value: 'x' }, size: 'xxl' } }), 'Z4', 'error'));
  check('Z5 error fires for a version that is not semver', fires(auditSchema('Seed', { ...clean, version: 'one' }), 'Z5', 'error'));

  const wired: StructureInput = { catalogKeys: ['Heading'], registryKeys: ['Heading'], lockKeys: ['Heading'], dirs: { heading: ['heading.tsx', 'heading.schema.ts'] }, indexText: 'export { h } from "./heading/heading.schema";' };
  check('clean structure passes', auditStructure(wired).length === 0);
  check('S1 error fires for an atom missing from the registry', fires(auditStructure({ ...wired, registryKeys: [] }), 'S1', 'error'));
  check('S2 warn fires for an atom missing from the lock', fires(auditStructure({ ...wired, lockKeys: [] }), 'S2', 'warn'));
  check('S3 warn fires for an orphan folder', fires(auditStructure({ ...wired, dirs: { ...wired.dirs, hero: ['hero.tsx'] } }), 'S3', 'warn'));
  check('S4 warn fires for an atom missing from index.ts', fires(auditStructure({ ...wired, indexText: '' }), 'S4', 'warn'));
  check('V1 error fires for an atom removed since the lock', fires(auditStructure({ ...wired, lockKeys: ['Heading', 'Quote'] }), 'V1', 'error'));

  const v1 = signatureOf(clean);
  const sig = (def: any) => ({ Heading: signatureOf(def) });
  check('identical catalogs have no diff', diffSignatures({ Heading: v1 }, { Heading: v1 }).length === 0);
  check('V1 fires for a removed atom', fires(diffSignatures({ Heading: v1 }, {}), 'V1', 'error'));
  check('V1 fires for a removed prop', fires(diffSignatures({ Heading: v1 }, sig({ ...clean, props: z.object({ text }), version: '2.0.0' })), 'V1', 'error'));
  check('V1 fires for a narrowed enum', fires(diffSignatures({ Heading: v1 }, sig({ ...clean, props: clean.props.extend({ size: z.enum(['sm']).optional() }), version: '2.0.0' })), 'V1', 'error'));
  check('V1 fires for a changed type', fires(diffSignatures({ Heading: v1 }, sig({ ...clean, props: clean.props.extend({ text: z.string() }), version: '2.0.0' })), 'V1', 'error'));
  check('V1 fires for a new required prop', fires(diffSignatures({ Heading: v1 }, sig({ ...clean, props: clean.props.extend({ tone: z.enum(['a']) }), version: '2.0.0' })), 'V1', 'error'));
  const addOptional = diffSignatures({ Heading: v1 }, sig({ ...clean, props: clean.props.extend({ tone: z.enum(['a']).optional() }), version: '1.1.0' }));
  check('an added optional prop is compatible (V3) and needs no V1', fires(addOptional, 'V3', 'info') && !fires(addOptional, 'V1', 'error') && !fires(addOptional, 'V2', 'error'));
  check('V2 fires for a change without a version bump', fires(diffSignatures({ Heading: v1 }, sig({ ...clean, props: clean.props.extend({ tone: z.enum(['a']).optional() }) })), 'V2', 'error'));

  const defs = { Heading: clean };
  const good = { root: 'r', state: { fields: { t: { value: 'x' } } }, elements: { r: { type: 'Heading', props: { text: { $state: '/fields/t' } } } } };
  check('clean document passes', documentFaults(good, defs).length === 0);
  check('a document without state skips bindings but still checks values', documentFaults({ root: 'r', elements: { r: { type: 'Heading', props: { text: { $state: '/fields/t' } } } } }, defs).length === 0 && documentFaults({ root: 'r', elements: { r: { type: 'Heading', props: { text: { $state: '/fields/t' }, size: 'xxl' } } } }, defs).length > 0);
  const docCases: [string, any][] = [
    ['unknown atom', { ...good, elements: { r: { type: 'Nope', props: {} } } }],
    ['bad enum', { ...good, elements: { r: { type: 'Heading', props: { text: { $state: '/fields/t' }, size: 'xxl' } } } }],
    ['missing binding', { ...good, elements: { r: { type: 'Heading', props: { text: { $state: '/fields/none' } } } } }],
    ['children without slot', { ...good, elements: { r: { type: 'Heading', props: { text: { $state: '/fields/t' } }, children: ['r'] } } }],
  ];
  for (const [name, doc] of docCases) check(`document: ${name} is caught`, documentFaults(doc, defs).length > 0);
  const listDefs = { Heading: clean, Box: { props: z.object({}), slots: ['default'] } };
  const row = (titlePath: string) => ({ type: 'Heading', props: { text: { $item: titlePath } } });
  const list = (extra: any = {}) => ({ root: 'l', state: { fields: { Cards: [{ id: 'a', fields: { t: { value: 'A' } } }] } }, elements: { l: { type: 'Box', props: {}, repeat: { statePath: '/fields/Cards', key: 'id' }, children: ['r'] }, r: row('fields/t') }, ...extra });
  check('a repeat over a state array with $item rows passes', documentFaults(list(), listDefs).length === 0);
  check('a repeat with an empty list skips the $item check', documentFaults({ ...list(), state: { fields: { Cards: [] } } }, listDefs).length === 0);
  const listCases: [string, any][] = [
    ['$item outside a repeat', { root: 'r', elements: { r: row('fields/t') } }],
    ['$item with no value in the item', { ...list(), elements: { ...list().elements, r: row('fields/none') } }],
    ['repeat over a non-array', { ...list(), state: { fields: { Cards: { value: 'x' } } } }],
    ['repeat without a child', { ...list(), elements: { l: { ...list().elements.l, children: [] } } }],
    ['nested $item statePath outside a repeat', { ...list(), elements: { l: { ...list().elements.l, repeat: { statePath: { $item: 'fields/x' } } }, r: row('fields/t') } }],
  ];
  for (const [name, doc] of listCases) check(`document: ${name} is caught`, documentFaults(doc, listDefs).length > 0);
  const rows = catalogRows({ Heading: clean, Old: { ...clean, legacy: true, description: 'Typography: <b>old</b>.' } });
  check('catalog lists every atom with its category, version and enum values', rows.length === 2 && rows[0].category === 'Typography' && rows[0].version === '1.0.0' && rows[0].props.some((p) => (p.values?.length ?? 0) > 0));
  check('catalog flags legacy atoms and escapes HTML', rows[1].legacy && catalogPage(rows, 'html').includes('&lt;b&gt;old') && !catalogPage(rows, 'html').includes('<b>old') && catalogPage(rows, 'md').includes('**legacy**'));
  console.log(bad ? `${bad} self-test failure(s)` : 'self-test passed');
  return bad ? 1 : 0;
}

async function main(): Promise<number> {
  if (flag('--self-test')) return selfTest();
  const skip = new Set(flag('--doc-only') ? ['principles', 'structure', 'imports', 'schema'] : (opt('--skip') ?? '').split(',').filter(Boolean));
  let components: Record<string, any>;
  let sdkValidate: ((d: unknown) => { valid: boolean; error?: { formatted?: string } }) | undefined;
  try {
    components = componentsOf((await import(fromApp('src', 'atoms', 'catalog.ts'))).catalog);
    if (!components) throw new Error('src/atoms/catalog.ts exports no components');
  } catch (err) {
    console.error(`Run this from the head app folder. ${(err as Error).message}`);
    return 2;
  }
  const catalogOut = opt('--catalog');
  if (catalogOut) {
    let appName: string | undefined;
    try { appName = JSON.parse(fs.readFileSync(path.join(app, 'package.json'), 'utf8')).name; } catch { /* the name is optional */ }
    const page = catalogPage(catalogRows(components), /\.md$/i.test(catalogOut) ? 'md' : 'html', { app: appName, generated: new Date().toISOString().slice(0, 10) });
    fs.writeFileSync(catalogOut, page);
    console.log(`wrote ${catalogOut}: ${Object.keys(components).length} atoms`);
    return 0;
  }
  try {
    // The SDK's structural check lives in the content package's public "./atoms" export, a dependency of @sitecore-content-sdk/nextjs.
    const req = createRequire(path.join(app, 'node_modules', '@sitecore-content-sdk', 'nextjs', 'package.json'));
    ({ validateAtomsDocument: sdkValidate } = await import(pathToFileURL(req.resolve('@sitecore-content-sdk/content/atoms')).href));
  } catch (err) {
    if (args.includes('--doc')) console.error(`note: the SDK's validateAtomsDocument could not be loaded (${(err as Error).message.split('\n')[0]}); schema checks still run`);
  }

  const read = (...p: string[]) => { const f = path.join(app, ...p); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
  let allow: Record<string, string> = {};
  try { allow = JSON.parse(read('atoms-check.json') ?? '{}').allowImports ?? {}; } catch (err) { console.error(`atoms-check.json: ${(err as Error).message}`); return 2; }
  const atomsDir = path.join(app, opt('--atoms-dir') ?? path.join('src', 'components', 'atoms'));
  const dirs: Record<string, string[]> = {};
  if (fs.existsSync(atomsDir))
    for (const d of fs.readdirSync(atomsDir, { withFileTypes: true })) if (d.isDirectory()) dirs[d.name] = fs.readdirSync(path.join(atomsDir, d.name));
  const findings: Finding[] = [];

  if (!skip.has('structure')) {
    const registry = read('src', 'atoms', 'registry.tsx');
    const block = registry ? /components\s*:\s*\{([\s\S]*?)\}\s*,\s*actions/.exec(registry)?.[1] ?? registry : null;
    const lock = read('.sitecore', 'atoms.lock.json');
    findings.push(...auditStructure({
      catalogKeys: Object.keys(components),
      registryKeys: block ? [...block.matchAll(/^\s*(\w+)\s*:\s*\(/gm)].map((m) => m[1]) : null,
      lockKeys: lock ? Object.keys(JSON.parse(lock).atoms ?? {}) : null,
      dirs,
      indexText: fs.existsSync(path.join(atomsDir, 'index.ts')) ? fs.readFileSync(path.join(atomsDir, 'index.ts'), 'utf8') : null,
    }));
  }
  for (const [key, def] of Object.entries(components)) {
    const dir = Object.keys(dirs).find((d) => d.toLowerCase() === key.toLowerCase());
    const files = dir ? dirs[dir].filter((f) => /\.tsx?$/.test(f) && !/\.(test|spec)\./.test(f)).map((f) => ({ file: `${dir}/${f}`, text: fs.readFileSync(path.join(atomsDir, dir, f), 'utf8') })) : [];
    if (!skip.has('principles')) findings.push(...auditAtom(key, def, files.filter((f) => !/\.schema\./.test(f.file)).map((f) => f.text)));
    if (!skip.has('imports')) findings.push(...auditImports(key, files, allow));
    if (!skip.has('schema')) findings.push(...auditSchema(key, def));
  }

  const current = signatures(components);
  const snapshotOut = opt('--snapshot');
  if (snapshotOut) fs.writeFileSync(snapshotOut, JSON.stringify({ generated: new Date().toISOString(), atoms: current }, null, 2));
  const diffFrom = opt('--diff');
  let diffSummary = '';
  if (diffFrom) {
    try {
      const before = fs.existsSync(diffFrom) ? JSON.parse(fs.readFileSync(diffFrom, 'utf8')).atoms : await signaturesAtRef(diffFrom);
      const changes = diffSignatures(before, current);
      findings.push(...changes);
      const breaking = changes.filter((c) => c.level === 'error').length;
      diffSummary = changes.length ? `${changes.length} contract change(s) since ${diffFrom}, ${breaking} breaking` : `contract unchanged since ${diffFrom}`;
    } catch (err) {
      console.error(`--diff ${diffFrom}: ${(err as Error).message}`);
      return 2;
    }
  }

  const docResults: { doc: string; faults: string[]; unchecked?: boolean }[] = [];
  const docs: string[] = [];
  args.forEach((a, i) => { if (args[i - 1] === '--doc') docs.push(a); });
  for (const ref of docs) {
    let doc: any;
    try { doc = /^https?:/.test(ref) ? JSON.parse(await (await fetch(ref)).text()) : JSON.parse(fs.readFileSync(ref, 'utf8')); }
    catch (err) { docResults.push({ doc: ref, faults: [`could not read: ${(err as Error).message}`] }); continue; }
    const faults = documentFaults(doc, components);
    const sdk = sdkValidate?.(doc);
    if (sdk && !sdk.valid) faults.unshift(`SDK: ${sdk.error?.formatted ?? 'invalid'}`);
    docResults.push({ doc: ref, faults, unchecked: !doc?.state });
  }

  if (flag('--json')) console.log(JSON.stringify({ findings, documents: docResults }, null, 2));
  else {
    const atoms = [...new Set([...Object.keys(components), ...findings.map((f) => f.atom)])];
    for (const key of flag('--doc-only') ? [] : atoms) {
      const f = findings.filter((x) => x.atom === key);
      const n = (l: Level) => f.filter((x) => x.level === l).length;
      console.log(`${key}: ${f.length ? `${n('error')} error(s), ${n('warn')} warning(s)${n('info') ? `, ${n('info')} note(s)` : ''}` : 'clean'}`);
      for (const x of f) console.log(`  ${x.level === 'error' ? '✗' : x.level === 'warn' ? '!' : 'i'} ${x.rule} ${x.message}`);
    }
    for (const d of docResults) { console.log(`document ${d.doc.split('/').slice(-3).join('/')}: ${d.faults.length ? d.faults.length + ' fault(s)' : 'valid'}${d.unchecked ? ' (no sample state: bindings not checked)' : ''}`); d.faults.forEach((f) => console.log(`  ✗ ${f}`)); }
    // Last, so the answer to "did the contract change?" is not buried under the per-atom audit above it.
    if (diffSummary) console.log(`\n${diffSummary}`);
  }
  const errors = findings.filter((f) => f.level === 'error').length + docResults.reduce((n, d) => n + d.faults.length, 0);
  const warns = findings.filter((f) => f.level === 'warn').length;
  return errors || (flag('--strict') && warns) ? 1 : 0;
}

process.exit(await main());
