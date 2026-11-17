# Limits of low-code components: evidence and next probe

Status words: **measured** (seen on a SitecoreAI environment with the stated SDK stamp), **by design** (follows from what an atom is), **not tested** (an assumption until the probe runs). Re-check a measured limit on every new SDK stamp: this is a beta.

| Id | Limit | Status and evidence | Probe that would change it |
|---|---|---|---|
| L1 | No list over child items | Not available on stamp 20261105114751: no repeat construct in the document format and no Repeater atom. Sitecore has it on the roadmap. In two inventories it blocked 29 of 76 starter-kit families and 67 of 150 brand-app components, the largest single blocker | Re-check each SDK stamp for a Repeater or a repeat construct |
| L2 | No data fetching | By design: atoms render what the document binds; fetching inside an atom breaks the editing canvas and caching | None |
| L3 | No client state | By design (A1). Exception to test: native `<details>` gives disclosure without React state | Build the Accordion item atom; check keyboard, screen reader and the Studio canvas |
| L4 | No inline editing in Pages | Measured 2026-11-16: in Pages, a low-code component's fields are edited in the right-hand panel only, on the same stamp | Re-check on each stamp |
| L5 | Supported field types only | Measured: the SDK exports text, number, rich text, date, link, image and file field schemas, nothing for checkbox, droplist, droplink, multilist or tree fields | Re-check the SDK exports on each stamp |
| L6 | No dictionary text | Not tested. No dictionary binding has been seen in a document | Bind a document prop to a dictionary key and render it in Pages and on preview |
| L7 | No in-place change after activation | Measured: activation is one-way; changing an active component means a new document and repointing the rendering's component reference | Watch the Components API for an update route |
| L8 | No per-atom personalisation | Not tested. The component is an ordinary rendering, so whole-component personalisation should work like any other | Personalise a low-code component on a test page and check preview and live |
| L9 | No form submission | By design | None |
| L10 | Different datasource shape from integrated-GraphQL components | Not tested. Kit components read `fields.data.datasource.<Field>.jsonValue`; a document binds `/fields/<Field>` | Migrate one such component and record whether the template, the rendering or both had to change |
| L11 | No placeholders inside a low-code component | By design: a document's slots hold atoms; a placeholder holds renderings chosen per page | None |
| L12 | No structured data or head output | Not tested: no atom emits `<script type="application/ld+json">`, and adding one would put markup outside the token system | Try a JSON-LD atom bound to fields; check it renders server-side |
| L13 | No page (route) fields | Not tested: documents bind `/fields/<Name>` of the component's datasource; no route binding has been seen | Bind a prop to a route field and render it on preview |

## Reading a verdict

A component is **low-code** when no limit applies, **partial** when a limit applies to part of it (a coded shell can place a low-code card), and **keep code** when a limit applies to its core. Name the limit id in every partial and keep-code verdict, so the verdict can be revisited when the limit moves.
