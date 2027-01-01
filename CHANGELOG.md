# Changelog

Marketplace versions. Each plugin and skill also carries its own version.

## 0.48.6 — 2027-01-01

### Fixed

- `sitecore-content-sdk-nextjs-app-router` 0.13.4, `content-sdk-app-router-cache-components-and-osr` 0.5.7: the version table said that item-level revalidation fails on 2.2.0 to 2.4.x, which contradicted the 2.4.1 floor in the same table. It now says 2.2.0 to 2.4.0. The README named 2.5.0 as the floor and now says 2.4.1 or later.

## 0.48.5 — 2026-12-19

### Changed

- `sitecore-content-sdk` 0.30.5, `content-sdk-forms` 0.3.0: what the end-to-end test taught (a newsletter form put on a real page of a demo site, checked on the published site). Confirmed live: no request to the form's third parties before consent, the hosts called after it, and a sign-up redirected to a thank-you page. The consent wrapper now lets preview and Design Library through, shows an empty placeholder until hydration, reopens the banner and has a small notice style; gate on a category the app's consent model has. New `placement.md` § 4: the thank-you page, the nav chevron a hidden child still causes, header overflow from a new page, footer links per language, the privacy page. The add-component call returns no rendering uid: read the page's components afterwards.

## 0.48.4 — 2026-12-18

### Changed

- `sitecore-content-sdk` 0.30.4, `content-sdk-forms` 0.2.4: the event hold now always delays the view event by one task. On the real form, `VIEWED` fires 1 ms before `Form` starts listening, so with consent already stored the 0.2.3 hold let it through to no listener and the view was still lost. While anything is held, every form event now waits, so nothing overtakes a held view.

## 0.48.3 — 2026-12-18

### Changed

- `sitecore-content-sdk` 0.30.3, `content-sdk-forms` 0.2.3: form views were lost on a live site. The form sends its view event once, right after it appears, and a consent-gated Events SDK starts later, so the dashboard showed interactions and a submission but 0 views. The old advice to stop events before init is replaced by a hold that sends them once init has finished. Also the submit redirect, measured: enter the full live `https://` URL (a value without `http` gets `http://` in front), never the editor's preview link, and keep field values out of the URL.

## 0.48.2 — 2026-12-18

### Changed

- `sitecore-content-sdk` 0.30.2, `content-sdk-forms` 0.2.2: webhook failure behaviour, measured: an error, a refusal or no answer each make one call with no retry, and the visitor sees the fail message with the fields still filled; the receiver's own message is not shown; a slow answer makes the visitor wait. A submission that fails reCAPTCHA never reaches the webhook. The form works in Page builder, but its events are not sent there, so Forms analytics needs the published site with consent.

## 0.48.1 — 2026-12-18

### Changed

- `sitecore-content-sdk` 0.30.1, `content-sdk-forms` 0.2.1: what the webhook receives, measured on a real submission: flat JSON by field Name, check boxes as booleans, hidden prefills, `domain` and the reCAPTCHA token in the body; `x-formid`, `x-formname`, the configured auth header and the visitor's user agent and referer in the headers; no body signature. Invisible reCAPTCHA can still show a picture challenge; its keys are Sitecore's.

## 0.48.0 — 2026-12-18

### Added

- `sitecore-content-sdk` 0.30.0, `content-sdk-forms` 0.2.0: theming. Two ways to own a form's look: the builder style (per form, one fixed look, no deploy) or a base theme in the head app that styles every form, follows light and dark and outranks the builder's rules. New `references/theming.md`: when to use which, why the scope `.main-form-wrapper form[data-formid][data-formid]` wins, a map of the form's markup, a starting stylesheet, hiding the fields after a successful submit, and how to check it. Measured on a real form.

## 0.47.1 — 2026-12-18

### Changed

- `sitecore-content-sdk` 0.29.1, `content-sdk-forms` 0.1.1: checked against the official Sitecore documentation (36 statements: 30 confirmed, 3 corrected, 3 re-marked as our reading or inference).
  - Corrected: uploaded files are deleted counting from upload, not from submit; Page builder also offers the component toolbar "Form" button with a "Sitecore Forms" pane.
  - Added from the docs: the field Name is the payload key, hidden prefilled fields are sent, activation needs an action button on every page, file upload limits, the Logic tab, and no new BYOC forms once the SXA Form rendering is present.
  - Named where the docs are behind what was measured (JSS 21.6.0, `SITECORE_EDGE_CONTEXT_ID`, the event name INTERACTION, `FormId` as a GUID) and where they are silent (language authoring and fallback, webhook retries, reCAPTCHA keys, draft forms on a page, consent and cookies).

## 0.47.0 — 2026-12-18

### Added

- `sitecore-content-sdk` 0.29.0: new skill `content-sdk-forms` 0.1.0, SitecoreAI Forms in a Content SDK App Router app. It does three jobs.
  - Decide at planning time between SitecoreAI Forms and a coded form, with the possibilities and limits of each, and hand a coded form over to the component skills.
  - Write the work order for the person in the Forms builder (no documented API creates or edits a form): required fields, public HTTPS webhook, activation, reCAPTCHA, "Copy to environment", and the form id with its region suffix.
  - Build around the form: place the stock `Form` rendering with the Marketer MCP and set `FormId` through Authoring GraphQL (the MCP cannot), keep the built-in component (a local `Form.tsx` breaks the generated map), the public context id, a consent gate (the form loads third-party scripts on insertion), the CSP host list, `form:engage` events and a guard for uninitialised events, styling hooks, submit and webhook safety, status codes for diagnosis.
  - Evidence: 19 local probes on nextjs 2.5.2, react 2.5.1, content 2.4.1 (13 of them with mock form HTML, so they prove the SDK side only), and 9 probes on one real form on 2026-12-18. Languages, the editing host, draft and archived forms, webhook payload and failure answers, file upload, a change without a page publish, the scoped context id, and the consent wrapper itself are marked unproven.
  - Scripts: `probe-publisher.sh` and `probe-form-render.mjs` (read-only, against a real form), `probe-submit.mjs` (sends a real submission, refuses to run without `--i-have-the-operators-go`), and `probe-exports.mjs`, `probe-component-map.mjs`, `probe-name-clash.mjs` (local package contract, re-run on 2026-12-18).
- `sitecore-guide` 0.3.10, `sitecore-skills-guide` 0.1.17: the generated catalog lists the new skill (106 skills).

## 0.46.0 — 2026-12-18

### Changed

- `sitecore-content-sdk` 0.28.2, `sitecore-content-sdk-nextjs-app-router` 0.13.3, `sitecore-setup` 0.6.1: 17 skills re-checked against Content SDK 2.5 (nextjs 2.5.2, react 2.5.1, content 2.4.1, core 2.1.5). Both package sets were installed side by side and compared; 28 findings survived a second, adversarial check and are fixed. All of it is read from the packages and the scaffolder. Nothing was run on a live system, so dated live measurements keep the versions they were taken on.
  - Wrong before, right now: item-level revalidation no longer needs a canary (stable 2.5.2 has the fixes); the item cache-tag builder is public from 2.5; the webhook site match is not case-sensitive (from nextjs 2.4.1, not only 2.5); debug logging no longer prints the editing secret from nextjs 2.5.2 (2.5.0 and 2.5.1 still do); a component named like a built-in breaks the generated map (it is not shadowed); the generated-map sample uses the real import names.
  - New in 2.5 and now covered: style head links need the client context id; `?site=` switches the site only in draft mode; `javascript:` URLs are removed from links and rich text (from react 2.5.1); LocaleProxy reads the rewritten path; RedirectsProxy recognises the request locale; three new Design Library failure modes (each with its first version: nextjs 2.5.1 and 2.4.2, content 2.4.1, nextjs 2.5.2); the layout request carries site, path and language as variables.
  - First versions checked in the intermediate releases (nextjs 2.4.1 – 2.5.1, react 2.5.0, content 2.2.0 – 2.4.0): the constant-time revalidate secret check is from nextjs 2.5.2; client-only head links and `rewriteMediaUrls` in `getData` are from content 2.4.0; the PascalCased map key (trap 6) is content 2.2.1 and 2.2.2 only. The atoms skill names the `beta.atoms` line's return to 2.6.0 and `create-content-sdk-app` 2.4.3 (dist-tags read 2026-12-18).
  - Scripts: `assert-map-keys.mjs` and `upgrade-surface.mjs` read the component-map key rule from the code, no longer from a JSDoc example, and also follow a key computed into a variable first; checked on the esm and cjs builds of content 2.2.0 – 2.4.1.
  - Ten skills now state what they were re-read against as `metadata.verified_against` and `metadata.verified_on`.

## 0.45.0 — 2026-12-15

### Changed

- `sitecore-platform` 0.27.0, `sitecoreai-component-context` 0.8.0: fixes from an independent review of the scripts, each reproduced first; a second review of the fixes found three more defects in them, fixed in the same version.
  - `check-guide.mjs` joins renderings on their id, not their item name: two renderings of one collection that share a name no longer make a correct guide fail (the inventory now lists `renderingIds`; an older inventory is joined by name and says so, G041).
  - The checker no longer passes quietly on less than it was asked: a run without `--inventory` says that only the shape was checked (G040), a valued flag without a value and a broken inventory file exit 2, an empty section fails (G039), two references for one component fail (G038).
  - New warnings: a field in a Fields table that the datasource template does not have (G037; judged only where the template of the rendering this site offers is serialized with its base templates and, for a list, has real rows), a site variant the reference does not name (G036). A heading with a suffix (`## Variants (2)`) and a last section are read; a reference file with a BOM passes.
  - `inventory.mjs` counts datasources and rows inside the named site, plus a datasource elsewhere that one of its real pages uses (`instancesOutsideSite` holds the rest), reads overlapping `--items` folders once, names an offered rendering that was serialized without a `componentName`, and does not take a page called Presentation for a site.
  - `--out` is refused inside an `--items` or `--app` folder (real paths, so also through a symlink) and checked before any work; a run that finds no site writes nothing.
  - Head app scan: a folder without a file of its own name only groups components (`Layout/Header.tsx` is `Header`, and a file under a grouping folder such as `ui/Button.tsx` is now listed as a component), files of one component name are one entry (`Hero.tsx` with `Hero.client.tsx`), destructured `fields` and `params` and `export { A as B }` are read, the component map may use double quotes. The note says that an empty read list is not evidence.
  - Layout: a layout without a device element no longer loses its first rendering, a delta for another device adds nothing to the Default device, entities are decoded once.
  - Delivery: the step that depends on Agentic Studio opening references on demand is marked `[probe-gated]`, with a two-reference probe and a single-body fallback; the upload steps name the editor's required Description field.

## 0.44.0 — 2026-12-15

### Changed

- `sitecore-platform` 0.26.0, `sitecoreai-component-context` 0.7.0: fixes found by rebuilding a hand-made guide with the skill and comparing the two. The hand-made guide held eight factual errors; these changes catch or prevent most of them.
  - `inventory.mjs`:
    - Lists each real datasource's **linked items** (any field holding item IDs, such as a Multilist) in stored order, one level deep, so an example order is copied, not typed from memory.
    - Leaves datasources under a scaffolding page, or used only by one, out of the row counts (`excludedAsScaffolding`).
    - Reads `params` in a component's direct project-local imports too, and reports params the code reads that no parameters-template field defines (`paramsWithoutTemplateField`; `parametersTemplateIncomplete` when a base template is not serialized). Method calls (`params.get(…)`) and file paths are not params.
  - `check-guide.mjs`:
    - G034 warns on a publishing, caching or redeploy claim that cites no decision (an ADR or a decision-note anchor) and is not `(unverified)`.
    - G029 warns on a missing `**Screenshot:**` line, and G035 on a named screenshot that is not in the guide folder.
    - G026 accepts `→ no alternative: <what to do>` when the right move is to leave the component out.
  - SKILL.md and templates:
    - Orders and counts come from data.
    - Code and template must agree on parameters: compare the standard value with the code's default.
    - Publishing claims cite the latest decision.
    - "Do not use when" ends with the next move.
    - The Screenshot line says `none taken (<why>)` when there is none.
    - Output: the README and test protocol sit beside `skills/`, as the templates already assumed.

## 0.43.0 — 2026-12-15

### Changed

- `sitecore-platform` 0.25.0, `sitecoreai-component-context` 0.6.0: the skill now names every source it gathers from, gathers from all that are available (read-only), and works without any other skill or project context.
  - The base is still serialized items and the head app, read by `inventory.mjs`.
  - A new step fills the gaps live: the Developer MCP for components and templates, the Marketer MCP for real content and pages, a Components Preview test-page tree for how each variant looks, and Authoring GraphQL or the management APIs when a client is configured.
  - Without serialized items, the same facts are built live, and the checker runs without `--inventory`.
  - New reference `sources.md`, self-contained:
    - **Step 0** finds which sources exist (`sitecore.json` modules, `src/components`, which MCP tools are connected, a configured automation client, test pages) and confirms the tenant binding before any live read.
    - **Per source:** how to read it (Marketer MCP tool per question; Developer MCP tools as measured; the Authoring GraphQL token flow, endpoint and one introspection-checked query), its limits, the order to use them in, and which wins on a conflict.
  - Without test pages, variants are found on real pages; the skill never builds test pages.
  - Other skills are named as optional depth only.
  - Fixes from a portability run (a fresh agent with only this skill and a copy of a CM, no head app, no live access):
    - `inventory.mjs` builds full page stories for design-driven sites: pages with no layout of their own but a page design are included, and each page lists what its page design's partial designs add (`designRenderings`), with `page:` datasources resolved per page.
    - Branch datasource templates resolve to the template they create, with the branch's default rows. Before, these list components showed no fields and no rows.
    - Each rendering's stored `ComponentQuery` is reported, as evidence when the head-app code is missing.
    - `--scaffolding` names test, probe or demo pages.
    - A page whose datasource is missing from the snapshot now warns.
    - `check-guide.mjs` counts components from page designs as on the site, and counts `(unverified)` markers in the body too.
    - SKILL.md: `--out` goes next to the guide, not into the skill folder; any offered rendering that is not serialized (stock SXA, Forms, FEaaS) gets no reference; how to fill a reference without code.
  - Templates record live reads in their `_Source:_` lines, and the README lists the sources that were not available.
  - New trap: test pages hold demo content, never page stories or examples.

## 0.42.0 — 2026-12-15

### Changed

- `sitecore-platform` 0.24.0, `sitecoreai-component-context` 0.3.0: the remaining minor review findings, each with a regression test.
  - The layout parser reads the Default device when another device is listed first (migrated layouts), keeps the personalization flag when another child element comes before `<rls>`, and keeps a rendering without a `uid`.
  - A page without its own final layout falls back to its template's standard values `__Final Renderings`.
  - `check-guide.mjs` takes a Variants table's header from its position above the separator, so a first column called "Name" is no longer read as a variant (G032).
  - The description names the asks that should trigger it: a component catalog, agents picking the wrong component, regenerating a guide.
- `sitecore-guide` 0.3.9, `sitecore-skills-guide` 0.1.16: catalog entry follows the new description.

## 0.41.1 — 2026-12-15

### Fixed

- `sitecore-platform` 0.23.1, `sitecoreai-component-context` 0.2.0, four defects a fresh review found that let a wrong guide pass, each with a regression test:
  - `check-guide.mjs` accepted a reference for a rendering of another site in the same CM. New rule G033: a component must be offered on the site (Available Renderings, partial designs) or placed on one of its real pages.
  - `inventory.mjs` lost a site whose start item is not named `Home` and still exited 0. The start item now comes from `Settings/Site Grouping` (`StartItem`), else a child named `Home`; a `Presentation` folder with neither is reported; no site found exits 1; a site with no pages or no Available Renderings warns; `--site` accepts a trailing slash.
  - Rows per datasource were too low: the template's standard values (and branch items) counted as datasources. They no longer do.
  - A component in a kebab-case or lowercase folder read as no code. A component is now named by its file, as the generated component map names it, and a key in `.sitecore/component-map.ts` counts as code.

## 0.41.0 — 2026-12-15

### Added

- `sitecore-platform` 0.23.0, new skill `sitecoreai-component-context` 0.1.0: generates an AI-readable guide to one site's components (a `_site-structure.md` of real page stories plus one reference per component: use when, do not use when with the alternative, fields with real examples, variants, look in words, gotchas), packaged as an Agentic Studio custom skill. `scripts/inventory.mjs` reads serialized items and the head app read-only (page order resolved through template standard values and layout deltas, deletions included; personalization flag; child rows from real datasources; code without a rendering); `scripts/check-guide.mjs` gates sections, the index, coverage and variant names against the inventory. Distilled from a hand-run on one site on 2026-12-14 (29 components); whether agents choose better with it is not yet measured, and the skill ships the with/without protocol to measure it.
- `sitecore-guide` 0.3.8, `sitecore-skills-guide` 0.1.15: catalog lists the new skill.

## 0.40.1 — 2026-12-15

### Changed

- `sitecore-content-sdk` 0.28.1, `content-sdk-layered-image` 0.8.1: the layer budget now matches the query (three to five layers, eight at most; a stop condition asks what each layer beyond five adds). Selecting a layer tile or a sub-layer tile in Pages is now measured (2026-12-14), no longer probe-gated. Sharper description ("Not for making the layer files"), SKILL.md back under its size budget, and a stale "default Depth" mention dropped from the ideas reference.
- `sitecore-guide` 0.3.7, `sitecore-skills-guide` 0.1.14: catalog entry of `content-sdk-layered-image` follows its new description.

## 0.40.0 — 2026-12-14

### Changed

- `sitecore-content-sdk` 0.28.0, `content-sdk-layered-image` 0.8.0: a layer's depth is now its place in the list (first row farthest, last nearest); the `Depth` dropdown is gone. New: a layer row may hold a sub-layer, which is what the layer turns into on scroll (day to night, weather, any from-to change), and two variants, `Flat` and `Layers`, that show the original picture and its parts. The Pages view shows the flat image apart from the layers. Head-app code in the reference is replaced with the current code. Sub-layer scenes were viewed in Chromium on desktop; editing a sub-layer in Pages, Firefox and Safari are not confirmed.
- `sitecore-guide` 0.3.6, `sitecore-skills-guide` 0.1.13: catalog entry of `content-sdk-layered-image` follows its new description.

## 0.39.0 — 2026-12-13

### Changed

- `sitecore-content-sdk` 0.27.0, `content-sdk-layered-image` 0.7.0: two more optional placement dropdowns, `Mood` (a colour wash) and `Ambient` (a self-running loop with a pause button), with their code. The scroll motion may now run on native scroll timelines behind `@supports`, the script as fallback; matched the script in Chromium, not confirmed in Firefox or Safari. New worked examples: a layer library, day against night, a personalized scene, a five-layer scene.

## 0.38.0 — 2026-12-13

### Changed

- `sitecore-content-sdk` 0.26.0, `content-sdk-layered-image` 0.6.0: new section and reference on what a layered image is good for (granular control, motion, cheap variants, personalization per layer, a layer library) and on seven extensions that were tried in the browser but are not built, with what each needs. The flat image is now optional: without it the layers' own alts name the picture.
- Same skill: three optional dropdowns built after those probes, `Small screens` and `Entrance` on the layer row and `Atmosphere` on the placement, with the pattern behind them (one dropdown value, one class). New reference `ideas-and-options.md` from research: more use cases worded as examples, where each option would live in Sitecore, a layer-library model, guard rails for accessibility, performance and sharing, open questions and sources.

## 0.37.0 — 2026-12-13

### Changed

- `sitecore-content-sdk` 0.25.0, `content-sdk-create-component` 0.5.4: a field or parameter with a known set of values is always a dropdown over option items, never validated text; when to pick Droplist and when Droplink.
- `content-sdk-layered-image` 0.4.0: the three rendering options (`Motion`, `Strength`, `Title position`) are dropdowns too.

## 0.36.0 — 2026-12-13

### Changed

- `sitecore-content-sdk` 0.24.0, `content-sdk-layered-image` 0.3.0: the layer's `Depth` is a dropdown with the steps 1 (farthest) to 8 (nearest) instead of validated text, so a wrong value cannot be typed and every layer can have its own depth. The skill also says how to change the depth scale on a live model without breaking the picture.
- `sitecore-guide` 0.3.5, `sitecore-skills-guide` 0.1.12: catalog entry of `content-sdk-layered-image` follows its new description.

## 0.35.0 — 2026-12-13

### Changed

- `sitecore-content-sdk` 0.23.0, `content-sdk-layered-image` 0.2.0: in Pages editing the component now shows the layers assembled as one still picture above the layer tiles, so an author sees what the parts add up to. Plain images, no motion, not clickable; the fields are still edited on the tiles. Reference code and test list updated.

## 0.34.0 — 2026-12-12

### Added

- `sitecore-content-sdk` 0.22.0, new skill `content-sdk-layered-image` 0.1.0: a layered image (one picture delivered as depth layers that move on scroll) as an authored component. Layer rows are children of the datasource with a depth word, motion options are rendering parameters, one ComponentQuery delivers it, the stage is pinned while the visitor scrolls, the title can sit behind the subject, and Pages shows the layers side by side. With the head-app code and the rules an editor needs to replace a layer. Measured on one tenant and one App Router app; selecting a layer in the Pages canvas is not confirmed by hand yet.

## 0.33.0 — 2026-12-03

### Changed

- `sitecore-content-sdk` 0.21.0, `content-sdk-collection-data-model` 0.2.0: a derived list (child pages, newest news) is delivered through the rendering `ComponentQuery` within budget, so every row field is editable inline in Pages (confirmed by hand). Adds the budget measured on the CM editing layout (one level, 20 rows), that `$datasource` does not fall back to the page, that the query names the row template's fields, and a section on changing the source structure: flatten a bucketed tree and add a 301 redirect for every old URL. Drops the "Edit source" link, which does not navigate inside the Pages canvas.

## 0.32.1 — 2026-11-30

### Fixed

- `sitecoreai-health-check` 0.2.9: neutral wording in a `crawl-live-links.mjs` comment.

## 0.32.0 — 2026-11-30

### Added

- `sitecore-content-sdk-angular` 0.1.0: the 18 official Angular template skills of `@sitecore-content-sdk/angular` 1.x (Angular 21), ported from Sitecore/content-sdk at commit `d354022e` as `content-sdk-angular-*`. Each folds the template docs it links to into its own body. The Angular docs run multisite before bot tracking, the Next.js templates the reverse; the skills state the Angular order as upstream gives it.
- `sitecore-skills-guide` 0.3.2: names the Angular plugin for an Angular head app.

## 0.31.2 — 2026-11-30

### Changed

Brought in what the official `create-content-sdk-app` template skills and docs say that these skills lacked, each checked against `@sitecore-content-sdk/nextjs` 2.5.1 and the templates on `Sitecore/content-sdk` dev (`d354022e`).

- **llms.txt** in both `sitemap-robots` skills: the route handler (`createLlmsTxtRouteHandler`, Pages Router `LlmsTxtMiddleware`), the rewrite, and that the SDK only serves content managed in SitecoreAI.
- **Cache Components** in the App Router skills: the cache helpers for page and dictionary reads, `BUILD_VALIDATION_SITE` instead of `[]`, never `use cache` around preview, `force-dynamic` not needed, a recipe for adding a cache helper, `/api/revalidate` kept out of the proxy matcher, the dictionary cache kept off.
- **App Router routing:** the segment layout with `setCachedPageParams`, no `headers()` in the segment not-found, `global-error` through `Layout.client.tsx`; `sites.json` comes from `generateSites` and gets a default site only when configured.
- New stop conditions: unsanitized external HTML in `RichText`, client-side fetching of page data, browser-only behaviour unclear, renaming a variant without the Sitecore item; serializable props.

### Fixed

- App Router preview: the plain template reads preview data with `client.getPreviewData(await headers())`; only the Cache Components template passes `searchParams`. The skills said `searchParams` for both.
- App Router `generateStaticParams`: the plain template returns `[]` when it does not generate paths. The skill said to return a default param.
- `content-sdk-app-router-cache-components-and-osr`: the `global-error.tsx` build trap applies to older templates only.
- `content-sdk-debug-layout-probe`: the preview read names both template forms.
- `content-sdk-upgrade-assistant`: the root `CHANGELOG.md` ends at 2.1.0, but each package keeps a current one.
- `content-sdk-pages-router-component-scaffold`: one package for the props types.
- `content-sdk-pages-router-route-configuration`: the template `404.tsx` fetches Sitecore error content only when `generateStaticPaths` is on.

## 0.31.1 — 2026-11-30

### Fixed

- Content SDK skills (24 in `sitecore-content-sdk`, `-nextjs-app-router` and `-nextjs-pages-router`): `compatibility` said Next.js 13+. `@sitecore-content-sdk/*` 2.x requires Next.js 16.2+ and React 19.2+ (its peer dependencies), so the skills now say so. `content-sdk-upgrade-assistant` also needs Node 20.9+ for Next.js 16, and `content-sdk-app-router-component-level-navigation` drops the React 18+ claim.
- `content-sdk-pages-router-multisite-management` and `-route-configuration`: the proxy chain is `PreviewProxy → BotTrackingProxy → MultisiteProxy → RedirectsProxy → PersonalizeProxy`, as in the current `nextjs` template. The skills listed only the last three.
- `content-sdk-app-router-sitemap-robots` and `-pages-router-sitemap-robots`: the "publish is required" rule is stated directly, keeping the measured preview/live result.
- `content-sdk-app-router-dictionary-and-i18n` and `-route-configuration`: the examples use a generic page name.
- `content-sdk-field-usage-image-link-text`: a dated aside is dropped from the `'#'` href rule.

## 0.31.0 — 2026-11-05

### Changed

- `content-sdk-app-router-atoms` 0.4.0: Content Kit `Container` atom and its nested-columns defect, the `capabilities` editing config from stamp `20261104121033`, the Create component route to the builder, and a recipe for adding one atom to an existing app.
- `content-sdk-atomic-design-assessment` 0.1.2: Content Kit now has a container atom.

### Fixed

- `content-sdk-app-router-atoms`: an empty `library` log no longer counts as evidence that low-code is off; the editing host log cannot show it.

## 0.30.0 — 2026-11-05

### Fixed

- `sitecoreai-health-check` 0.2.7: the live-template gate reports "Template with id … was not found" as a P2 advisory instead of crashing, and stays inside Edge's complexity budget. The link crawl fails a video, audio or image source on a dev host.

## 0.29.0 — 2026-11-05

### Fixed

- A setup example showed a real organization id; it is now a placeholder, and the scrub tool rejects the shape.

## 0.28.0 — 2026-11-05

### Fixed

- Grammar in skill text and descriptions after the rename to SitecoreAI.

## 0.27.0 — 2026-11-05

### Changed

- CI runs the tests inside the skills, not only the repository's own checks.
- `content-sdk-app-router-atoms`: the Content Kit notes cite dates instead of commits of a private repository.

## 0.26.0 — 2026-11-04

### Added

- `content-sdk-app-router-atom-create` (beta): deciding atom vs component, the schema (field schemas plus enum tokens), the renderer, container slots and the lock lifecycle. Bundles `scripts/mock-edge.mjs`, a mock Edge/MMS, for a tenant-free `next build && next start` proof.
- `content-sdk-atomic-design-assessment`: which existing components could become atoms. Bundles `scripts/scan-atomic-candidates.mjs`, a read-only scanner that rates each component candidate, partial or keep-code, plus a review rubric and a side-by-side migration plan.

### Changed

- `content-sdk-app-router-atoms` 0.3.0: re-measured on `3.0.0-beta.atoms.20261021204512`. Since that stamp the beta is stable 2.4.1 plus atoms. Also covers the bridge changes, Document validation, theme preview and the Content Kit fix-up recipe.
- `content-sdk-upgrade-assistant`: the beta is no longer described as a fork of pre-2.3.
- `content-sdk-app-router-atoms` pins its scaffold to the measured stamp and says that a newer `beta.atoms` stamp exists and is unmeasured. Design Studio claims are marked `[UNVERIFIED]`, with the 2026-11-03 observation that it only opened `library` mode.

## 0.25.0 — 2026-11-04

`sitecoreai-site-template` 0.4.0, from a real brand-template build through the skill (2026-10-24). Each change has an offline test. The generated PowerShell has been read, not executed on a CM.

### Added

- `datasource.children` creates child items under a page, partial or blueprint datasource, and `datasource.insertOptions` writes the datasource's `__Masters`, so a site made from the template is not blank and authors can add rows in Pages. `verify-template` and `build-blueprint --smoke` read both back.
- `dictionary[]` and `settings{}` in the spec. An unknown top-level spec key now warns instead of vanishing.

### Fixed

- A `variant` on a custom rendering lost the component, because only OOTB renderings ship a `Headless Variants/<rendering>` folder. The generated script now creates the folder and the definition.
- PowerShell literals: all five single-quote look-alikes are doubled, and spec values never reach a double-quoted string or a comment.
- `remove-template` refuses while a module root holds items the generator did not create, including under `Templates` and the script library's `Functions` (`--force` overrides, and names the sites it breaks). An invalid spec now exits 2.
- A placeholder is escaped where it reaches a double-quoted PowerShell string, and a placeholder outside letters, digits, `_ { } / -` is a spec error.
- The dictionary item-name pattern lost its backslashes when emitted, so `a/b` stayed `a/b`. Keys that give the same item name are now an error, and duplicates are checked case-insensitively across page types, pages, partials, blueprints and datasources.
- `verify-template --smoke` fails when the scaffold job is gone or timed out, and says when the Edge check was skipped.
- `variant` and `site:` tokens inside a blueprint are spec errors instead of vanishing. `extract-spec --page` warns when a captured page needs them.

## 0.24.1 — 2026-11-04

### Fixed

- `sitecoreai-site-template`: `verify-template --smoke` removes a collection only when this run created it, and `--collection` without `--keep` is refused (exit 2). Before this, smoke cleanup could remove a reused collection with everything in it.
- The same guard for sites: a site name that already exists is refused before anything is created, and `--site-name` requires `--keep`. Generated names keep their stamp when a long module name is cut, and the cleanup log says when a removal failed.

## 0.24.0 — 2026-11-04

Prepared the repository for public use.

### Changed

- The README is rewritten for a first-time reader, with honest limitations and tested-with versions.
- Skills no longer point to private projects or documents. Lessons, measurements and dates stay. Every changed skill and plugin has a higher version.
- `sitecore-marketplace` and `sitecore-setup` manifest descriptions now match what the plugins contain. Scaffolds are in `sitecore-setup`.
- CI: pull requests from forks run the public scrub rules, because GitHub gives forks no secrets. Pushes to `main` and same-repo pull requests still run the private scan, and fail if the secret is missing.
- The scrub tool has more public rules, with tests that plant a hit for each.
- `scripts/sync-sitecoreai-apis.ps1` defaults to `plugins/sitecore-platform/skills`, and writes specs to the system temp folder.

### Fixed

- `content-sdk-playground-pattern` scaffolded with the Pages Router template. It now uses `--template nextjs-app-router`, and it captures the Edge schema by per-type introspection, since Edge has no schema URL.
- `setup-content-sdk` stated the wrong number of App Router skills.
- `marketplace-sdk-client`: a self-link in the response unwrap matrix.
- `sitecoreai-graphql-schemas` pointed into a file of another plugin. It now names the skill.

### Removed

- Research leftovers: `docs/prep/`, `probes/`, one-shot scripts, the install probe workflow and the design notes.

### Added

- `CONTRIBUTING.md`, `SECURITY.md`, this changelog, and issue and pull request templates.

## 0.22.0 — 2026-11-04

### Changed

- **Breaking:** the router plugins now name Next.js: `sitecore-content-sdk-app-router` became `sitecore-content-sdk-nextjs-app-router`, and `sitecore-content-sdk-pages-router` became `sitecore-content-sdk-nextjs-pages-router`. Skill names did not change. Uninstall the old plugin and install the new one.
- **Breaking:** the personal `solo` plugin left this repository. What remains is eight `sitecore-*` plugins. Uninstall `solo` if you had it.
- `content-sdk-app-router-route-handler-vs-server-action` joined `sitecore-content-sdk-nextjs-app-router`.

### Added

- `sitecoreai-brand-voice` in `sitecore-platform`.
