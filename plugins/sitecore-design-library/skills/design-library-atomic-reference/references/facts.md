# Current facts and terms

The one place for facts that change between SDK stamps, and for the words the atomic skills use. When another atomic skill disagrees with this page, this page wins and the other skill has a bug.

**Last checked: 2026-11-19** on a SitecoreAI test environment with an App Router head app, and against the Sitecore docs published that day.

## The SDK

| Fact | Value |
|---|---|
| Measured stamp | `3.0.0-beta.atoms.20261105114751` for `@sitecore-content-sdk/nextjs`; `cli` is `2.5.0-`, `events`, `personalize` and `analytics-core` are `2.2.0-` on the same stamp. It is the `beta.atoms` dist-tag on 2026-11-17 |
| Older measured stamps | `20261104151713` (2026-11-05), `20261021204512` (2026-10-29). Anything a skill says about those is history |
| Field schemas | `textFieldSchema`, `richTextFieldSchema`, `numberFieldSchema` (from `20261103095219`), `dateFieldSchema`, `linkFieldSchema`, `imageFieldSchema`, `fileFieldSchema`. Nothing for checkbox, droplist, droplink, multilist or tree fields (limit L5) |
| Pages Router, cache-components template, Angular, .NET | Not supported by these skills. Pages Router scaffolds atoms but renders them unstyled; cache-components returned 500 |

Check the tag before trusting any of this: `npm view @sitecore-content-sdk/nextjs dist-tags`.

## The lock file

- `.sitecore/atoms.lock.json` records each atom's version and a hash of its schema. Regenerate it with `npm run sitecore-tools:atoms:update` and commit it with the atom.
- **A stale lock does not fail the build by default.** The scaffold's `build` and `dev` scripts run `sitecore-tools project atoms validate`, which prints its codes and **exits 0** unless `atoms.validation.breakOnError` is `true` in `sitecore.cli.config.ts`. Only a missing `src/atoms/index.ts(x)` (MV-010) or a missing `catalog` export (MV-011) stops it.
- To make the lock a gate, set `breakOnError: true`, or run `check-atoms-lock.mjs` from `content-sdk-app-router-atoms` in CI.
- The hash misses a prop's `.describe()`, `.min`/`.max`, `withPropMeta` and `stylingSolution`. Bump the atom's `version` by hand for those. The atom's own `description` **is** hashed (measured 2026-11-17: changing only Stack's description changed its hash), and so is nothing about `version`.

## Files

| File | What it is | Rule |
|---|---|---|
| `src/atoms/index.ts` | The entry the CLI and the bundler read: exports `catalog` and `registry` | **Exactly one** `src/atoms/index.*`. The scaffold writes `index.tsx`, Content Kit writes `index.ts`; with both, the lock checks one catalog and the page renders the other. Keep `index.ts` |
| `src/atoms/catalog.ts`, `registry.tsx` | Catalog key → schema; registry key → renderer | The keys must match |
| `src/components/atoms/index.ts` | A barrel exporting each atom's catalog definition (Content Kit convention) | Optional; the validator warns (S4) when an atom is missing from it |
| `src/components/atoms/<name>/` | `<name>.schema.ts` and `<name>.tsx` | Excluded from the component map, or each atom becomes a rendering |

## Atoms and the set

- **Content Kit ships 6 atoms** (Button, Heading, Paragraph, Image, Number, Container). The reference set has 11 built. **Target 8–15** for a project; `design-library-atomic-review` warns outside that range.
- **Container** in Content Kit uses only the first `breakpoints` entry. The reference Container 1.0.0 uses all of them, each from its own `from` width. Check which one the app has before writing a responsive document.
- **Number** in the reference set (and the Content Kit before 2026-11-04) is `label` (Text field) plus plain `value`, `min`, `max`, `decimalsAllowed`. The current Content Kit registry has `number: numberFieldSchema()` instead. The reference Number is **legacy** from 1.1.0: a number input with no form behind it, not a way to show a number. The reference set has 10 atoms for new work.
- **Heading** 1.1.0 takes plain text and a `level`. A value wrapped in one heading tag (`<h2>Title</h2>`) still works and is the older Content Kit form; write plain text in new content.

## Undocumented calls

Sitecore does not document these. They worked on one test environment and can change or stop without notice. Every skill that uses one marks it `[UNDOCUMENTED]`.

| # | Call | Host | Used for | Without it |
|---|---|---|---|---|
| U1 | `POST /datasources/mocks?siteId=` | Components API, `https://edge-platform.sitecorecloud.io/authoring/api/v1` | The mock datasource Studio's canvas needs (`design-library-atomic-build` step 9) | A person clicks generate in Studio |
| U2 | `GET /mms/<path>` (anonymous), and `settings.MMSCodeUrl` on `PATCH /components/{id}` | `https://edge-platform.sitecorecloud.io` | Reading a saved document back before activation; diagnosing a component that renders nothing | No way to check a document before it goes live |
| U3 | `updateItem` on the rendering's `ComponentRef` field | Authoring GraphQL (documented API, undocumented use) | Changing the layout of an activated component (`design-library-atomic-lifecycle`) | Build a new component and swap it on every page |
| U4 | `deleteItem` on the items activation creates, in order | Authoring GraphQL (documented API, undocumented use) | Removing an activated component (`design-library-atomic-lifecycle`) | A developer deletes them by hand |

What the Sitecore docs of 2026-11-19 say about them:
- **U1, U2:** nothing. The docs say only that visualization data sources "are stored in a dedicated folder in the backend", and name no store URL.
- **U3:** half. How the rendering picks a variant is documented: `ComponentRef` holds `|`-separated document paths, the last path segment is the variant name, and the `fieldNames` parameter selects one, falling back to `default`. Writing `ComponentRef` yourself is not. Measured on this stamp: the SDK reads lower-case `fieldNames` while Sitecore delivers `FieldNames`, so a second variant may never be selected (`content-sdk-app-router-atoms`, API surface).
- **U4:** confirmed as a gap: "activated variants cannot be removed from Design Studio. To delete an activated component, contact a developer for assistance."

The rest of the build path is documented: the Components API ([public reference](https://api-docs.sitecore.com/sai/components-api): drafts, activation, categories, `PATCH /components/{id}`, component and variant metadata), the Agent API, the Sites API and the Publishing API. Its `DELETE` exists for drafts only.

## What the Sitecore docs say (2026-11-19)

Atoms and themes were announced on 2026-11-19 ("Meet atoms and themes" in the SitecoreAI changelog) as **Early Access**, "intended for testing in non-production environments", installed with `npx create-content-sdk-app@beta.atoms`. The facts below are from those pages; anything measured is marked.

- **Prerequisites:** a SitecoreAI environment "with Sitecore Stream enabled"; Design Studio needs Content SDK 1.1.0 or later; **activation needs Content SDK 2.3** ("If you are using an earlier version, you must save the component and variants instead").
- **Variants in Design Studio:** "Create variant" on the component tab (AI prompts, up to 5 queued, up to three images of 20 MB or less; Admin or Advanced roles). "Click **Save variant** to save the variant of an active component, or **Activate** to activate the component and its new variant." In the activation dialog, "draft variants that are not activated are automatically deleted": select every variant to keep. The name and the section cannot change after activation.
- **States:** only Draft and Active; versioning and custom permissions are "planned for future development cycles". "There is currently no defined path for moving themes or components built in Design Studio between environments."
- **Document runtime:** element fields `on`, `visible`, `repeat` and `watch` sit next to `props`; `$state`, `$item` and `$index` read values; built-in actions `setState`, `pushState`, `removeState` and `validateForm` need no catalog entry. Lists: `lists.md`.
- **Lock file:** "checks component definitions, not action definitions. An action-only edit doesn't fail `atoms validate`." Metadata validation does not check rendering.
- **Styling:** `stylingSolution` is `tailwind` or `inline-css` (default `inline-css`). A custom compiler can be set with `setAtomsCssCompiler` from `@sitecore-content-sdk/core` (the docs call their example illustrative). The Pages Router starter has no CSS compiler.
- **Themes:** site theming is `defineConfig({ theming: { mode: 'site' } })`, with the body class `sc-ds-theme`; the theme stylesheet is served from `{edge}/authoring/api/v1/themes/delivery/{siteName}/web-css?contextID={clientContextId}`. A design schema is imported as DTCG 2025.10 JSON ("Figma and Token Studio exports are not supported"), one per rendering host; saving and publishing a theme are separate actions; in Early Access a theme applies to a whole site. Details: `content-sdk-app-router-atoms`.
- **Content Kit starters:** Button, Heading, Image, Container, Number, Paragraph (the six this skill builds on).
- **Content model in Design Studio:** the field picker offers Text (short, long), Rich text, Number (number, integer), Boolean, Date time, Link (general link, droplink, droptree), Media (image, file) and Select (checklist, droplist, multilist, multilist with search, multiroot treelist, treelist). Per the docs, "configuration changes made to active components are automatically saved and instantly reflected", and fields can be added to an existing component's model; not measured for a low-code component. Fields can also be managed through the [Content Types API](https://api-docs.sitecore.com/sai/content-types-api).
- **"Repeater" in the Sitecore docs** ("Set a repeater for an array") is the older Component builder (FEaaS), not atoms. Atoms use the document's `repeat`.

## Design Studio

- The **Atoms panel** appears under Studio → **Create component** only, not when opening an existing component. **It is the only place in SitecoreAI that lists the atoms**: there is no read-only list, no API and no page for them. Seen on one test environment on 2026-11-05, 2026-11-16 and 2026-11-17. Which tenants have it is not known: a missing panel does not prove the app is broken.
- What the panel shows (2026-11-17): every catalog key in catalog order, as a name under a generic icon, with a search box. No description, category, version or props. One view showed 10 of 11 atoms; a reload showed all 11.
- **`legacy: true` does not hide an atom in the panel.** Number stayed listed after its legacy version was deployed (2026-11-17). Legacy is enforced by the skills' validators, not by Studio.
- **A read-only list with details:** `check-atoms.mts --catalog atoms.html` in `design-library-atomic-validate`, generated from the code.
- Whether Studio's AI reads an atom's `description` and `example` is not verified. Write them as if it does: they cost nothing.
- Inline editing inside a low-code component: **none**. Fields are edited in the right-hand panel (L4, measured 2026-11-16).

## Content when converting

Activation creates a **new** datasource template from the component's fields. Content is **copied** into new datasource items; the coded component's items stay where they are, so both run side by side. Keep the field names and types the same so the copy is 1:1. Reusing the coded component's own template is not tested.

## Validating documents

One validator, two entry points, in `design-library-atomic-validate`:
- `check-atoms.mts --doc <file|url>` from the head app: the document against the app's real atoms, plus the SDK's structural check. Use it before activating.
- `check-against-contract.mjs --contract <file> --doc <file>` without a head app: the document against a contract file, such as the reference contract. Use it while planning.

## Terms

| Term | Meaning |
|---|---|
| **Stamp** | The timestamp suffix of a beta build (`3.0.0-beta.atoms.<stamp>`); every `@sitecore-content-sdk/*` package must use the same one |
| **Content Kit** | Sitecore's official registry of six starter atoms (`content-kit.vercel.app`), installed with shadcn. The reference set builds on it |
| **Atom** | A coded building block: a renderer plus a zod schema, registered in the catalog. Changes need a deploy |
| **Low-code component** | A component composed from atoms in Design Studio. Content, not code: no deploy |
| **Document** | The JSON a low-code component is stored as: `root`, `elements`, `state`. Also called the layout |
| **Component store** | Where documents are kept and served from: `{edge}/mms/<path>`. The SDK and Sitecore's code call it **MMS** |
| **ComponentRef** | The rendering parameter that names a component's document path. What pages and Studio actually read |
| **Activation** | Turns a draft into a rendering, data template and folder. One-way (L7) |
| **Mock datasource** | Sample content Studio's canvas needs to draw a component. Only the UI creates one on its own |
| **Create component** | Design Studio's builder for low-code components. Not Sitecore's older **Component builder** (FEaaS), whose "low code components" are a different product |
| **Page Builder** | The page editor in SitecoreAI Pages, where authors place components |
| **Reference set** | The atom set in this skill. **Adopt** = use a reference atom as is; **extend** = add an atom the reference does not have, with a written reason |
| **Finding levels** | `error` fails a check, `warn` needs a decision, `note` is information (`info` in JSON output) |
