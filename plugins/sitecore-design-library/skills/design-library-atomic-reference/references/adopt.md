# Adopting the reference atoms

`assets/atoms/` holds the source of every built reference atom, laid out as in a head app:

```
src/components/atoms/<name>/   11 atoms: schema + renderer (Icon also icons.ts, Container also container.props.ts)
src/components/atoms/index.ts  barrel of the catalog definitions
src/atoms/catalog.ts           all 11 keys
src/atoms/registry.tsx         all 11 renderers
src/atoms/index.ts             exports catalog and registry
src/lib/atoms-utils.ts         the cn helper (clsx + tailwind-merge)
tokens.css                     the --ds-* design tokens every atom reads
```

Six atoms started as Sitecore's Content Kit (Apache-2.0) and were changed; five were written for the reference. `NOTICE.md` says which.

## 1. Prerequisites

- The app is wired for atoms: exact `beta.atoms` pins, atoms excluded from the component map (`content-sdk-app-router-atoms`; for an app that was not scaffolded on `beta.atoms`, its `references/retrofit.md`).
- The atoms' imports resolve: a `"@/*": ["src/*"]` path alias in `tsconfig.json`, and `clsx@^2.1.1` and `tailwind-merge@^3` installed for `cn`. `tsx` as a dev dependency runs the validator.
- Facts that change between stamps (stamp, lock gate, index files): `facts.md`.

## 2. Copy

1. Copy only the atom folders you adopt into `src/components/atoms/`, and `src/lib/atoms-utils.ts` if the app has none. **An app without atoms so far, new or retrofitted, leaves out Number** (legacy, kept only for documents that already use it) and removes its lines from `catalog.ts`, `registry.tsx` and the barrel: 10 atoms.
2. **Tokens:** paste `tokens.css` into the stylesheet the runtime CSS compiler reads (`registerTailwindCssCompiler('src/app/globals.css')` in `instrumentation-node.ts`). Change the values, never the names: a theme is a different set of values.
3. **Wiring:** a new app can take `src/atoms/*` as they are. An app with atoms already merges the entries for the adopted keys into its own `catalog.ts`, `registry.tsx` and barrel, and keeps exactly one `src/atoms/index.ts`.
4. **Never reuse a key with a different contract.** If the app has its own `Heading` or `Button`, run `design-library-atomic-review` first: replacing it is a migration (`design-library-atomic-migrate`), not a copy.

The renderers for Text, Date and Link are exported as `PlainText`, `DateText` and `TextLink`, so they do not shadow the SDK's `Text`, the global `Date` or `next/link`. Their catalog keys stay `Text`, `Date` and `Link`.

## 3. What changed from Content Kit

Useful when an app already has the Content Kit atoms and moves to the reference contract. The target is `assets/reference-contract.json`.

- **Heading → 1.1.0.** Adds `level` (h1–h6), `size` (sm–2xl, from `--ds-font-size-*`) and `tone` (default, muted, inverse, brand). Renders a real heading element with plain text. A value wrapped in one heading tag (`<h2>Title</h2>`) still works and sets the level when `level` is not given; any other markup is removed instead of injected.
- **Paragraph → 1.0.0.** Adds `size` (sm, md, lg) and `tone` (default, muted, inverse). It still injects the rich text as HTML without sanitising it; the validator warns about that (B3). Sanitise it where content comes from people you do not trust.
- **Image → 1.0.0.** Version only.
- **Button → 1.2.0.** Token colours instead of the fixed zinc look; `variant` (primary, secondary, ghost, inverse, outline-inverse; `outline-inverse` is the outlined action for dark surfaces); `accessibleName` as a Text field. The older `ariaLabel` and `placeHolderText` stay readable so existing documents validate.
- **Container → 1.0.0.**
  - Each `breakpoints` entry takes an optional `from` (sm, md, lg, xl). The first entry applies from zero; each later one starts at its own width and changes only what it sets. Content Kit uses only the first entry, so existing documents with later entries change their layout after adopting: compare them at 390, 1280 and 3000 px.
  - **Nested columns:** children are selected with `:nth-child(n of :not(code.scpm, style))`. Without it a nested Container's own `<style>` takes a column's index and the column collapses (measured: 98 px instead of 936 px). Content Kit still has the defect.
  - Every document value written into the generated CSS passes an allowlist; unsafe values are dropped, not stripped.
- **Number → 1.1.0, legacy.** On the older `label` contract, marked `legacy: true`: copy it only when existing documents use it. A Kit installed after 2026-11-04 has `number: numberFieldSchema()` instead: that is a breaking difference, so keep the app's Number or migrate its documents. Under review (`atom-set.md`): adopt it only where a coded component reads the value.
- No `dark:` classes and no palette colours anywhere (C3, C2).

## 4. Prove it

From the app folder:

```sh
npm run sitecore-tools:atoms:update
npx tsx <validate skill>/scripts/check-atoms.mts
npx tsx <review skill>/scripts/review-atoms.mts --reference <this skill>/assets/reference-contract.json
```

The review compares the set with the reference: an adopted atom shows no R2, an atom you left out is only an R1 note, and Number is not listed. An R2 note that the atom "extends the reference" is a project extension: write its reason down. Do not use `check-atoms.mts --diff` against the reference contract: it compares a catalog with its own earlier state, so every atom you did not adopt shows as removed (V1). Use `--diff origin/<base>` for later changes. Then render a document that uses every adopted atom (`content-sdk-app-router-atom-create` § 7) before deploying the editing host.
