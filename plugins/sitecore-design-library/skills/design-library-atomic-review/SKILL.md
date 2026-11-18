---
name: design-library-atomic-review
description: "Judges a project's atom set against the reference set: coverage, divergence, duplicates, component-sized atoms, free-text content, size, categories, each with a proposed change. Use when asked if an atom list is good. Not one atom."
license: Apache-2.0
compatibility: "@sitecore-content-sdk beta.atoms head apps with zod 4 (tested on stamp 20261105114751 and an older 2026-09 one). Reads design-library-atomic-reference/assets/reference-contract.json."
metadata:
  author: Christian Hahn
  version: "0.1.2"
  status: beta
  verified: "2026-11-16: self-test 11/11; a set built to the reference reviews clean; a stock early Content Kit set (5 atoms) gets 1 error and 15 warnings, each with a proposal, matching a manual read."
---

# Review an atom set

`design-library-atomic-validate` checks each atom on its own: tokens, fields, imports, schema. This skill asks the set-level question: **is this the right set of atoms?** Too few and composers fall back to `className`; too many and atoms have become components; two atoms doing one job split every document in two.

## Run it

From the head app folder:

```sh
npx tsx <skill>/scripts/review-atoms.mts --reference <design-library-atomic-reference>/assets/reference-contract.json
npx tsx <skill>/scripts/review-atoms.mts --self-test
```

`--json` for machine-readable output, `--strict` to fail on warnings. Exit 1 only on errors: the review is advice.

**Only a list of names, no code?** Map each name to a reference atom by its job (Title → Heading, Body → Paragraph, CTA → Button, Grid → Container or Stack), apply R3, R4, R6 and R7 by hand, and say that props were not compared.

## What it looks for

| Rule | Level | Finds | Typical proposal |
|---|---|---|---|
| R1 | note | a reference atom the project lacks (legacy reference atoms, such as Number, are not expected) | adopt it when a component needs it |
| R2 | error | same name as a reference atom, different prop types: agents and documents built for the reference fail on it | migrate it (`design-library-atomic-migrate`) or rename it |
| R2 | warn | same name, missing the reference's field props, or fewer enum values | migrate, or add the props as optional |
| R2 | note | same name, extra props | keep them only with a written reason |
| R3 | warn | a custom atom binding the same field types as a reference atom, or as another custom atom | use the reference atom, merge the two |
| R4 | warn | three or more kinds of field, or a slot plus two fields: a component posing as an atom; or an atom with nothing in it | rebuild it from atoms; fold it into another atom |
| R5 | warn | content in free-text props, which authors cannot edit or translate | bind field schemas, then migrate the documents |
| R6 | warn | fewer than 8 or more than 15 atoms | adopt what components need; merge duplicates |
| R7 | warn / note | no Typography, Action, Layout or Media atom; a reference atom in the wrong category; no category at all | adopt the missing group; fix the description |
| R8 | note | a name that is not PascalCase | rename while no document uses it |

## Turning findings into changes

1. **Errors first.** An R2 error means two atoms share a name and not a contract. Decide which wins before anything else is built.
2. **Group the proposals** by kind: adopt (R1, R7), migrate (R2, R5), merge or retire (R3, R4), describe (R7, R8). Each group is one change with one owner.
3. **Retire, never delete.** A merged or replaced atom stays with `legacy: true` until no published document uses it. `design-library-atomic-validate --diff` proves a change does not break documents.
4. **Gaps found while building belong here too.** When a conversion cannot express something with the existing props (for example a component that needs a Button look the variants do not have), add it as a proposal with the component that needs it, rather than reaching for `className`.

The reference set and its reasons: `design-library-atomic-reference`.
