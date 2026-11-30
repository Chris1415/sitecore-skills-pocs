---
name: content-sdk-app-router-atom-create
description: "Writes a Content SDK atom (beta.atoms): reference check first, atom vs component, field schemas, token enums, renderer, catalog and registry, slots, lock lifecycle, mock proof. Use when adding or changing an atom. Not wiring atoms into an app."
license: Apache-2.0
compatibility: "@sitecore-content-sdk/nextjs 3.0.0-beta.atoms.20261105114751, App Router template, wired per content-sdk-app-router-atoms. Not in the latest stable release. Node 18+ for scripts/."
metadata:
  author: Christian Hahn
  version: "0.2.2"
  status: beta
  verified: "2026-11-17: the worked example is the reference Text atom, deployed to a SitecoreAI test environment's editing host and used by an agent-built component that renders on a page; its code passes check-atoms. 2026-10-29: a Stack atom written, locked, evolved and rendered in five documents via a mock component store."
---

# Create a Content SDK atom (App Router) — BETA

An atom is a **coded, governed building block**. Designers, or an agent, compose atoms into low-code components in Design Studio (Create component) without a deploy. You write the atom once; every component built from it is content. This skill covers writing one. Wiring atoms into an app, the runtime and its traps: `content-sdk-app-router-atoms`. The current stamp, lock behaviour, file rules and terms: the facts page of `design-library-atomic-reference`.

## 0. Check the reference set first

Most atoms a project needs already exist. Open `design-library-atomic-reference` before writing anything:

| The reference… | Then |
|---|---|
| has it, built (Heading, Text, Button, Stack…) | **Adopt it:** copy its source (the reference's adopt guide). Do not write a look-alike |
| lists it as not needed (Badge, Divider, Card) | Do not write it. Use what the reference names instead (a Badge is a Text with a tone) |
| lists it as not an atom (carousel, tabs, navigation) | Keep it as a code component |
| proposes it (Accordion item, Video) | Write it to the proposed contract in the reference's atom-set page |
| has nothing like it | An **extension**: write the reason down, and run `design-library-atomic-review` after adding it |

A gap in an existing atom is usually a new **enum value**, not a new atom. A secondary action on a dark band became Button `variant: "outline-inverse"`, a compatible change.

## 1. Is it an atom?

| The thing… | Make it |
|---|---|
| renders one authored value (text, rich text, number, image, link, date, file) | **leaf atom**, bound through a field schema |
| arranges other atoms (stack, columns) | **container atom** with `slots` |
| has a closed set of looks (size, tone, emphasis) | **one atom with an enum prop**, never one atom per look |
| fetches data, holds state across interactions, reads `useSitecore`, personalizes | **code component**, not an atom (`content-sdk-app-router-component-scaffold`) |
| repeats something per item (cards, links, rows) | **not an atom**: the document's `repeat` field on a Stack or Container (the lists page of `design-library-atomic-reference`) |
| is a whole section (hero, card, CTA band) | **not an atom**: compose it as a document from atoms |

Keep the set small: **8–15 atoms** covers most marketing pages. Every atom is API surface you version forever (§ 6).

## 2. Anatomy

```
src/components/atoms/<name>/<name>.schema.ts   catalog definition (zod) + props type
src/components/atoms/<name>/<name>.tsx         React renderer
src/components/atoms/index.ts                  optional barrel of catalog definitions
src/atoms/catalog.ts                           defineAtomsCatalog: one entry per atom key
src/atoms/registry.tsx                         defineAtomsRegistry ('use client'): key → renderer
src/atoms/index.ts                             exports catalog and registry; exactly one src/atoms/index.*
```

`src/components/atoms/**` and `**/*.schema.ts` must be in `componentMap.exclude`, or each atom is registered as a rendering (`content-sdk-component-naming-traps`).

## 3. The schema

The worked example is the reference **Text** atom, as deployed:

```ts
import { textFieldSchema } from "@sitecore-content-sdk/nextjs/atoms";
import { z } from "zod";

export const textCatalogDefinition = {
  props: z.object({
    text: textFieldSchema().describe("Sitecore Single-Line Text field with short plain text, such as an eyebrow, a location or a label. Rendered as text, never as HTML."),
    as: z.enum(["span", "p", "strong"]).optional().describe("Element: span inside a line, p for a line of its own, strong for emphasis. Defaults to span."),
    size: z.enum(["sm", "md", "lg"]).optional().describe("Body text size from the type scale. Left out, the text inherits the surrounding size."),
    tone: z.enum(["default", "muted", "brand", "inverse"]).optional().describe("Text colour from the design tokens. Use inverse on dark backgrounds."),
    transform: z.enum(["none", "uppercase"]).optional().describe("Letter case: uppercase for an eyebrow or a label. Defaults to none."),
    className: z.string().optional().describe("Optional extra classes, an escape hatch: prefer size, tone and transform."),
  }),
  description:
    "Typography: short plain text from a single-line field, such as an eyebrow above a heading, a location or a price line. Use Heading for titles and Paragraph for formatted copy.",
  example: { text: { value: "Limited edition" }, as: "span", size: "sm", tone: "brand", transform: "uppercase" },
  slots: [],          // leaf; a container declares ["default"]
  version: "1.0.0",
};
export type TextProps = z.infer<typeof textCatalogDefinition.props>;
```

Rules:
- **Authored content goes through a field schema**: `textFieldSchema`, `richTextFieldSchema`, `numberFieldSchema`, `imageFieldSchema`, `linkFieldSchema`, `dateFieldSchema`, `fileFieldSchema`. A document binds it with `{"$state": "/fields/<Field>"}` and the atom receives the field object `{ value }`. There is no checkbox, multi-line or reference-field schema (limit L5).
- **Design decisions are enums mapped to tokens**, never free strings. `size: "sm" | "md" | "lg"` maps to the type scale; a free `size: string` lets every composer invent one. `className` is the single escape hatch, described as such.
- **`description` starts with a category:** Typography, Media, Action, Layout, Form or Data, as `Typography: …` or `Category: Typography. …`. Then say when to use the atom and what to use instead. Studio and agents choose atoms from it; whether Studio's AI reads it is not verified, so write it as if it does.
- **`example` must pass the schema.** The validator checks it (Z4).
- **`withPropMeta(schema, { control })`** is an editor hint (`select`, `text`, `checkbox` are what Sitecore's own atoms use). The vocabulary is not documented.
- **Defaults live in zod** (`.default()`) or in the renderer; a document can leave them out.
- `allowedChildren` / `allowedParents` are hints only: the runtime does not enforce them.

## 4. The renderer

```tsx
import { createElement } from "react";
import { cn } from "@/lib/atoms-utils";
import type { TextProps } from "./text.schema";

const sizeClasses = {
  sm: "text-[length:var(--ds-font-size-body-sm)]",
  md: "text-[length:var(--ds-font-size-body)]",
  lg: "text-[length:var(--ds-font-size-body-lg)]",
};
const toneClasses = {
  default: "text-[color:var(--ds-color-text)]",
  muted: "text-[color:var(--ds-color-text-muted)]",
  brand: "text-[color:var(--ds-color-brand)]",
  inverse: "text-[color:var(--ds-color-text-inverse)]",
};

function PlainText({ as = "span", className, size, text, tone, transform }: TextProps) {
  const value = text?.value == null ? "" : String(text.value).trim();
  if (!value) return null;                      // an empty field renders nothing
  // React escapes the string: a single-line field is never rendered as HTML.
  return createElement(as, {
    "data-slot": "text",
    className: cn(size && sizeClasses[size], tone && toneClasses[tone], transform === "uppercase" && "uppercase tracking-wide", className) || undefined,
  }, value);
}
export { PlainText };
```

- **It is a client component.** Atoms render inside the SDK's `'use client'` wrapper: no `async`, no server-only imports, no data fetching. Hooks are a smell (§ 1).
- **Colours, sizes and spacing come from `--ds-*` tokens**, never palette classes or `dark:` variants. The token names: the token file shipped with `design-library-atomic-reference`.
- **Prerequisites the renderer assumes.** `cn` comes from `src/lib/atoms-utils.ts` (`clsx` + `tailwind-merge`), and the `--ds-*` tokens must be in the global stylesheet. An app that has not adopted the reference set has neither: copy both from `design-library-atomic-reference` (its adopt recipe) first, or the atom fails to compile or renders unstyled.
- **Every internal class is a literal string in `src/`.** Only a document's `className` is compiled at runtime; the atom's own classes reach the page through the build-time Tailwind scan. A class built by concatenation (`` `gap-${n}` ``) is never emitted: use a lookup object.
- **Render values safely.** Plain text through React (escaped). Never `dangerouslySetInnerHTML` on a single-line field. Rich text is HTML: sanitise it, or render it through the SDK's rich text component.
- **Name the renderer so it does not shadow** the SDK's `Text`, the global `Date` or `next/link` (`PlainText`, `DateText`, `TextLink`). The catalog key can still be `Text`.
- **Use `data-slot="<name>"`** on the root; tests and audits select by it.

### Container atoms

Declare `slots: ["default"]` and render `children`:

```tsx
// registry.tsx
Stack: ({ props, children }) => <Stack {...props}>{children}</Stack>,
```

A document lists the children by element id: `{"type": "Stack", "props": {...}, "children": ["title", "cta"]}`. Named slots arrive as `slots` in the renderer props. The reference Stack and Container are the models.

## 5. Register and lock

1. `catalog.ts`: import the definition, add `Text: textCatalogDefinition` under `components`. Keep `stylingSolution: "tailwind"` and `actions: {}`.
2. `registry.tsx`: add `Text: ({ props }) => <PlainText {...props} />`. Keys must match the catalog exactly.
3. If the app keeps the barrel, export the definition from `src/components/atoms/index.ts`.
4. `npm run sitecore-tools:atoms:update`, then commit `.sitecore/atoms.lock.json` with the atom.
5. **The build does not stop on a stale lock**: `atoms validate` exits 0 unless `breakOnError` is on. In CI run `node <atoms skill>/scripts/check-atoms-lock.mjs --app . --fail-on-hash-blind`.
6. Validate: `npx tsx <design-library-atomic-validate>/scripts/check-atoms.mts`, and `--diff origin/<base>` when changing an existing atom.

## 6. Changing an atom later

| Change | Lock signal | What to do |
|---|---|---|
| Add an optional prop or enum value | IV-010 | Bump the minor version, `atoms update`. Existing documents keep working |
| Tighten zod (`.min`, `.max`, `.regex`), edit a prop's `.describe()` / `withPropMeta` | **none** (hash-blind; the atom's `description` is hashed) | Bump the version, then `atoms update` (IV-009) |
| Rename or retype a prop, remove an enum value | IV-010 only | **Breaking** (validator V1). Every document using it renders wrong or crashes. Add a prop instead, or migrate (`design-library-atomic-migrate`) |
| Retire the atom | — | `legacy: true` + `atoms update`. Whether Design Studio then hides it is not verified; old documents still render |
| Delete the atom | MV-013 | Only after no document references it. A missing renderer is a silent null render |

The scaffold's bundled atoms-maintain skill (under `.agents/skills/`) says "delete, then update"; do not follow it while documents may still use the atom.

## 7. Prove it (no tenant needed)

1. Write a fixture folder with `routes.json` (renderings carrying `params.ComponentRef` and `fields`) and `documents.json` (one document per ref, using the new atom).
2. `node scripts/mock-edge.mjs --dir <fixtures> --site <site>`.
3. `.env.local`: `SITECORE_EDGE_PLATFORM_HOSTNAME` and `NEXT_PUBLIC_SITECORE_EDGE_PLATFORM_HOSTNAME` = `http://127.0.0.1:4599`, any context id, `GENERATE_STATIC_PATHS=false`.
4. `npm run build && npx next start -p 3301`, never `next dev`.
5. Assert: `data-slot="<name>"` present per expected instance; every document class in the page's `<style>`; the atom's own classes in the build CSS; an empty field renders nothing.
6. Keep the fixture folder **outside `src/`** (Tailwind would otherwise compile the document classes at build time and hide a runtime-compiler failure).

Document shape: `{ "root": "<id>", "elements": { "<id>": { "type": "<AtomKey>", "props": {...}, "children": ["<id>", ...] } }, "state": {...} }`. On a page, the rendering's fields replace `state.fields`. Next to `props` an element can carry `repeat`, `visible`, `on` and `watch`; the runtime applies them before the atom runs, so an atom needs no code for lists or conditional display. `on` fires only for an atom that calls `emit('<event>')` from its renderer (`({ props, emit }) => …`); the reference atoms emit nothing. Changes to `actions` do not change the lock, so `atoms validate` does not catch them.

After the editing host is deployed, open Studio → **Create component** and check the atom is in the Atoms panel.

## 8. Checklist

- [ ] § 0: the reference has nothing that fits, or the atom is a proposed reference atom; an extension has a written reason
- [ ] § 1 says atom, not component
- [ ] Authored values use field schemas; design choices are token enums; `className` is the only free string
- [ ] `description` starts with a category; `example` passes the schema; `version` is semver
- [ ] Renderer: client-safe, literal token classes, empty-field `null`, `data-slot`, no shadowed names
- [ ] Catalog key = registry key; excluded from `componentMap`
- [ ] Lock updated and committed; `check-atoms.mts` clean; CI lock gate green
- [ ] Rendered in a document via the mock store, `next build && next start`; listed in Studio after deploy
