// node --test scripts/__tests__/component-context.test.mjs
// Fixtures are built at run time from a fictional site ("Acme"), so no real tenant content is committed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseScs, languageFields } from '../lib/scs.mjs';
import { parseLayout, resolveOrder, parseParams } from '../lib/layout.mjs';

const SCRIPTS = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const run = (script, args) => spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { encoding: 'utf8' });

// the inventory is never written into an input folder, so every test writes it to a folder of its own
const outPath = () => join(mkdtempSync(join(tmpdir(), 'cc-out-')), 'inv.json');
const writeItems = (root) => (rel, item) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, yml(item)); };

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
  const out = outPath();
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
  const out = outPath();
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
  const zOut = outPath();
  const z = run('inventory.mjs', ['--items', none, '--out', zOut]);
  assert.equal(z.status, 1, 'no site found exits 1');
  assert.ok(!existsSync(zOut), 'a run that found no site writes no inventory');
  void S;
});

test('inventory: --scaffolding marks named probe pages', () => {
  const { root } = buildFixture();
  const out = outPath();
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
  const out = outPath();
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
  let inv = outPath();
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
  assert.match(warns({ 'references/hero.md': REF('Hero', 'Hero', '- Too few images.\n') .replace('- Sometimes → use `Cta` instead.', '- Too few images.') }), /G026/);
  assert.doesNotMatch(warns({ 'references/hero.md': REF('Hero', 'Hero').replace('- Sometimes → use `Cta` instead.', '- Too few images → no alternative: leave it out.') }), /G026|G028/);
  assert.match(warns({ 'references/hero.md': REF('Hero', 'Hero', '- Changes reach live only after a production redeploy.\n') }), /G034/);
  for (const ok of ['- Cached long-term; refreshed on publish (#nav-long-life).\n', '- A change needs a redeploy (ADR-12 § 5).\n', '- Cached for a while (unverified).\n']) {
    assert.doesNotMatch(warns({ 'references/hero.md': REF('Hero', 'Hero', ok) }), /G034/, ok);
  }
});

test('check-guide: coverage against the inventory', () => {
  const { root } = buildFixture();
  const inv = outPath();
  assert.equal(run('inventory.mjs', ['--items', root, '--out', inv]).status, 0);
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

// ── regressions found by review, 2026-12-15 ──────────────────────────────────
const DEV = '{FE5D7FDF-89C0-4D99-9AA3-B5FBD009C9F3}';
const layout = (inner, delta = false) => `<r xmlns:p="p" xmlns:s="s"${delta ? ' p:p="1"' : ''}><d id="${DEV}">${inner}</d></r>`;

// one collection, two sites, each with its own rendering called "Hero" and its own Cards datasources
function buildTwoSites() {
  const root = mkdtempSync(join(tmpdir(), 'cc-two-'));
  const w = writeItems(root);
  const T = '/sitecore/templates/Project/Duo';
  w('t/Cards.yml', { id: G(120), template: TEMPLATE, path: `${T}/Cards` });
  w('t/Cards/Content.yml', { id: G(121), template: SECTION, path: `${T}/Cards/Content` });
  w('t/Cards/Content/Title.yml', { id: G(122), template: FIELD, path: `${T}/Cards/Content/Title`, shared: { Type: 'Single-Line Text' } });
  w('t/Card.yml', { id: G(123), template: TEMPLATE, path: `${T}/Card` });
  w('r/a/Hero.yml', { id: G(110), path: '/sitecore/layout/Renderings/Project/Duo/Alpha/Hero', shared: { componentName: 'AlphaHero' } });
  w('r/b/Hero.yml', { id: G(111), path: '/sitecore/layout/Renderings/Project/Duo/Beta/Hero', shared: { componentName: 'BetaHero' } });
  w('r/Cards.yml', { id: G(112), path: '/sitecore/layout/Renderings/Project/Duo/Cards', shared: { componentName: 'Cards', 'Datasource Template': `${T}/Cards` } });
  w('r/Bare.yml', { id: G(113), path: '/sitecore/layout/Renderings/Project/Duo/Bare', shared: { Placeholders: 'x' } });
  let n = 200;
  for (const [site, hero, sources, rows] of [['alpha', 110, 1, 2], ['beta', 111, 3, 6]]) {
    const S = `/sitecore/content/Duo/${site}`;
    w(`${site}/P.yml`, { id: G(n += 1), path: `${S}/Presentation` });
    w(`${site}/AR.yml`, { id: G(n += 1), path: `${S}/Presentation/Available Renderings/Page Content`, shared: { Renderings: `${B(hero)}\n${B(112)}${site === 'alpha' ? `\n${B(113)}` : ''}` } });
    w(`${site}/Home.yml`, { id: G(n += 1), path: `${S}/Home`, shared: { __Renderings: layout(`<r uid="${B(n + 5000)}" s:id="${B(hero)}" s:ph="headless-main" />`) } });
    for (let d = 1; d <= sources; d += 1) {
      w(`${site}/Data/C${d}.yml`, { id: G(n += 1), template: G(120), path: `${S}/Data/Cards/C${d}` });
      for (let r = 1; r <= rows; r += 1) w(`${site}/Data/C${d}/R${r}.yml`, { id: G(n += 1), template: G(123), path: `${S}/Data/Cards/C${d}/R${r}` });
    }
  }
  // a page that happens to be called Presentation is not a site
  w('alpha/Home/Presentation.yml', { id: G(n += 1), path: '/sitecore/content/Duo/alpha/Home/Presentation', shared: { __Renderings: layout(`<r uid="${B(7001)}" s:id="${B(112)}" s:ph="headless-main" />`) } });
  return root;
}
const ALPHA = '/sitecore/content/Duo/alpha';

test('inventory: counts stay inside the named site, ids are listed, a rendering without componentName is named', () => {
  const root = buildTwoSites();
  const out = outPath();
  const r = run('inventory.mjs', ['--items', root, '--site', ALPHA, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const inv = JSON.parse(readFileSync(out, 'utf8'));
  const cards = inv.renderings.find((x) => x.componentName === 'Cards').datasourceTemplate;
  assert.equal(cards.instances, 1, 'only the datasource of site alpha');
  assert.equal(cards.instancesOutsideSite, 3);
  assert.equal(cards.childRows[0].rows, 2);
  assert.equal(cards.childRows[0].perDatasource, 2);
  const group = inv.sites[0].availableRenderings[0];
  assert.deepEqual(group.renderings, ['Hero', 'Cards', 'Bare']);
  assert.deepEqual(group.renderingIds, [G(110), G(112), G(113)]);
  assert.match(inv.sites[0].warnings.join(' '), /without a componentName.*Bare/);
  assert.doesNotMatch(r.stderr, /not read as a site/, 'a page named Presentation is not a site candidate');
  assert.ok(inv.sites[0].pages.some((p) => p.path.endsWith('/Home/Presentation')), 'and it is still read as a page');
  // without --site the counts span the collection, and the run says so
  const all = run('inventory.mjs', ['--items', root, '--out', out]);
  assert.match(all.stderr, /counts span all of them/);
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).renderings.find((x) => x.componentName === 'Cards').datasourceTemplate.instances, 4);
});

test('inventory: overlapping --items roots count nothing twice', () => {
  const root = buildTwoSites();
  const one = outPath(); const two = outPath();
  run('inventory.mjs', ['--items', root, '--site', ALPHA, '--out', one]);
  const r = run('inventory.mjs', ['--items', `${root},${root},${join(root, 'alpha')}`, '--site', ALPHA, '--out', two]);
  assert.equal(r.status, 0, r.stderr);
  const a = JSON.parse(readFileSync(one, 'utf8')); const b = JSON.parse(readFileSync(two, 'utf8'));
  assert.deepEqual(b.counts, a.counts);
  assert.deepEqual(b.renderings.map((x) => x.datasourceTemplate?.childRows), a.renderings.map((x) => x.datasourceTemplate?.childRows));
  // a second file carrying an id already read is left out and reported
  writeFileSync(join(root, 'copy.yml'), yml({ id: G(112), path: '/sitecore/layout/Renderings/Project/Duo/CardsCopy', shared: { componentName: 'Cards' } }));
  const d = run('inventory.mjs', ['--items', root, '--site', ALPHA, '--out', two]);
  assert.match(d.stderr, /repeat an item id already read/);
  assert.equal(JSON.parse(readFileSync(two, 'utf8')).renderings.filter((x) => x.componentName === 'Cards').length, 1);
});

test('inventory: --out can never replace an input, and a bad output path fails before any work', () => {
  const root = buildTwoSites();
  const victim = join(root, 'r', 'Cards.yml');
  const before = readFileSync(victim, 'utf8');
  const r = run('inventory.mjs', ['--items', root, '--out', victim]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /inside the input folder/);
  assert.equal(readFileSync(victim, 'utf8'), before, 'the serialized item is untouched');
  const missing = run('inventory.mjs', ['--items', root, '--out', join(root, '..', `nope-${process.pid}`, 'inv.json')]);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /does not exist/);
  assert.doesNotMatch(missing.stderr, /at .*node:/, 'no stack trace');
  assert.equal(run('inventory.mjs', ['--items', root, '--out']).status, 2, 'a valued flag without a value');
  assert.equal(run('inventory.mjs', ['--items', root, '--site', '--md']).status, 2);
});

test('inventory --md: page stories and counts as the skill tells the reader to check them', () => {
  const { root } = buildFixture();
  const r = run('inventory.mjs', ['--items', root, '--md']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^\s*- \/Home \[shared\] page's own layout: Hero → Quote \(Wide\) → Cta$/m);
  assert.match(r.stdout, /^\s*- \/Home\/Delta \[en\] page's own layout: Hero → Cta$/m);
  assert.match(r.stdout, /Available Renderings \*\*Page Content\*\* \(3\): Hero, Quote, Cta/);
  assert.match(r.stdout, /\*\*Hero\*\* \(`Hero`, used on \d+ real page\(s\)\)/);
});

test('inventory --app: grouping folders, destructured reads, re-exports, double-quoted map keys', () => {
  const { root } = buildFixture();
  const app = join(root, 'app2');
  const c = join(app, 'src', 'components');
  const f = (rel, body) => { const p = join(c, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body); };
  f('Layout/Header.tsx', 'export const Default = ({ fields }) => fields.Logo;\n');
  f('Layout/Footer.tsx', 'export const Default = ({ fields }) => fields.Copyright;\n');
  f('sections/Hero/Hero.tsx', 'const Hero = (props) => { const { Headline, Image: img } = props.fields; return Headline && img; };\nexport { Hero as Default, Hero as Split };\n');
  f('sections/Hero/HeroImage.tsx', 'export const HeroImage = () => null;\n');
  f('Cta/index.tsx', 'export default function Cta({ fields: { Label, Link }, params: { Tone = "dark" } }) { return Label && Link && Tone; }\n');
  f('Quote.tsx', 'type P = { fields: { Text: Field<string>; Author?: Field<string> } };\nexport const Default = (p: P) => null;\n');
  f('utils/x.ts', 'export const x = 1;\n');
  mkdirSync(join(app, '.sitecore'), { recursive: true });
  writeFileSync(join(app, '.sitecore', 'component-map.ts'), 'export const componentMap = new Map([\n  ["Footer", { ...Footer }],\n]);\n');
  const out = outPath();
  const r = run('inventory.mjs', ['--items', root, '--app', app, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const a = JSON.parse(readFileSync(out, 'utf8')).app;
  const by = Object.fromEntries(a.components.map((x) => [x.name, x]));
  assert.deepEqual(Object.keys(by).sort(), ['Cta', 'Footer', 'Header', 'Hero', 'Quote'], 'a grouping folder is not a component');
  assert.deepEqual(by.Header.fieldsReadInComponent, ['Logo']);
  assert.deepEqual(by.Footer.fieldsReadInComponent, ['Copyright']);
  assert.deepEqual(by.Hero.fieldsReadInComponent, ['Headline', 'Image']);
  assert.equal(by.Hero.files.length, 2, 'a helper beside the component file stays in its unit');
  assert.deepEqual(by.Hero.exports, ['Default', 'HeroImage', 'Split']);
  assert.deepEqual(by.Cta.fieldsReadInComponent, ['Label', 'Link']);
  assert.deepEqual(by.Cta.paramsReadInComponent, ['Tone']);
  assert.deepEqual(by.Quote.fieldsReadInComponent, ['Author', 'Text']);
  assert.deepEqual(a.otherEntries, ['utils']);
  assert.deepEqual(a.componentMap.keys, ['Footer']);
  assert.ok(!a.renderingWithoutCode.includes('Hero') && !a.renderingWithoutCode.includes('Footer'));
  assert.match(a.note, /empty list is not evidence/);
});

test('parseScs: CRLF, BOM, unversioned fields, the latest of several versions, a block header with an indentation digit', () => {
  const text = ['\uFEFFID: "' + G(1) + '"', 'Path: /a/b', 'SharedFields:', '- ID: "' + G(2) + '"', '  Hint: Renderings', '  Value: |4-', '      {A}', '      {B}',
    'Languages:', '- Language: en', '  Fields:', '  - ID: "' + G(3) + '"', '    Hint: Shared Title', '    Value: Unversioned', '  Versions:', '  - Version: 1', '    Fields:',
    '    - ID: "' + G(4) + '"', '      Hint: Title', '      Value: Old', '  - Version: 10', '    Fields:', '    - ID: "' + G(4) + '"', '      Hint: Title', '      Value: "New"', ''].join('\r\n');
  const it = parseScs(text);
  assert.equal(it.id, G(1));
  assert.equal(it.shared.Renderings, '{A}\n{B}');
  assert.deepEqual(languageFields(it).en, { 'Shared Title': 'Unversioned', Title: 'New' });
});

test('layout: no device element, a delta for another device, entity order', () => {
  const noDevice = parseLayout(`<r xmlns:p="p" xmlns:s="s"><r uid="${B(1)}" s:id="${B(10)}" s:ph="main"><x /></r><r uid="${B(2)}" s:id="${B(11)}" s:ph="main" /></r>`);
  assert.deepEqual(noDevice.renderings.map((r) => r.renderingId.slice(-2)), ['10', '11'], 'the root element does not swallow the first rendering');
  const print = parseLayout(`<r xmlns:p="p" xmlns:s="s" p:p="1"><d id="{46D2F427-4CE5-4E1F-BA10-EF3636F43534}"><r uid="${B(3)}" s:id="${B(12)}" s:ph="main" /></d></r>`);
  assert.equal(print.delta, true);
  assert.deepEqual(print.renderings, [], 'a delta that only touches another device adds nothing to the Default device');
  const full = parseLayout(`<r xmlns:p="p" xmlns:s="s"><d id="{46D2F427-4CE5-4E1F-BA10-EF3636F43534}"><r uid="${B(3)}" s:id="${B(12)}" s:ph="main" /></d></r>`);
  assert.equal(full.renderings.length, 1, 'a full layout with no Default device still reads its first device');
  const enc = parseLayout(layout(`<r uid="${B(4)}" s:id="${B(10)}" s:ph="main" s:par="Text=x&amp;lt;y" />`));
  assert.equal(enc.renderings[0].params, 'Text=x&lt;y', 'one level of entities is decoded, not two');
  const bare = parseLayout(`<?xml version="1.0"?><r><r uid="${B(5)}" s:id="${B(10)}" s:ph="main"><x /></r><r uid="${B(6)}" s:id="${B(11)}" s:ph="main" /></r>`);
  assert.deepEqual(bare.renderings.map((r) => r.renderingId.slice(-2)), ['10', '11'], 'a root without namespaces, after an XML declaration');
});

test('check-guide: usage errors exit 2, and a run without an inventory says what it did not check', () => {
  const dir = guide(good());
  const plain = run('check-guide.mjs', [dir]);
  assert.equal(plain.status, 0, plain.stdout);
  assert.match(plain.stdout, /G040 .*NOT checked/);
  assert.equal(run('check-guide.mjs', [dir, '--inventory']).status, 2, '--inventory without a value');
  assert.equal(run('check-guide.mjs', [dir, '--inventory', '--json']).status, 2);
  assert.equal(run('check-guide.mjs', [dir, '--max-ref-kb', 'twelve']).status, 2);
  const h = run('check-guide.mjs', ['-h']);
  assert.equal(h.status, 0);
  assert.match(h.stdout, /^usage:/);
  const bad = join(mkdtempSync(join(tmpdir(), 'cc-bad-')), 'inv.json');
  writeFileSync(bad, '{ not json');
  const b = run('check-guide.mjs', [dir, '--inventory', bad]);
  assert.equal(b.status, 2, 'a broken inventory is not "the guide has errors"');
  assert.doesNotMatch(b.stderr, /at .*node:/, 'no stack trace');
  writeFileSync(bad, '{"hello":1}');
  assert.equal(run('check-guide.mjs', [dir, '--inventory', bad]).status, 2);
});

test('check-guide: content checks (empty section, duplicate component, BOM, headings with a suffix, a last section)', () => {
  const empty = run('check-guide.mjs', [guide({ ...good(), 'references/hero.md': REF('Hero', 'Hero').replace('## Look and feel\nBig.', '## Look and feel\n') })]);
  assert.equal(empty.status, 1);
  assert.match(empty.stdout, /G039 .*Look and feel/);
  const lastEmpty = run('check-guide.mjs', [guide({ ...good(), 'references/hero.md': REF('Hero', 'Hero').replace('- None known.\n', '') })]);
  assert.match(lastEmpty.stdout, /G039 .*Gotchas/, 'the closing source line is not section content');
  const dup = run('check-guide.mjs', [guide({ ...good(), 'references/hero-2.md': REF('Hero again', 'Hero'), 'SKILL.md': SKILLMD(['hero', 'cta', 'hero-2']) })]);
  assert.equal(dup.status, 1);
  assert.match(dup.stdout, /G038 .*`Hero`/);
  const bom = run('check-guide.mjs', [guide({ ...good(), 'references/hero.md': `\uFEFF${REF('Hero', 'Hero')}` })]);
  assert.equal(bom.status, 0, bom.stdout);
  // "Do not use when" as the last section with a suffix in its heading is still read
  const moved = REF('Hero', 'Hero').replace('## Do not use when\n- Sometimes → use `Cta` instead.\n\n', '').replace('_Source:', '## Do not use when (2)\n- Never, really.\n\n_Source:');
  assert.match(run('check-guide.mjs', [guide({ ...good(), 'references/hero.md': moved })]).stdout, /G026/);
});

test('check-guide: two renderings with one name are joined on their id, not their name', () => {
  const root = buildTwoSites();
  const inv = outPath();
  assert.equal(run('inventory.mjs', ['--items', root, '--site', ALPHA, '--out', inv]).status, 0);
  const files = { 'SKILL.md': SKILLMD(['alpha-hero', 'cards']), 'references/_site-structure.md': STRUCT, 'references/alpha-hero.md': REF('Hero', 'AlphaHero'), 'references/cards.md': REF('Cards', 'Cards').replace('| Headline |', '| Title |') };
  const ok = run('check-guide.mjs', [guide(files), '--inventory', inv, '--site', `${ALPHA}/`]);
  assert.equal(ok.status, 0, ok.stdout);
  assert.doesNotMatch(ok.stdout, /BetaHero|G033|G037/);
  const wrong = run('check-guide.mjs', [guide({ ...files, 'references/alpha-hero.md': REF('Hero', 'BetaHero') }), '--inventory', inv]);
  assert.match(wrong.stdout, /G030 .*`AlphaHero`/);
  assert.match(wrong.stdout, /G033 .*`BetaHero`/);
  // an inventory from before ids were listed still works, and says it joined on names
  const old = JSON.parse(readFileSync(inv, 'utf8'));
  for (const g of old.sites[0].availableRenderings) delete g.renderingIds;
  writeFileSync(inv, JSON.stringify(old));
  assert.match(run('check-guide.mjs', [guide(files), '--inventory', inv]).stdout, /G041/);
});

test('check-guide: field names and site variants are compared with the inventory', () => {
  const { root } = buildFixture();
  const inv = outPath();
  run('inventory.mjs', ['--items', root, '--out', inv]);
  const base = { ...good(), 'references/quote.md': REF('Quote', 'Quote'), 'references/footer.md': REF('Footer', 'Footer'), 'SKILL.md': SKILLMD(['hero', 'cta', 'quote', 'footer']) };
  const clean = run('check-guide.mjs', [guide({ ...base, 'references/quote.md': REF('Quote', 'Quote').replace('## Variants\nNone.', '## Variants (1)\n| Variant | When | Look |\n|---|---|---|\n| `Wide` | x | y |') }), '--inventory', inv]);
  assert.equal(clean.status, 0, clean.stdout);
  assert.doesNotMatch(clean.stdout, /G036|G037|G032/);
  const r = run('check-guide.mjs', [guide({ ...base, 'references/hero.md': REF('Hero', 'Hero').replace('| Headline |', '| InventedField |') }), '--inventory', inv]);
  assert.doesNotMatch(r.stdout, /G037/, 'a template with a base template that is not serialized cannot be judged');
  assert.match(r.stdout, /G036 .*"Wide".*`Quote`/, 'a variant the site has and the reference does not name');
  const suffixed = run('check-guide.mjs', [guide({ ...base, 'references/hero.md': REF('Hero', 'Hero').replace('## Variants\nNone.', '## Variants (1)\n| Variant | When | Look |\n|---|---|---|\n| Zoomy | x | y |') }), '--inventory', inv]);
  assert.match(suffixed.stdout, /G032 .*Zoomy/, 'a heading with a suffix is still read');
});

// ── second review, 2026-12-15 ────────────────────────────────────────────────
test('inventory: a shared datasource a real page uses counts; alpha is not alpha2; Presentation under an ancestor', () => {
  const root = buildTwoSites();
  const w = writeItems(root);
  // alpha's home also places Cards with a datasource from a shared site of the collection (4 rows)
  w('shared/C.yml', { id: G(400), template: G(120), path: '/sitecore/content/Duo/Shared/Data/Cards/S1' });
  for (let r = 1; r <= 4; r += 1) w(`shared/C/R${r}.yml`, { id: G(400 + r), template: G(123), path: `/sitecore/content/Duo/Shared/Data/Cards/S1/R${r}` });
  w('alpha/Home.yml', { id: G(203), path: `${ALPHA}/Home`, shared: { __Renderings: layout(`<r uid="${B(7101)}" s:id="${B(110)}" s:ph="headless-main" /><r uid="${B(7102)}" s:id="${B(112)}" s:ds="${B(400)}" s:ph="headless-main" />`) } });
  // a site whose name starts with the other's, and an item called Presentation above both sites
  w('alpha2/P.yml', { id: G(410), path: '/sitecore/content/Duo/alpha2/Presentation' });
  w('alpha2/Home.yml', { id: G(411), path: '/sitecore/content/Duo/alpha2/Home', shared: { __Renderings: layout(`<r uid="${B(7103)}" s:id="${B(112)}" s:ph="headless-main" />`) } });
  w('alpha2/C.yml', { id: G(412), template: G(120), path: '/sitecore/content/Duo/alpha2/Data/Cards/X' });
  w('P.yml', { id: G(420), path: '/sitecore/content/Duo/Presentation' });
  const out = outPath();
  const r = run('inventory.mjs', ['--items', root, '--site', ALPHA, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /\/sitecore\/content\/Duo has a Presentation folder but no start item/, 'the ancestor is reported, the sites below it are still read');
  const cards = JSON.parse(readFileSync(out, 'utf8')).renderings.find((x) => x.componentName === 'Cards').datasourceTemplate;
  assert.equal(cards.instances, 2, 'the site\'s own datasource and the shared one its home page uses');
  assert.equal(cards.childRows[0].rows, 6);
  assert.equal(cards.instancesOutsideSite, 4, 'beta (3) and alpha2 (1)');
});

test('inventory: --out is refused inside --app, as a directory, and through a symlink to an input', async () => {
  const { symlinkSync } = await import('node:fs');
  const { root, app } = buildFixture();
  const inApp = run('inventory.mjs', ['--items', join(root, 's'), '--app', app, '--out', join(app, 'inv.json')]);
  assert.equal(inApp.status, 2);
  assert.match(inApp.stderr, /inside the input folder/);
  const dir = mkdtempSync(join(tmpdir(), 'cc-dir-'));
  assert.match(run('inventory.mjs', ['--items', root, '--out', dir]).stderr, /is a directory/);
  const link = join(dir, 'items-link');
  try { symlinkSync(root, link, 'dir'); } catch { return; } // no symlink right on this machine
  const viaLink = run('inventory.mjs', ['--items', root, '--out', join(link, 'inv.json')]);
  assert.equal(viaLink.status, 2, 'the real path is compared');
  assert.ok(!existsSync(join(root, 'inv.json')));
  assert.equal(run('inventory.mjs', ['--items', link, '--out', join(root, 'inv.json')]).status, 2);
});

test('inventory --app: param guards kept, one entry per component name, helpers, index files, type bodies', () => {
  const { root } = buildFixture();
  const app = join(root, 'app3');
  const c = join(app, 'src', 'components');
  const f = (rel, body) => { const p = join(c, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body); };
  f('Search.tsx', "import x from '@/lib/params.ts';\nimport y from './params.js';\n// see docs/params.md\nexport const Default = ({ searchParams: params }) => params.get('q') ?? params.toString();\n");
  f('Hero/Hero.tsx', 'export const Default = ({ fields, params }) => fields.Headline && params.Theme;\n');
  f('Hero/Hero.client.tsx', "'use client';\nexport const HeroClient = ({ fields }) => fields.Image;\n");
  f('a/Card.tsx', 'export const Default = ({ fields }) => fields.Title;\n');
  f('b/Card.tsx', 'export const Default = ({ fields }) => fields.Body;\n');
  f('Teaser/TeaserView.tsx', 'export const Default = ({ fields }) => fields.Text;\n');
  f('Teaser/helpers.ts', 'export const tone = (params) => params.Tone;\n');
  f('promo-card/index.tsx', 'export default function PromoCard() { return null; }\n');
  f('Typed.tsx', 'type P = { fields: { Text: Field<string>; Map: Record<\n  string,\n  Foo\n>; }; params: { Columns?: string } };\nexport const Default = (p: P) => null;\n');
  const out = outPath();
  const r = run('inventory.mjs', ['--items', root, '--app', app, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const a = JSON.parse(readFileSync(out, 'utf8')).app;
  const names = a.components.map((x) => x.name);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], 'no component name twice');
  const by = Object.fromEntries(a.components.map((x) => [x.name, x]));
  assert.deepEqual(by.Search.paramsReadInComponent, [], 'a method call and a file path are not params');
  assert.deepEqual(by.Hero.fieldsReadInComponent, ['Headline', 'Image'], 'Hero.tsx and Hero.client.tsx are one component');
  assert.deepEqual(by.Hero.paramsReadInComponent, ['Theme']);
  assert.deepEqual(by.Card.fieldsReadInComponent, ['Body', 'Title']);
  assert.equal(by.TeaserView.files.length, 2, 'the one component of a folder keeps the folder\'s helpers');
  assert.deepEqual(by.TeaserView.paramsReadInComponent, ['Tone']);
  assert.deepEqual(by.Typed.fieldsReadInComponent, ['Map', 'Text'], 'a type argument on its own line is not a field');
  assert.deepEqual(by.Typed.paramsReadInComponent, ['Columns']);
  assert.ok(a.otherEntries.includes('promo-card') && !names.includes('index'));
});

test('check-guide: G037 judges only what the inventory can answer, on the rendering this site offers', () => {
  const root = buildTwoSites();
  const w = writeItems(root);
  const T = '/sitecore/templates/Project/Duo';
  // a second rendering with the same componentName and another template, offered on beta only
  w('t/Other.yml', { id: G(130), template: TEMPLATE, path: `${T}/Other` });
  w('t/Other/Content.yml', { id: G(131), template: SECTION, path: `${T}/Other/Content` });
  w('t/Other/Content/Text.yml', { id: G(132), template: FIELD, path: `${T}/Other/Content/Text`, shared: { Type: 'Single-Line Text' } });
  w('r/Cards2.yml', { id: G(114), path: '/sitecore/layout/Renderings/Project/Duo/Legacy/Cards', shared: { componentName: 'Cards', 'Datasource Template': `${T}/Other` } });
  // the row template has a field of its own
  w('t/Card/Content.yml', { id: G(124), template: SECTION, path: `${T}/Card/Content` });
  w('t/Card/Content/Heading.yml', { id: G(125), template: FIELD, path: `${T}/Card/Content/Heading`, shared: { Type: 'Single-Line Text' } });
  const inv = outPath();
  assert.equal(run('inventory.mjs', ['--items', root, '--site', ALPHA, '--out', inv]).status, 0);
  const cards = (rows) => REF('Cards', 'Cards').replace('| Headline | Single-Line Text | Yes | Say it | 1 line | Hello |', rows);
  const files = (rows) => ({ 'SKILL.md': SKILLMD(['alpha-hero', 'cards']), 'references/_site-structure.md': STRUCT, 'references/alpha-hero.md': REF('Hero', 'AlphaHero'), 'references/cards.md': cards(rows) });
  const ok = run('check-guide.mjs', [guide(files('| Title | t | Yes | g | l | e |\n| Heading | t | Yes | row field | l | e |')), '--inventory', inv]);
  assert.doesNotMatch(ok.stdout, /G037/, ok.stdout);
  const bad = run('check-guide.mjs', [guide(files('| Title | t | Yes | g | l | e |\n| Text | t | Yes | g | l | e |')), '--inventory', inv]);
  assert.match(bad.stdout, /G037 .*"Text"/, 'a field of the other site\'s rendering with the same componentName');
});
