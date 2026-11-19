---
name: design-library-atomic-reference
description: "The reference atom set and what low-code components cannot do (limits, measured vs assumed). Load when planning atoms, judging an atom list, deciding if a component can be built from atoms, or migrating atoms. Not writing atom code."
license: Apache-2.0
compatibility: "@sitecore-content-sdk/nextjs 3.0.0-beta.atoms, stamp 20261105114751. The contract file is read by design-library-atomic-validate (--diff)."
metadata:
  author: Christian Hahn
  version: "0.3.0"
  status: beta
  verified: "2026-11-19: L1 lists re-measured: a Multilist list rendered through `repeat` on a SitecoreAI test environment (activation created the Multilist field, the editing host rendered every row); children resolver shape captured on preview; facts cross-checked against the Sitecore docs published that day. 2026-11-17: every 'built' atom renders on a SitecoreAI test environment and was used by an agent-built component; the shipped source is the deployed source; each limit is marked measured, by design, or not tested."
---

# The reference atom set and the limits of low-code

Two questions come up in every atomic design conversation, and both need a fixed answer to compare against:

1. **Which atoms should a design system have?** The reference set below: small enough to learn in an afternoon, complete enough that most simple components need nothing else.
2. **What can a low-code component not do?** The limits catalogue: every verdict "keep this as code" should point at one of its entries.

## The reference set

| Atom | Category | Status | Use for |
|---|---|---|---|
| Heading | Typography | built | Titles, from a single-line text field, with a `level` for the outline and `size` for the look |
| Text | Typography | built | Short plain text from a single-line field: an eyebrow, a location, a label, a price line |
| Paragraph | Typography | built | Body copy from a rich text field |
| Date | Typography | built | A date field, formatted in the page language |
| Image | Media | built | An image field |
| Icon | Media | built | One shape from a closed set, decorative unless labelled |
| Button | Action | built | The main call to action, from a link field, with an outlined variant for dark surfaces |
| Link | Action | built | An inline text link |
| Stack | Layout | built | Children in a row or column with token spacing |
| Container | Layout | built | Responsive layout: columns per breakpoint |
| Accordion item | Layout | **proposed** | Disclosure on the native `<details>` element, so no React state |
| Video | Media | **proposed** | A media file or an embed, behind a consent decision |
| Number | Form | **legacy** since 1.1.0 (2026-11-17) | A numeric input, not a display: nothing reads its value in a low-code component. Existing documents still render; do not use it in new ones |
| Repeater | — | **not needed** | Lists are the document's `repeat` field, not an atom (L1) |

Full contracts, the reasons behind each prop and what each atom is not for: `references/atom-set.md`. The machine-readable contract of the built atoms is `assets/reference-contract.json`, in the format of `design-library-atomic-validate --snapshot`. **The source of every built atom ships in `assets/atoms/`**; how to adopt it: `references/adopt.md`.

Facts that change between SDK stamps (stamp, lock gate, index files, Content Kit differences) and the terms every atomic skill uses: `references/facts.md`. When another skill disagrees with it, that page wins.

**Adopt or extend.** A project can use the set as it is, or extend it. An extension is fine when it is an atom (a leaf or a layout, principle A1), it does not duplicate a reference atom, and its reason is written down. Renaming a reference atom or changing its props is not an extension: it breaks every document and every skill that assumes the reference.

**Not atoms**, keep them as coded components: carousel, tabs, navigation, search, forms, and anything that fetches data. **Not needed:** Badge (a Text with a tone) and Divider (Stack or Container spacing).

## The limits

| Id | A low-code component cannot… | Status | What to do instead |
|---|---|---|---|
| L1 | Render a list over child items without losing the parent's fields | measured 2026-11-19: `repeat` over a **Multilist** renders on a real page; child items need the children resolver, which drops the parent's own fields | Model the rows as a Multilist (`references/lists.md`), or keep the list as code |
| L2 | Fetch data (GraphQL, ComponentQuery, APIs) | by design: atoms are leaves or layout | Keep it code |
| L3 | Hold client state: tabs, carousels, menus, toggles | by design in the atoms; the document has `on`, `visible` and `setState`, but the reference atoms emit no events (not tested) | Keep it code; `visible` on a field value works |
| L4 | Be edited inline in Pages | measured: fields edit in the right-hand panel only | Tell authors; it is the same for every low-code component |
| L5 | Bind fields other than text, rich text, number, date, link, image, file to an atom prop | measured: the SDK ships only these field schemas; a document can still walk a Multilist (`repeat`) or test a Checkbox (`visible`) | Model the value as a supported field, or use it through `repeat` or `visible` |
| L6 | Show fixed UI text from the Sitecore Dictionary | not tested: no dictionary binding seen in documents | Use a field, or keep it code |
| L7 | Be changed after activation in place | measured: activation cannot be undone; a change is a new document and a repointed rendering | `design-library-atomic-lifecycle` |
| L8 | Personalise or vary a single atom inside the component | not tested | Personalise the whole component (it is a normal rendering) |
| L9 | Submit a form | by design | Sitecore Forms or a coded form |
| L10 | Read a datasource the way an integrated-GraphQL component does (`fields.data.datasource.<Field>.jsonValue`) | partly tested: any path binds, a `repeat` over the query's `results` rendered locally; not on a tenant | Expect a rendering change on migration; probe before promising more |
| L11 | Host placeholders for other renderings | by design: slots hold atoms, not renderings | Keep page structure (splitters, containers with placeholders) as code |
| L12 | Emit structured data or head content (JSON-LD, meta) | not tested | Keep it in a coded wrapper or the page layout |
| L13 | Read page (route) fields, only its own datasource | not tested: documents bind the component's `/fields` | Move the value to the datasource, or keep a coded wrapper |

Evidence and the probe that would move each "not tested" entry: `references/limits.md`.

## How the other skills use this

- `content-sdk-atomic-design-assessment` rates components against the limits and plans atoms against the set.
- `design-library-atomic-review` compares a project's set with this one (`--reference <this skill>/assets/reference-contract.json`): an atom left out is a note, a same-name atom with a different contract an error, a legacy atom such as Number is not expected. Atom migration moves documents onto it.
- `design-library-atomic-validate --diff` compares a catalog with its own earlier state (a git ref or a snapshot), not with this set: against the reference contract every atom you did not adopt would show as removed.
