// node --test scripts/__tests__/component-context.test.mjs
// Fixtures are built at run time from a fictional site ("Acme"), so no real tenant content is committed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseScs, languageFields } from '../lib/scs.mjs';
import { parseLayout, resolveOrder, parseParams } from '../lib/layout.mjs';

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const run = (script, args) => spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { encoding: 'utf8' });

const G = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const B = (n) => `{${G(n).toUpperCase()}}`;
const TEMPLATE = 'ab86861a-6030-46c5-b394-e8f99e8b87db';
const SECTION = 'e269fbb5-3750-427a-9149-7aa950b49301';
const FIELD = '455a3e98-a627-4b40-8035-e683a0331ac7';

function yml({ id, parent = G(999), template = G(998), path, shared = {}, langs = {} }) {
  const L = ['---', `ID: "${id}"`, `Parent: "${parent}"`, `Template: "${template}"`, `Path: "${path}"`];
  const fieldLines = (obj, ind) => Object.entries(obj).flatMap(([hint, v]) => {
    const pad = ' '.repeat(ind);
    const val = String(v).includes('\n') ? [`${pad}  Value: |`, ...String(v).split('\n').map((l) => `${pad}    ${l}`)] : [`${pad}  Value: "${v}"`];
    return [`${pad}- ID: "${G(Math.floor(Math.random() * 1e6))}"`, `${pad}  Hint: ${hint}`, ...val];
  });
  if (Object.keys(shared).length) L.push('SharedFields:', ...fieldLines(shared, 0));
  if (Object.keys(langs).length) {
    L.push('Languages:');
    for (const [lang, fields] of Object.entries(langs)) {
      L.push(`- Language: ${lang}`, '  Versions:', '  - Version: 1', '    Fields:', ...fieldLines(fields, 4));
    }
  }
  return `${L.join('\n')}\n`;
}

const LAYOUT_SHARED = `<r xmlns:p="p" xmlns:s="s" p:p="1">
  <d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}">
    <r uid="${B(501)}" p:before="*" s:id="${B(10)}" s:ds="${B(60)}" s:ph="/headless-main" />
    <r uid="${B(502)}">
      <rls>
        <ruleset><rule uid="${B(700)}"><actions><a uid="X" s:id="${B(701)}" /></actions></rule></ruleset>
      </rls>
    </r>
    <r uid="${B(503)}" p:after="r[@uid='${B(501)}']" s:id="${B(11)}" s:ds="local:/Data/Quote" s:par="FieldNames=${B(80)}&amp;Columns=3" s:ph="/headless-main" />
    <r uid="${B(504)}" p:after="*[1=2]" s:id="${B(12)}" s:ph="/headless-main" />
  </d>
</r>`;

function buildFixture() {
  const root = mkdtempSync(join(tmpdir(), 'cc-fixture-'));
  const w = (rel, item) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, yml(item)); };
  const T = '/sitecore/templates/Project/Acme';
  const S = '/sitecore/content/Acme/acme';
  // templates
  w('t/Hero.yml', { id: G(20), template: TEMPLATE, path: `${T}/Hero`, shared: { '__Base template': B(21) } });
  w('t/Hero/Content.yml', { id: G(22), template: SECTION, path: `${T}/Hero/Content` });
  w('t/Hero/Content/Headline.yml', { id: G(23), template: FIELD, path: `${T}/Hero/Content/Headline`, shared: { Type: 'Single-Line Text', __Sortorder: 100 }, langs: { en: { Title: 'Headline', '__Short description': 'One line' } } });
  w('t/Hero/Content/Image.yml', { id: G(24), template: FIELD, path: `${T}/Hero/Content/Image`, shared: { Type: 'Image', __Sortorder: 200 } });
  w('t/Base.yml', { id: G(21), template: TEMPLATE, path: `${T}/Base`, shared: { '__Base template': B(888) } });
  w('t/Base/Meta.yml', { id: G(25), template: SECTION, path: `${T}/Base/Meta` });
  w('t/Base/Meta/Eyebrow.yml', { id: G(26), template: FIELD, path: `${T}/Base/Meta/Eyebrow`, shared: { Type: 'Single-Line Text', Shared: '1' } });
  w('t/Hero/__Standard Values.yml', { id: G(27), template: G(20), path: `${T}/Hero/__Standard Values`, shared: { Eyebrow: 'Welcome' } });
  // renderings
  w('r/Hero.yml', { id: G(10), path: '/sitecore/layout/Renderings/Project/Acme/Hero', shared: { componentName: 'Hero', 'Datasource Template': `${T}/Hero` } });
  w('r/Quote.yml', { id: G(11), path: '/sitecore/layout/Renderings/Project/Acme/Quote', shared: { componentName: 'Quote' } });
  w('r/Cta.yml', { id: G(12), path: '/sitecore/layout/Renderings/Project/Acme/Cta', shared: { componentName: 'Cta' } });
  w('r/Footer.yml', { id: G(13), path: '/sitecore/layout/Renderings/Project/Acme/Footer', shared: { componentName: 'Footer' } });
  // renderings of another site in the same collection: not offered on this site
  w('r/Other.yml', { id: G(14), path: '/sitecore/layout/Renderings/Project/Other/Other', shared: { componentName: 'Other' } });
  w('r/HeroBanner.yml', { id: G(15), path: '/sitecore/layout/Renderings/Project/Other/HeroBanner', shared: { componentName: 'HeroBanner' } });
  // site
  w('s/Presentation.yml', { id: G(30), path: `${S}/Presentation` });
  w('s/Home.yml', { id: G(31), path: `${S}/Home`, template: G(44), shared: { 'Page Design': B(33), __Renderings: LAYOUT_SHARED } });
  w('s/Home/About.yml', { id: G(32), path: `${S}/Home/About`, template: G(40), langs: { en: { '__Final Renderings': `<r xmlns:p="p" xmlns:s="s" p:p="1"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}"><r uid="${B(601)}" s:id="${B(12)}" s:ph="headless-main" /><r uid="${B(602)}" s:id="${B(12)}" s:ph="/headless-main" /></d></r>` } } });
  w('s/Home/Data/Quote.yml', { id: G(60), path: `${S}/Home/Data/Quote`, shared: { __Renderings: LAYOUT_SHARED } });
  w('s/AR.yml', { id: G(34), path: `${S}/Presentation/Available Renderings/Page Content`, shared: { Renderings: `${B(10)}\n${B(11)}\n${B(12)}` } });
  w('s/PD.yml', { id: G(33), path: `${S}/Presentation/Page Designs/Default`, shared: { PartialDesigns: B(35) } });
  w('s/PartialFooter.yml', { id: G(35), path: `${S}/Presentation/Partial Designs/Footer`, shared: { __Renderings: `<r xmlns:p="p" xmlns:s="s"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}"><r uid="${B(801)}" s:id="${B(13)}" s:ph="headless-footer" /></d></r>` } });
  w('s/HV.yml', { id: G(36), path: `${S}/Presentation/Headless Variants/Quote` });
  w('s/HV/Wide.yml', { id: G(80), path: `${S}/Presentation/Headless Variants/Quote/Wide` });
  // page template with a base layout on its standard values; a page that only inherits it
  w('t/Page.yml', { id: G(40), template: TEMPLATE, path: `${T}/Page` });
  w('t/Page/__Standard Values.yml', { id: G(41), template: G(40), path: `${T}/Page/__Standard Values`, shared: { __Renderings: `<r xmlns:p="p" xmlns:s="s"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}"><r uid="${B(901)}" s:id="${B(10)}" s:ph="headless-main" /></d></r>` } });
  w('s/Home/Inherit.yml', { id: G(42), path: `${S}/Home/Inherit`, template: G(40) });
  w('s/Home/Delta.yml', { id: G(43), path: `${S}/Home/Delta`, template: G(40), langs: { en: { '__Final Renderings': `<r xmlns:p="p" xmlns:s="s" p:p="1"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}"><r uid="${B(902)}" p:after="r[@uid='${B(901)}']" s:id="${B(12)}" s:ph="headless-main" /></d></r>` } } });
  // a page template whose standard values carry a final layout for en; a page that has none of its own
  w('t/Landing.yml', { id: G(45), template: TEMPLATE, path: `${T}/Landing` });
  w('t/Landing/__Standard Values.yml', { id: G(46), template: G(45), path: `${T}/Landing/__Standard Values`, shared: { __Renderings: `<r xmlns:p="p" xmlns:s="s"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}"><r uid="${B(911)}" s:id="${B(10)}" s:ph="headless-main" /></d></r>` }, langs: { en: { '__Final Renderings': `<r xmlns:p="p" xmlns:s="s" p:p="1"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}"><r uid="${B(912)}" p:after="r[@uid='${B(911)}']" s:id="${B(11)}" s:ph="headless-main" /></d></r>` } } });
  w('s/Home/SvFinal.yml', { id: G(47), path: `${S}/Home/SvFinal`, template: G(45), langs: { en: { Title: 'Landing' } } });
  // a body partial whose datasource is relative to each page (page:), as partial designs do
  w('s/PartialBody.yml', { id: G(64), path: `${S}/Presentation/Partial Designs/Body`, shared: { __Renderings: `<r xmlns:p="p" xmlns:s="s"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}"><r uid="${B(802)}" s:id="${B(11)}" s:ph="headless-main" s:ds="page:/Data/Quote" /></d></r>` } });
  w('s/PD2.yml', { id: G(65), path: `${S}/Presentation/Page Designs/Article`, shared: { PartialDesigns: `${B(64)}|${B(35)}` } });
  // design-driven page: no layout of its own, its template is mapped to a page design
  w('t/Article.yml', { id: G(48), template: TEMPLATE, path: `${T}/Article` });
  w('s/PDRoot.yml', { id: G(49), path: `${S}/Presentation/Page Designs`, shared: { TemplatesMapping: encodeURIComponent(`${B(48)}=${B(65)}`) } });
  w('s/Home/Article.yml', { id: G(57), path: `${S}/Home/Article`, template: G(48), langs: { en: { Title: 'Article' } } });
  // a page pointing at a datasource the snapshot lacks; a probe page named by --scaffolding
  w('s/Home/Broken.yml', { id: G(58), path: `${S}/Home/Broken`, template: G(40), langs: { en: { '__Final Renderings': `<r xmlns:p="p" xmlns:s="s" p:p="1"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}"><r uid="${B(921)}" s:id="${B(11)}" s:ph="headless-main" s:ds="${S}/Data/Missing" /></d></r>` } } });
  w('s/Home/_probe.yml', { id: G(59), path: `${S}/Home/_probe`, template: G(40) });
  // a list rendering whose Datasource Template is a branch: branch → $name (real template) → default row
  w('r/List.yml', { id: G(16), path: '/sitecore/layout/Renderings/Project/Acme/List', shared: { componentName: 'List', 'Datasource Template': '/sitecore/templates/Branches/Acme/List', ComponentQuery: 'query { item { children { results { name } } } }' } });
  w('t/ListFolder.yml', { id: G(53), template: TEMPLATE, path: `${T}/List folder` });
  w('b/List.yml', { id: G(54), template: '35e75c72-4985-4e09-88c3-0eac6cd1e64f', path: '/sitecore/templates/Branches/Acme/List' });
  w('b/List/name.yml', { id: G(55), template: G(53), path: '/sitecore/templates/Branches/Acme/List/$name' });
  w('b/List/name/Row.yml', { id: G(56), template: G(52), path: '/sitecore/templates/Branches/Acme/List/$name/Row 1' });
  w('s/Data/List1.yml', { id: G(61), template: G(53), path: `${S}/Data/List/One` });
  w('s/Data/List1/R1.yml', { id: G(62), template: G(52), path: `${S}/Data/List/One/R1` });
  w('s/Data/List1/R2.yml', { id: G(63), template: G(52), path: `${S}/Data/List/One/R2` });
  // a list component: datasource instances of Hero with child rows
  w('s/Data/Hero1.yml', { id: G(50), template: G(20), path: `${S}/Data/Hero/One` });
  w('s/Data/Hero1/Row.yml', { id: G(51), template: G(52), path: `${S}/Data/Hero/One/Row` });
  w('t/Row.yml', { id: G(52), template: TEMPLATE, path: `${T}/Row` });
  // head app
  const app = join(root, 'app', 'src', 'components');
  mkdirSync(join(app, 'Hero'), { recursive: true });
  writeFileSync(join(app, 'Hero', 'Hero.tsx'), 'export const Default = ({ fields, params }) => fields.Headline && params?.Theme;\nexport const Split = () => null;\n');
  mkdirSync(join(app, 'lib'), { recursive: true });
  writeFileSync(join(app, 'lib', 'x.ts'), 'export const x = 1;\n');
  mkdirSync(join(app, 'Orphan'), { recursive: true });
  writeFileSync(join(app, 'Orphan', 'Orphan.tsx'), 'export default function Orphan() { return null; }\n');
  // a kebab-case folder: the component is named by its file, as the component map does
  mkdirSync(join(app, 'hero-banner'), { recursive: true });
  writeFileSync(join(app, 'hero-banner', 'HeroBanner.tsx'), 'export const Default = () => null;\n');
  mkdirSync(join(root, 'app', '.sitecore'), { recursive: true });
  writeFileSync(join(root, 'app', '.sitecore', 'component-map.ts'), "export const componentMap = new Map([\n  ['Quote', { ...Quote }],\n]);\n");
  return { root, app: join(root, 'app') };
}

test('parseScs reads shared, versioned and block values', () => {
  const it = parseScs(yml({ id: G(1), path: '/a/b', shared: { Renderings: `${B(2)}\n${B(3)}` }, langs: { en: { Title: 'Hi' } } }));
  assert.equal(it.path, '/a/b');
  assert.equal(it.shared.Renderings.split('\n').length, 2);
  assert.equal(languageFields(it).en.Title, 'Hi');
});

test('layout: delta order, personalization rules dropped and flagged, unmatched selector appends', () => {
  const { renderings } = parseLayout(LAYOUT_SHARED);
  assert.equal(renderings.length, 4, 'rule actions inside <rls> are not renderings');
  assert.equal(renderings[1].personalized, true);
  const order = resolveOrder([], renderings).filter((r) => r.renderingId).map((r) => r.renderingId.slice(-2));
  assert.deepEqual(order, ['10', '11', '12']);
  assert.equal(parseParams('FieldNames=%7BX%7D&Columns=3').FieldNames, '{X}');
});

test('layout: a <p:d /> child element in a delta deletes the rendering (as SCS writes it)', () => {
  const base = resolveOrder([], parseLayout(LAYOUT_SHARED).renderings);
  const delta = parseLayout(`<r xmlns:p="p" xmlns:s="s" p:p="1"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}">
    <r
      uid="${B(503)}">
      <p:d />
    </r>
    <r uid="${B(505)}" p:after="r[@uid='${B(501)}']" s:id="${B(11)}" s:ph="headless-main" />
  </d></r>`);
  assert.equal(delta.renderings[0].deleted, true);
  const out = resolveOrder(base, delta.renderings);
  assert.ok(!out.some((r) => r.uid === G(503)), 'deleted');
  assert.deepEqual(out.filter((r) => r.renderingId).map((r) => r.uid.slice(-3)), ['501', '505', '504']);
});

test('layout: Default device read first, personalization after a sibling, a rendering without uid kept', () => {
  const xml = `<r xmlns:p="p" xmlns:s="s"><d id="{46D2F427-4CE5-4E1F-BA10-EF3636F43534}"><r uid="${B(701)}" s:id="${B(11)}" s:ph="main" /></d><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}">
    <r uid="${B(702)}" s:id="${B(10)}" s:ph="headless-main"><mvt /><rls><ruleset><rule uid="${B(703)}"><actions><action uid="${B(704)}" s:id="${B(12)}" /></actions></rule></ruleset></rls></r>
    <r s:id="${B(12)}" s:ph="headless-main" />
  </d></r>`;
  const { renderings } = parseLayout(xml);
  assert.deepEqual(renderings.map((r) => r.renderingId.slice(-2)), ['10', '12'], 'Default device, rule actions are not renderings');
  assert.equal(renderings[0].personalized, true, 'flag survives a sibling element before <rls>');
  assert.match(renderings[1].uid, /^no-uid-/);
  assert.equal(resolveOrder([], renderings).length, 2);
});

test('inventory: renderings, inherited fields, designs, variants, page stories, app cross-check', () => {
  const { root, app } = buildFixture();
  const out = join(root, 'inv.json');
  const r = run('inventory.mjs', ['--items', root, '--app', app, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const inv = JSON.parse(readFileSync(out, 'utf8'));
  const hero = inv.renderings.find((x) => x.componentName === 'Hero');
  assert.deepEqual(hero.datasourceTemplate.fields.map((f) => f.name), ['Headline', 'Image', 'Eyebrow']);
  assert.equal(hero.datasourceTemplate.fields.find((f) => f.name === 'Eyebrow').standardValue, 'Welcome');
  assert.equal(hero.datasourceTemplate.fields[0].helpShort, 'One line');
  assert.deepEqual(hero.datasourceTemplate.unresolvedBaseTemplates, [`{${G(888)}}`]);
  const site = inv.sites[0];
  assert.equal(site.root, '/sitecore/content/Acme/acme');
  assert.deepEqual(site.availableRenderings[0].renderings, ['Hero', 'Quote', 'Cta']);
  assert.deepEqual(site.partialDesigns.find((x) => x.name === 'Footer').renderings.map((x) => x.rendering), ['Footer']);
  assert.deepEqual(site.headlessVariants[0].variants.map((v) => v.name), ['Wide']);
  const home = site.pages.find((p) => p.path.endsWith('/Home'));
  const story = home.layouts.shared.renderings;
  assert.deepEqual(story.map((x) => x.rendering), ['Hero', 'Quote', 'Cta']);
  assert.equal(story[1].variant, 'Wide');
  assert.equal(story[1].datasource, '/sitecore/content/Acme/acme/Home/Data/Quote');
  assert.deepEqual(story[1].params, { Columns: '3' });
  assert.ok(!site.pages.some((p) => p.path.includes('/Data/')), 'datasources under Data are not pages');
  const about = site.pages.find((p) => p.path.endsWith('/About'));
  assert.equal(about.warnings.length, 1, 'same rendering twice in one placeholder is flagged');
  assert.deepEqual(inv.app.codeWithoutRendering, ['Orphan']);
  assert.deepEqual(inv.app.components.find((c) => c.name === 'Hero').paramsReadInComponent, ['Theme']);
  assert.deepEqual(inv.app.otherEntries, ['lib']);
  const inherit = site.pages.find((p) => p.path.endsWith('/Inherit'));
  assert.deepEqual(inherit.layouts.shared.renderings.map((x) => x.rendering), ['Hero'], 'layout from template standard values');
  const delta = site.pages.find((p) => p.path.endsWith('/Delta'));
  assert.deepEqual(delta.layouts.en.renderings.map((x) => x.rendering), ['Hero', 'Cta'], 'page delta over the template layout');
  assert.equal(hero.datasourceTemplate.childRows[0].template, '/sitecore/templates/Project/Acme/Row');
  assert.equal(home.pageDesign, '/sitecore/content/Acme/acme/Presentation/Page Designs/Default');
  assert.equal(hero.datasourceTemplate.instances, 1, 'template standard values are not a datasource');
  assert.equal(hero.datasourceTemplate.childRows[0].perDatasource, 1);
  assert.ok(inv.app.components.some((c) => c.name === 'HeroBanner'), 'kebab-case folder named by its file');
  assert.ok(!inv.app.renderingWithoutCode.includes('HeroBanner'));
  assert.ok(!inv.app.renderingWithoutCode.includes('Quote'), 'a component-map key counts as code');
  assert.deepEqual(inv.app.renderingWithoutCode, ['Cta', 'Footer', 'List', 'Other']);
  assert.equal(site.startItemFrom, 'child item named Home');
  const article = site.pages.find((p) => p.path.endsWith('/Article'));
  assert.ok(article, 'a page with no layout of its own but a mapped page design is a page');
  assert.equal(article.pageDesignFrom, 'template mapping');
  assert.deepEqual(article.designRenderings.map((x) => [x.rendering, x.from]), [['Quote', 'Body'], ['Footer', 'Footer']], 'partial design components are part of the story, in partial order');
  assert.equal(article.designRenderings[0].datasource, '/sitecore/content/Acme/acme/Home/Article/Data/Quote', 'page: resolves against the page, not the partial');
  assert.match(article.warnings.join(' '), /\[design\] Quote \(from Body\) points at a datasource that is not in the snapshot/);
  assert.deepEqual(home.designRenderings.map((x) => x.rendering), ['Footer']);
  assert.ok(inv.renderings.find((x) => x.componentName === 'Footer').usedOn.some((p) => p.endsWith('/Article')), 'design components count as used');
  const broken = site.pages.find((p) => p.path.endsWith('/Broken'));
  assert.match(broken.warnings.join(' '), /datasource that is not in the snapshot/);
  const list = inv.renderings.find((x) => x.componentName === 'List');
  assert.equal(list.datasourceTemplate.path, '/sitecore/templates/Project/Acme/List folder', 'branch resolved to the template it creates');
  assert.deepEqual(list.datasourceTemplate.branch.defaultRows.map((r) => r.name), ['Row 1']);
  assert.equal(list.datasourceTemplate.childRows[0].perDatasource, 2);
  assert.match(list.componentQuery, /children/);
  const svFinal = site.pages.find((p) => p.path.endsWith('/SvFinal'));
  assert.deepEqual(svFinal.layouts.en.renderings.map((x) => x.rendering), ['Hero', 'Quote'], 'final layout from template standard values');
  assert.equal(svFinal.layouts.en.source, 'template standard values __Renderings + template standard values __Final Renderings');
});

test('inventory: the start item comes from Site Grouping; a site without one is reported, never dropped silently', () => {
  const { root } = buildFixture();
  const S = '/sitecore/content/Acme/acme';
  // a second site whose start item is not called Home
  const w = (rel, item) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, yml(item)); };
  w('b/Presentation.yml', { id: G(70), path: '/sitecore/content/Acme/beta/Presentation' });
  w('b/SG.yml', { id: G(71), path: '/sitecore/content/Acme/beta/Settings/Site Grouping/beta', shared: { StartItem: B(72), SiteName: 'beta' } });
  w('b/Start.yml', { id: G(72), path: '/sitecore/content/Acme/beta/Start', template: G(40) });
  const out = join(root, 'inv.json');
  const r = run('inventory.mjs', ['--items', root, '--site', '/sitecore/content/Acme/beta/', '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const site = JSON.parse(readFileSync(out, 'utf8')).sites[0];
  assert.equal(site.startItem, '/sitecore/content/Acme/beta/Start');
  assert.deepEqual(site.pages[0].layouts.shared.renderings.map((x) => x.rendering), ['Hero']);
  assert.match(site.warnings.join(' '), /no Available Renderings/);
  // a Presentation folder with no start item at all
  w('c/Presentation.yml', { id: G(73), path: '/sitecore/content/Acme/gamma/Presentation' });
  const all = run('inventory.mjs', ['--items', root, '--out', out]);
  assert.equal(all.status, 0);
  assert.match(all.stderr, /gamma has a Presentation folder but no start item/);
  const none = mkdtempSync(join(tmpdir(), 'cc-none-'));
  writeFileSync(join(none, 'P.yml'), yml({ id: G(74), path: '/sitecore/content/X/x/Presentation' }));
  const z = run('inventory.mjs', ['--items', none, '--out', join(none, 'inv.json')]);
  assert.equal(z.status, 1, 'no site found exits 1');
  void S;
});

test('inventory: --scaffolding marks named probe pages', () => {
  const { root } = buildFixture();
  const out = join(root, 'inv.json');
  assert.equal(run('inventory.mjs', ['--items', root, '--scaffolding', '_probe', '--out', out]).status, 0);
  const probe = JSON.parse(readFileSync(out, 'utf8')).sites[0].pages.find((p) => p.path.endsWith('/_probe'));
  assert.equal(probe.scaffolding, true);
});

test('inventory: unknown site exits 1, missing --items exits 2', () => {
  const { root } = buildFixture();
  assert.equal(run('inventory.mjs', ['--items', root, '--site', '/sitecore/content/Nope']).status, 1);
  assert.equal(run('inventory.mjs', []).status, 2);
});

test('inventory: scaffolding datasources stay out of row counts; linked items of real datasources', () => {
  const { root } = buildFixture();
  const S = '/sitecore/content/Acme/acme';
  const w = (rel, item) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, yml(item)); };
  // a Hero datasource with three demo rows under a Components Preview page
  w('s/Home/CP.yml', { id: G(90), path: `${S}/Home/Components Preview`, template: G(40) });
  w('s/Home/CP/Data/H.yml', { id: G(91), template: G(20), path: `${S}/Home/Components Preview/Data/Hero` });
  for (const n of [92, 93, 94]) w(`s/Home/CP/Data/H/${n}.yml`, { id: G(n), template: G(52), path: `${S}/Home/Components Preview/Data/Hero/R${n}` });
  // a Hero datasource in the site's Data folder that only the probe page uses
  w('s/Data/Hero2.yml', { id: G(95), template: G(20), path: `${S}/Data/Hero/Demo` });
  w('s/Data/Hero2/R.yml', { id: G(96), template: G(52), path: `${S}/Data/Hero/Demo/R` });
  w('s/Home/_probe.yml', { id: G(59), path: `${S}/Home/_probe`, template: G(40), shared: { __Renderings: `<r xmlns:p="p" xmlns:s="s"><d id="{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}"><r uid="${B(931)}" s:id="${B(10)}" s:ph="headless-main" s:ds="${B(95)}" /></d></r>` } });
  // the Quote datasource Home uses picks two items, in this order
  w('s/Home/Data/Quote.yml', { id: G(60), path: `${S}/Home/Data/Quote`, shared: { Picks: `${B(57)}|${B(50)}`, Note: 'plain text' } });
  const out = join(root, 'inv.json');
  const r = run('inventory.mjs', ['--items', root, '--scaffolding', '_probe', '--out', out, '--md']);
  assert.equal(r.status, 0, r.stderr);
  const inv = JSON.parse(readFileSync(out, 'utf8'));
  const hero = inv.renderings.find((x) => x.componentName === 'Hero').datasourceTemplate;
  assert.equal(hero.instances, 1, 'demo and probe-only datasources are not counted');
  assert.equal(hero.excludedAsScaffolding, 2);
  assert.equal(hero.childRows[0].perDatasource, 1);
  const quote = inv.renderings.find((x) => x.componentName === 'Quote');
  const ds = quote.realDatasources.find((d) => d.path.endsWith('/Home/Data/Quote'));
  assert.deepEqual(ds.linked.Picks.map((t) => t.name), ['Article', 'One'], 'linked items in stored order');
  assert.equal(ds.linked.Note, undefined, 'text is not a link');
  assert.match(r.stdout, /Quote · Picks → Article, One/);
});

test('inventory: params the code reads with no field on the parameters template', () => {
  const { root, app } = buildFixture();
  const T = '/sitecore/templates/Project/Acme';
  const w = (rel, item) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, yml(item)); };
  let inv = join(root, 'inv.json');
  assert.equal(run('inventory.mjs', ['--items', root, '--app', app, '--out', inv]).status, 0);
  let hero = JSON.parse(readFileSync(inv, 'utf8')).app.components.find((c) => c.name === 'Hero');
  assert.deepEqual(hero.paramsWithoutTemplateField, ['Theme']);
  assert.equal(hero.parametersTemplateIncomplete, true, 'no parameters template at all: check live');
  // a parameters template that defines Theme; a helper the component imports reads Mode and Styles
  w('r/Hero.yml', { id: G(10), path: '/sitecore/layout/Renderings/Project/Acme/Hero', shared: { componentName: 'Hero', 'Datasource Template': `${T}/Hero`, 'Parameters Template': `${T}/Hero Params` } });
  w('t/HP.yml', { id: G(97), template: TEMPLATE, path: `${T}/Hero Params` });
  w('t/HP/S.yml', { id: G(98), template: SECTION, path: `${T}/Hero Params/Settings` });
  w('t/HP/S/Theme.yml', { id: G(99), template: FIELD, path: `${T}/Hero Params/Settings/Theme`, shared: { Type: 'Droplink' } });
  mkdirSync(join(app, 'src', 'lib'), { recursive: true });
  writeFileSync(join(app, 'src', 'lib', 'hero-params.ts'), "export const mode = (params) => params?.Mode === '1' && params.Styles;\n");
  writeFileSync(join(app, 'src', 'components', 'Hero', 'Hero.tsx'), "import { mode } from 'lib/hero-params';\nexport const Default = ({ fields, params }) => fields.Headline && params?.Theme && mode(params);\n");
  const r = run('inventory.mjs', ['--items', root, '--app', app, '--out', inv, '--md']);
  assert.equal(r.status, 0, r.stderr);
  hero = JSON.parse(readFileSync(inv, 'utf8')).app.components.find((c) => c.name === 'Hero');
  assert.deepEqual(hero.paramsReadInImports, ['Mode', 'Styles']);
  assert.deepEqual(hero.paramsWithoutTemplateField, ['Mode'], 'Theme is on the template, Styles is a platform param');
  assert.equal(hero.parametersTemplateIncomplete, undefined);
  assert.match(r.stdout, /Hero reads params with no field on its parameters template: Mode/);
});

// ── check-guide ──────────────────────────────────────────────────────────────
const REF = (name, comp, extra = '') => `# ${name} (\`${comp}\`)

**Summary:** A thing.

**Screenshot:** none taken (no live access).

## Use when
- Always.

## Do not use when
- Sometimes → use \`Cta\` instead.

## Placement
- headless-main

## Fields (datasource template \`${comp}\`)
| Field | Type | Required | Guidance | Length / format | Example |
|---|---|---|---|---|---|
| Headline | Single-Line Text | Yes | Say it | 1 line | Hello |

## Variants
None.

## Rendering parameters / styles
- None.

## Look and feel
Big.

## Gotchas
- None known.
${extra}
_Source: src/components/${comp}/${comp}.tsx · extracted 2026-12-15_
`;
const STRUCT = `# Site structure

**Summary:** How pages are built.

## Page template
Page.

## Placeholders
headless-main.

## Typical page stories
1. Home: Hero → Cta.

_Source: serialization · extracted 2026-12-15_
`;
const SKILLMD = (rows) => `# Acme Components

## When to use
Composing Acme pages.

## Procedure
1. Read references/_site-structure.md.

## Quality checks
- Fine.

## Component index
| Reference | Component | Job | Variants |
|---|---|---|---|
| \`references/_site-structure.md\` | Site structure | Read first | - |
${rows.map((r) => `| \`references/${r}.md\` | ${r} | job | None |`).join('\n')}

_Generated on 2026-12-15._
`;
function guide(files) {
  const dir = mkdtempSync(join(tmpdir(), 'cc-guide-'));
  mkdirSync(join(dir, 'references'), { recursive: true });
  for (const [rel, body] of Object.entries(files)) writeFileSync(join(dir, rel), body);
  return dir;
}
const good = () => ({
  'SKILL.md': SKILLMD(['hero', 'cta']),
  'references/_site-structure.md': STRUCT,
  'references/hero.md': REF('Hero', 'Hero'),
  'references/cta.md': REF('CTA', 'Cta'),
});

test('check-guide: a good guide passes', () => {
  const r = run('check-guide.mjs', [guide(good())]);
  assert.equal(r.status, 0, r.stdout);
});

test('check-guide: each broken guide fails with its rule', () => {
  const cases = [
    ['G004', { 'SKILL.md': SKILLMD(['hero', 'cta']).replace('## Procedure', '## Steps') }],
    ['G010', { 'references/hero.png': 'x' }],
    ['G011', { 'SKILL.md': SKILLMD(['hero', 'cta', 'ghost']) }],
    ['G012', { 'references/orphan.md': REF('Orphan', 'Orphan') }],
    ['G021', { 'references/hero.md': REF('Hero', 'Hero').replace('**Summary:**', 'Summary') }],
    ['G022', { 'references/hero.md': REF('Hero', 'Hero').replace(/_Source.*_/, '') }],
    ['G024', { 'references/hero.md': REF('Hero', 'Hero').replace('## Gotchas', '## Notes') }],
    ['G025', { 'references/hero.md': REF('Hero', 'Hero').replace('(`Hero`)', '') }],
    ['G001', { 'SKILL.md': SKILLMD(['hero', 'cta']) }, ['--target', 'claude']],
    ['G012', { 'references/orphan.md': REF('Orphan', 'Orphan'), 'SKILL.md': `${SKILLMD(['hero', 'cta'])}\nSee also \`references/orphan.md\`.\n`.replace('## Component index', '## Notes\n`references/orphan.md`\n\n## Component index') }],
  ];
  for (const [rule, patch, extra = []] of cases) {
    const files = { ...good(), ...patch };
    const r = run('check-guide.mjs', [guide(files), ...extra]);
    assert.equal(r.status, 1, `${rule}: ${r.stdout}`);
    assert.match(r.stdout, new RegExp(rule), rule);
  }
});

test('check-guide: screenshot line, next move, publishing claims', () => {
  const warns = (patch) => run('check-guide.mjs', [guide({ ...good(), ...patch })]).stdout;
  assert.doesNotMatch(warns({}), /G02[69]|G03[45]/, 'the good guide has none of these warnings');
  assert.match(warns({ 'references/hero.md': REF('Hero', 'Hero').replace(/\*\*Screenshot:\*\*.*\n/, '') }), /G029/);
  assert.match(warns({ 'references/hero.md': REF('Hero', 'Hero').replace('none taken (no live access)', '`screens/hero.jpg` (live)') }), /G035 .*screens\/hero\.jpg/);
  assert.doesNotMatch(warns({ 'references/hero.md': REF('Hero', 'Hero').replace('**Screenshot:** none taken', '**Screenshots:** none taken') }), /G029/, 'two screenshots on one line');
  assert.match(warns({ 'references/hero.md': REF('Hero', 'Hero', '- Too few images.\n') .replace('- Sometimes → use `Cta` instead.', '- Too few images.') }), /G026/);
  assert.doesNotMatch(warns({ 'references/hero.md': REF('Hero', 'Hero').replace('- Sometimes → use `Cta` instead.', '- Too few images → no alternative: leave it out.') }), /G026|G028/);
  assert.match(warns({ 'references/hero.md': REF('Hero', 'Hero', '- Changes reach live only after a production redeploy.\n') }), /G034/);
  for (const ok of ['- Cached long-term; refreshed on publish (#nav-long-life).\n', '- A change needs a redeploy (ADR-12 § 5).\n', '- Cached for a while (unverified).\n']) {
    assert.doesNotMatch(warns({ 'references/hero.md': REF('Hero', 'Hero', ok) }), /G034/, ok);
  }
});

test('check-guide: coverage against the inventory', () => {
  const { root } = buildFixture();
  const inv = join(root, 'inv.json');
  run('inventory.mjs', ['--items', root, '--out', inv]);
  const r = run('check-guide.mjs', [guide({ ...good(), 'references/ghost.md': REF('Ghost', 'Ghost'), 'SKILL.md': SKILLMD(['hero', 'cta', 'ghost']) }), '--inventory', inv]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /G030 .*`Quote`/, 'offered component without a reference');
  assert.match(r.stdout, /G030 .*`Footer`/, 'partial-design component without a reference');
  assert.match(r.stdout, /G031 .*`Ghost`/, 'invented component');
  const o = run('check-guide.mjs', [guide({ ...good(), 'references/other.md': REF('Other', 'Other'), 'SKILL.md': SKILLMD(['hero', 'cta', 'other']) }), '--inventory', inv]);
  assert.match(o.stdout, /G033 .*`Other`/, 'a rendering of another site');
  assert.doesNotMatch(o.stdout, /G033 .*`(Hero|Cta)`/, 'offered components are on the site');
  const v = run('check-guide.mjs', [guide({ ...good(), 'references/hero.md': REF('Hero', 'Hero').replace('## Variants\nNone.', '## Variants\n| Variant | When | Look |\n|---|---|---|\n| Zoomy | x | y |') }), '--inventory', inv]);
  assert.match(v.stdout, /G032 .*Zoomy/, 'variant that the site does not have');
  const named = run('check-guide.mjs', [guide({ ...good(), 'references/hero.md': REF('Hero', 'Hero').replace('## Variants\nNone.', '## Variants\n| Name | When | Look |\n|---|---|---|\n| Default | x | y |') }), '--inventory', inv]);
  assert.doesNotMatch(named.stdout, /G032/, 'a header called Name is a header, not a variant');
  const two = JSON.parse(readFileSync(inv, 'utf8'));
  two.sites.push({ ...two.sites[0], root: '/other' });
  writeFileSync(inv, JSON.stringify(two));
  assert.equal(run('check-guide.mjs', [guide(good()), '--inventory', inv]).status, 2, 'several sites need --site');
});
