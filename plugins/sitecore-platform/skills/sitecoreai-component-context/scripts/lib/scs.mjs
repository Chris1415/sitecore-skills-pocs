// Read-only reader for Sitecore Content Serialization (SCS) item files (*.yml).
// SCS writes one regular shape, so a small line parser is enough and keeps the skill dependency-free.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const TEMPLATE_TEMPLATE = 'ab86861a-6030-46c5-b394-e8f99e8b87db';
export const TEMPLATE_FIELD = '455a3e98-a627-4b40-8035-e683a0331ac7';
export const TEMPLATE_SECTION = 'e269fbb5-3750-427a-9149-7aa950b49301';

export const normId = (v) => String(v ?? '').trim().replace(/^\{|\}$/g, '').toLowerCase();
export const isGuid = (v) => /^\{?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\}?$/i.test(String(v ?? '').trim());
export const nameOf = (path) => String(path).split('/').pop();
export const parentPath = (path) => String(path).split('/').slice(0, -1).join('/');

function unquote(raw) {
  const s = raw.trim();
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    return s.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) return s.slice(1, -1).replace(/''/g, "'");
  return s;
}

/** Parse one SCS item file into { id, parent, template, path, branchId, shared, unversioned, versions }. */
export function parseScs(text) {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const item = { shared: {}, unversioned: {}, versions: {} };
  let section = null; // 'shared' | 'lang'
  let lang = null; let version = null; let inVersions = false;
  let pending = null; // { target, hint, id }
  let block = null; // { indent, lines, target, hint }

  const flushBlock = () => {
    if (!block) return;
    block.target[block.hint] = block.lines.join('\n').replace(/\n+$/, '');
    block = null;
  };
  const targetFor = () => {
    if (section === 'shared') return item.shared;
    if (section === 'lang' && lang) {
      if (inVersions && version != null) {
        item.versions[lang] ??= {};
        item.versions[lang][version] ??= {};
        return item.versions[lang][version];
      }
      item.unversioned[lang] ??= {};
      return item.unversioned[lang];
    }
    return null;
  };

  for (const line of lines) {
    if (block) {
      const ind = line.match(/^ */)[0].length;
      if (line.trim() === '' || ind >= block.indent) {
        block.lines.push(line.trim() === '' ? '' : line.slice(block.indent));
        continue;
      }
      flushBlock();
    }
    if (/^---\s*$/.test(line) || line.trim() === '') continue;
    let m;
    if ((m = line.match(/^(ID|Parent|Template|Path|BranchID):\s*(.*)$/))) {
      const key = { ID: 'id', Parent: 'parent', Template: 'template', Path: 'path', BranchID: 'branchId' }[m[1]];
      item[key] = key === 'path' ? unquote(m[2]) : normId(unquote(m[2]));
      continue;
    }
    if (/^SharedFields:/.test(line)) { section = 'shared'; continue; }
    if (/^Languages:/.test(line)) { section = 'lang'; continue; }
    if ((m = line.match(/^- Language:\s*(.*)$/))) { lang = unquote(m[1]); inVersions = false; version = null; continue; }
    if (/^\s+Versions:\s*$/.test(line)) { inVersions = true; continue; }
    if (/^\s+Fields:\s*$/.test(line) && section === 'lang' && !/^\s{4,}/.test(line)) { inVersions = false; continue; }
    if ((m = line.match(/^\s*- Version:\s*(\d+)/))) { version = Number(m[1]); continue; }
    if ((m = line.match(/^\s*- ID:\s*(.*)$/))) { pending = { id: normId(unquote(m[1])) }; continue; }
    if ((m = line.match(/^\s*Hint:\s*(.*)$/)) && pending) { pending.hint = unquote(m[1]); continue; }
    if ((m = line.match(/^(\s*)Value:\s*(.*)$/)) && pending) {
      const target = targetFor();
      const hint = pending.hint ?? pending.id;
      if (target) {
        const raw = m[2];
        // block scalar header: | or >, with an optional chomping sign and indentation digit in either order
        const head = raw.trim().match(/^[|>](?:([1-9])[-+]?|[-+]([1-9])?)?$/);
        if (head) {
          block = { indent: m[1].length + Number(head[1] ?? head[2] ?? 2), lines: [], target, hint };
        } else {
          target[hint] = unquote(raw);
        }
      }
      pending = null;
      continue;
    }
  }
  flushBlock();
  return item;
}

/** Latest version's fields per language, merged over the unversioned fields. */
export function languageFields(item) {
  const out = {};
  const langs = new Set([...Object.keys(item.unversioned), ...Object.keys(item.versions)]);
  for (const l of langs) {
    const vers = item.versions[l] ?? {};
    const latest = Object.keys(vers).map(Number).sort((a, b) => b - a)[0];
    out[l] = { ...(item.unversioned[l] ?? {}), ...(latest != null ? vers[latest] : {}) };
  }
  return out;
}

export function walkYml(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    if (e === 'node_modules' || e.startsWith('.git')) continue;
    const p = join(dir, e);
    const st = statSync(p);
    if (st.isDirectory()) walkYml(p, acc);
    else if (e.endsWith('.yml')) acc.push(p);
  }
  return acc;
}

/**
 * Load every item under one or more roots. Returns { byId, byPath, items, duplicates }.
 * A file reached twice (overlapping roots) is read once; a second file with an id already seen is left out
 * and named in `duplicates`, so nothing is counted twice.
 */
export function loadItems(roots) {
  const items = [];
  const byId = new Map();
  const seenFiles = new Set();
  const duplicates = [];
  for (const root of roots) {
    for (const file of walkYml(root)) {
      if (seenFiles.has(file)) continue;
      seenFiles.add(file);
      const it = parseScs(readFileSync(file, 'utf8'));
      if (!it.id || !it.path) continue;
      it.file = file;
      const first = byId.get(it.id);
      if (first) { duplicates.push({ id: it.id, kept: first.file, ignored: file }); continue; }
      byId.set(it.id, it);
      items.push(it);
    }
  }
  const byPath = new Map(items.map((i) => [i.path.toLowerCase(), i]));
  return { items, byId, byPath, duplicates };
}

export const childrenOf = (items, path) => {
  const p = path.toLowerCase();
  return items.filter((i) => parentPath(i.path).toLowerCase() === p);
};
export const descendantsOf = (items, path) => {
  const p = `${path.toLowerCase()}/`;
  return items.filter((i) => i.path.toLowerCase().startsWith(p));
};
