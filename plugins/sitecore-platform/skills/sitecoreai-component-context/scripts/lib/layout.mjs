// Parse Sitecore layout XML (__Renderings / __Final Renderings) and resolve rendering order.
// __Final Renderings is stored as a DELTA over the shared __Renderings (p:before / p:after / p:d),
// so order is resolved here and must still be confirmed on a live read.
import { normId } from './scs.mjs';

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`(?:^|\\s)${name.replace(/[:]/g, '\\:')}="([^"]*)"`));
  return m ? m[1] : undefined;
};
const decode = (s) => (s ?? '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');

/** Renderings of the first device, in document order, with their delta markers. */
export function parseLayout(xml) {
  if (!xml || !xml.includes('<r')) return { delta: false, renderings: [] };
  const delta = /p:p="1"/.test(xml);
  const dev = xml.match(/<d\b[^>]*>([\s\S]*?)<\/d>/);
  // personalization rules (<rls>) nest their own <r> elements: drop them, keep a flag on the rendering
  const body = (dev ? dev[1] : xml).replace(/>\s*<rls>[\s\S]*?<\/rls>/g, ' cc:personalized="1">');
  const out = [];
  const re = /<r\b([^>]*?)\/?>/g;
  let m;
  let first = true;
  while ((m = re.exec(body))) {
    const tag = m[1];
    if (first && /xmlns:p=/.test(tag)) { first = false; continue; }
    first = false;
    const uid = attr(tag, 'uid');
    if (!uid) continue;
    out.push({
      uid: normId(uid),
      renderingId: normId(attr(tag, 's:id') ?? attr(tag, 'id')),
      placeholder: decode(attr(tag, 's:ph') ?? attr(tag, 'ph')),
      datasource: decode(attr(tag, 's:ds') ?? attr(tag, 'ds')),
      params: decode(attr(tag, 's:par') ?? attr(tag, 'par')),
      before: decode(attr(tag, 'p:before')),
      after: decode(attr(tag, 'p:after')),
      deleted: attr(tag, 'p:d') === '1',
      personalized: attr(tag, 'cc:personalized') === '1' || undefined,
    });
  }
  return { delta, renderings: out };
}

const uidInSelector = (sel) => {
  const m = String(sel ?? '').match(/@uid='\{?([0-9a-fA-F-]{36})\}?'/);
  return m ? m[1].toLowerCase() : null;
};

/** Apply a delta over a base list. Unmatched selectors append, as Sitecore does. */
export function resolveOrder(base, deltaList) {
  const list = base.map((r) => ({ ...r }));
  for (const d of deltaList) {
    const idx = list.findIndex((r) => r.uid === d.uid);
    if (d.deleted) { if (idx >= 0) list.splice(idx, 1); continue; }
    if (idx < 0 && !d.renderingId) continue; // modifies a rendering the base does not hold
    let entry = d;
    if (idx >= 0) {
      entry = { ...list[idx], ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined && v !== '')) };
      if (!d.before && !d.after) { list[idx] = entry; continue; }
      list.splice(idx, 1);
    }
    if (d.before === '*') { list.unshift(entry); continue; }
    const target = uidInSelector(d.before) ?? uidInSelector(d.after);
    const at = target ? list.findIndex((r) => r.uid === target) : -1;
    if (at >= 0) list.splice(d.before ? at : at + 1, 0, entry);
    else list.push(entry);
  }
  return list;
}

export function parseParams(par) {
  const out = {};
  for (const part of String(par ?? '').split('&')) {
    if (!part) continue;
    const [k, ...v] = part.split('=');
    let val = v.join('=');
    try { val = decodeURIComponent(val.replace(/\+/g, ' ')); } catch { /* keep raw */ }
    out[k] = val;
  }
  return out;
}
