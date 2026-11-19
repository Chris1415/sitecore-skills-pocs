---
name: design-library-atomic-validate
description: "Validates atoms (principles, wiring, imports, schema), catches breaking catalog changes, and checks low-code documents against atom schemas. Use before activating a component, after changing an atom, or in CI. Not building components."
license: Apache-2.0
compatibility: "@sitecore-content-sdk/nextjs 3.0.0-beta.atoms, measured on stamp 20261105114751 with the reference atoms. Node 18+; tsx and zod 4 in the head app for check-atoms (git for --diff against a ref); check-against-contract needs only Node."
metadata:
  author: Christian Hahn
  version: "0.4.0"
  status: beta
  verified: "2026-11-19: documents with `repeat` and `$item` (lists) are checked in both validators; before, an `$item` typo passed as valid; self-tests 7 and 5 new cases. 2026-11-16: self-test proves each rule can fail (41 checks); on one head app it found the same issues as a manual audit, classified a real atom migration as additive, caught a removed prop, a narrowed enum and a removed atom from a snapshot, and 8 of 8 published documents validated. 2026-11-17: check-against-contract self-test 22/22; run over every atomic skill it found 11 faults in 3 examples, all fixed."
---

# Validate atoms and low-code documents

Three things go wrong with atoms, and none of them shows up in the SDK's own checks:

- **An atom drifts from the design system:** hard-coded colours, `dark:` classes, content in free-text props, raw HTML from a plain text field, a library that brings its own look.
- **An atom's contract changes under existing components:** an atom removed, a prop renamed, an enum value dropped. The lock file sees that something changed, not whether it breaks anything.
- **A document no longer fits its atoms:** an unknown atom, a prop value outside its enum, a binding to a field that does not exist. The SDK's `validateAtomsDocument` checks only the document's structure, and in production nothing validates it at all: a broken document renders nothing.

`scripts/check-atoms.mts` checks all three. The principle rules come from `references/principles.md`.

## Run it

From the head app folder (it imports `src/atoms/catalog.ts`). Without `tsx` in the app, `npm install -D tsx` first: a bare `npx tsx` may fetch a copy that cannot resolve the app's own `zod`.

```sh
npx tsx <skill>/scripts/check-atoms.mts --self-test                 # once: proves every rule can fail
npx tsx <skill>/scripts/check-atoms.mts                             # audit every atom: principles, wiring, imports, schema
npx tsx <skill>/scripts/check-atoms.mts --diff origin/main          # what changed in the atom contracts since a git ref
npx tsx <skill>/scripts/check-atoms.mts --doc doc.json --doc https://<edge>/mms/<path>   # plus documents
npx tsx <skill>/scripts/check-atoms.mts --doc-only --doc doc.json   # documents only, before activating
npx tsx <skill>/scripts/check-atoms.mts --catalog atoms.html        # read-only overview of every atom (.md for Markdown)
```

**The atom overview.** Design Studio lists atoms only in Create component, by name. `--catalog` writes one page from the catalog: category, version, legacy, slots, every prop with its type, field, allowed values and default, the description and the example. No tenant or deploy needed; regenerate it in CI and share it with designers. It reads the app's own catalog, so it needs a head app with its dependencies installed; for the reference set without an app, read `atom-set.md` in `design-library-atomic-reference`.

**Without a head app** (planning a document, or checking examples), check against a contract file instead of real atoms:

```sh
node <skill>/scripts/check-against-contract.mjs --contract <design-library-atomic-reference>/assets/reference-contract.json --doc doc.json
node <skill>/scripts/check-against-contract.mjs --contract <file> --markdown <file.md or folder>   # documents and atom code in Markdown examples
```

It checks the same document faults by prop type and enum values rather than full schemas, and in Markdown also flags palette classes, `dark:` and unknown categories in atom code. Mark an example that is wrong on purpose with `<!-- example:skip <reason> -->` above it.

| Option | Effect |
|---|---|
| `--diff <ref or file>` | compares the catalog with a git ref (files are read with `git show`, nothing is checked out) or a snapshot file of the same app. Not for the reference contract: an atom you did not adopt would show as removed; use `design-library-atomic-review` for that |
| `--snapshot <file>` | writes the current contract, for a later `--diff` where git history is not available |
| `--skip <list>` | turns off groups: `principles`, `structure`, `imports`, `schema` |
| `--doc-only` | skips all four groups: documents only |
| `--atoms-dir <dir>` | where atom sources live (default `src/components/atoms`, one folder per atom, matched to the catalog key) |
| `--json` | machine-readable findings |
| `--strict` | warnings fail too |

Exit codes: 0 clean, 1 errors (or warnings with `--strict`), 2 could not run.

Extra libraries are allowed per project in `atoms-check.json` at the app root, each with a reason: `{"allowImports": {"framer-motion": "brand motion, approved by design"}}`.

## What it checks

**Principles** (each atom's code and description):

| Rule | Level | Finds |
|---|---|---|
| A1 | error | `fetch`, `useEffect`, `useState`, GraphQL in an atom: atoms are leaves or layout |
| A2 | error / warn | children rendered without a slot, or a slot never rendered |
| A3 | warn | description without a category (Typography, Media, Action, Layout, Form, Data); a link atom labelled Media |
| B1 | warn | a free `string` prop an author would write: make it a field schema |
| B3 | error / warn | `dangerouslySetInnerHTML` on a single-line text field (error) or on rich text (sanitize, warn) |
| C2 | error | fixed palette classes (`zinc-*`, `red-*` …) or hex colours instead of tokens |
| C3 | error | `dark:` variants, which follow the viewer's OS, not the page |
| C4 | warn | no `className` escape hatch, or one not described as such |

**Wiring and imports:**

| Rule | Level | Finds |
|---|---|---|
| S1 | error | an atom in the catalog but not the registry (or the reverse): documents using it render nothing |
| S2 | warn | an atom missing from the lock file |
| S3 | warn | no folder for an atom, a folder without `<name>.tsx` or `<name>.schema.ts`, a folder with no catalog entry |
| S4 | warn | an atom not exported from the atoms `index.ts` |
| I1 | error | a package outside the allowed list (React, `next/link`, `next/image`, zod, the SDK, plus `atoms-check.json`), a code component, server-only code |
| I2 | warn | an atom importing another atom, a UI-library primitive (`@/components/ui/*`, whose styling sits outside the tokens), or reaching outside its folder |

**Schema** (Design Studio's props panel and the AI composer read the schema, not the code):

| Rule | Level | Finds |
|---|---|---|
| Z1 | warn | props without `.describe()` |
| Z2 | error | `z.any()` or `z.unknown()` |
| Z3 | warn | a hand-made `{ value }` object instead of an SDK field schema, so Studio shows no field control |
| Z4 | error / warn | an `example` that fails the atom's own schema (error), or no example (warn) |
| Z5 | error / warn | a version that is not semver (error), or no version (warn) |

**Changes** (atoms gone from the lock file always; everything with `--diff`). V stands for version; the principle rules D1–D2 in `references/principles.md` are about layout and are not these:

| Rule | Level | Finds |
|---|---|---|
| V1 | error | breaking: atom removed, prop removed or renamed, type changed, prop became required, enum value dropped, slot removed, required prop added |
| V2 | error | the contract changed but the atom's version did not |
| V3 | note | compatible: optional prop or enum value added, new atom, marked legacy |

**Documents** (`--doc`), each an error: unknown atom, unknown prop, schema failure per atom, a binding with no value in state, children without a slot, missing child, a `repeat` without a child or over a non-array, `$item`/`$index` outside a `repeat`, an `$item` path the first sample row lacks, `className` in use (it blanks Studio's canvas), plus the SDK's structural check. This is the one document validator; `design-library-atomic-build` and `-convert` call it.

## How to read the result

- **Errors** break the design system or the page: fix them before activating or deploying.
- **Warnings** need a decision. A free-text prop can be a legitimate composer setting; say so in its description and accept the warning.
- **Not covered:** layout behaviour (does a column wrap, does an image squash?) needs a render. Compare screenshots at 390, 1280 and 3000 px before and after an atom change, and check the canvas in Design Studio.
- **Before changing an atom,** run `--diff` against the main branch: any V1 means published components break. Add props instead of renaming them, and retire atoms with `legacy: true`. Then fetch every published document and run them all before and after: the same count must still validate.
- **In CI,** run the audit and `--diff origin/<base branch>` on every pull request that touches `src/atoms` or `src/components/atoms`.

## Where documents come from

A published document is served anonymously from `{edge}/mms/<component ref>`. The component's settings carry the ref (`MMSCodeUrl`). After an in-place edit, the rendering item's `ComponentRef` is the source of truth: see `design-library-atomic-lifecycle`.
