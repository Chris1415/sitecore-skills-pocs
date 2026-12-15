// Parse Sitecore layout XML (__Renderings / __Final Renderings) and resolve rendering order.
// __Final Renderings is stored as a DELTA over the shared __Renderings (p:before / p:after / p:d),
// so order is resolved here and must still be confirmed on a live read.
import { normId } from './scs.mjs';

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`(?:^|\\s)${name.replace(/[:]/g, '\\:')}="([^"]*)"`));
  return m ? m[1] : undefined;
};
// &amp; last: decoding it first would turn &amp;lt; into <
const decode = (s) => (s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

export const DEFAULT_DEVICE = 'fe5d7fdf-89c0-4d99-9aa3-b5fbd009c9f3';

/** Renderings of the Default device (else the first device), in document order, with their delta markers. */
export function parseLayout(xml) {
  if (!xml || !xml.includes('<r')) return { delta: false, renderings: [] };
  const delta = /p:p="1"/.test(xml);
  // migrated layouts can list another device first: read the Default device when it is there
  const devices = [...xml.matchAll(/<d\b([^>]*?)(?:\/>|>([\s\S]*?)<\/d>)/g)].map((m) => ({ id: normId(attr(m[1], 'id') ?? ''), body: m[2] ?? '' }));
  const def = devices.find((d) => d.id === DEFAULT_DEVICE);
  // a delta that only touches another device changes nothing on the Default device
  if (delta && devices.length && !def) return { delta, renderings: [] };
  const dev = def ?? devices[0];
  // without a device element the renderings sit directly in the root: drop its opening tag, or it pairs with
  // the first closing </r> and swallows a rendering
  const scope = dev ? dev.body : xml.replace(/^\s*(?:<\?xml[^>]*\?>\s*)?<r\b(?![^>]*\b(?:uid|id)=)[^>]*[^/>]>|^\s*(?:<\?xml[^>]*\?>\s*)?<r>/, '');
  // personalization rules (<rls>) nest <rule>, <condition> and <action> elements that carry uid and s:id:
  // replace each block with a marker, wherever it sits among the rendering's child elements
  const body = scope.replace(/<rls>[\s\S]*?<\/rls>/g, '<cc:rls/>');
  const out = [];
  let anon = 0;
  // <r .../> or <r ...>body</r>; a body of <p:d /> deletes the rendering in a delta
  const re = /<r\b([^>]*?)(?:\/>|>([\s\S]*?)<\/r>)/g;
  let m;
  while ((m = re.exec(body))) {
    const tag = m[1];
    if (/xmlns:p=/.test(tag)) continue;
    const uid = attr(tag, 'uid');
    const rid = attr(tag, 's:id') ?? attr(tag, 'id');
    if (!uid && !rid) continue;
    out.push({
      // a rendering without a uid still renders; it just cannot be targeted by a delta
      uid: uid ? normId(uid) : `no-uid-${(anon += 1)}`,
      renderingId: normId(rid),
      placeholder: decode(attr(tag, 's:ph') ?? attr(tag, 'ph')),
      datasource: decode(attr(tag, 's:ds') ?? attr(tag, 'ds')),
      params: decode(attr(tag, 's:par') ?? attr(tag, 'par')),
      before: decode(attr(tag, 'p:before')),
      after: decode(attr(tag, 'p:after')),
      deleted: attr(tag, 'p:d') === '1' || /<p:d\s*\/>/.test(m[2] ?? ''),
      personalized: /<cc:rls\/>/.test(m[2] ?? '') || undefined,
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
