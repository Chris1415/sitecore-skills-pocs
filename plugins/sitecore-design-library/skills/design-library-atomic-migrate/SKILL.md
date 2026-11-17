---
name: design-library-atomic-migrate
description: "Migrates custom or older atoms to the reference set and rewrites their low-code documents, reporting every dropped value. Use after a review finds diverging atoms or when upgrading early Content Kit. Not coded components."
license: Apache-2.0
compatibility: "@sitecore-content-sdk beta.atoms head apps. The script is plain Node 18+ and never touches a tenant; validation uses design-library-atomic-validate."
metadata:
  author: Christian Hahn
  version: "0.1.3"
  status: beta
  verified: "2026-11-16: self-test 10/10; the 8 documents of a stock early Content Kit app (free-text props, slots on every atom) went from 32 contract faults against the reference atoms to 0, with 2 settings dropped and 1 structure flagged in the report."
---

# Migrate atoms and their documents to the reference

A project's atoms drift from the reference in two ways: early Content Kit atoms took content from free-text props and declared a slot on every atom, and custom atoms often duplicate a reference one under another name. Migration changes the atoms **and** every document that uses them. Use it only for breaking differences: when `check-atoms.mts --diff <reference contract>` shows V3 only (for example a field-bound Kit installed after 2026-10-05), adopt the reference atoms instead, with no document changes.

**Not covered: Number from a Content Kit installed after 2026-11-04.** It has one `number` prop bound to a Number field; the reference Number has a required `label` Text field and a plain `value`. A bound field cannot become a plain value, and the label has no source, so the script would drop the content. Keep the Kit atom as a project extension under its own key instead: register it as, say, `NumberField`, and migrate the documents with `"Number": { "to": "NumberField", "props": { "number": "number" } }`. The rename clears the review's R2 error (same key, different contract) and loses nothing.

Steps, in order of safety:

1. **Decide the target per atom** from the review (`design-library-atomic-review`): adopt the reference atom, keep a documented extension, or retire.
2. **Write the mapping file.**
3. **Migrate copies of the documents** and read the report.
4. **Validate** the copies against the new atoms.
5. **Ship:** new atoms first (old ones stay readable), then the migrated documents, then retire the old atoms with `legacy: true`.

## The mapping file

```json
{ "atoms": {
  "Heading": { "children": "hoist", "props": {
    "variant": "level", "defaultValue": "text.value", "placeHolderText": null } },
  "Button": { "children": "hoist", "props": {
    "displayName": "link.value.text", "href": "link.value.href", "target": "link.value.target", "rel": null,
    "style": { "to": "variant", "values": { "solid": "primary", "outline": "secondary" } } },
    "set": { "variant": "primary" } },
  "Title": { "to": "Heading", "props": { "copy": "text.value" } }
} }
```

- `"old": "new"` renames; `"new.value"` wraps a free-text value into a field object; `"new.value.key"` composes several old props into one field (a link from label, href and target).
- `{ "to", "values" }` maps enum values; an unmapped value is reported, never guessed.
- `null` drops a prop on purpose; it is still listed in the report.
- `"to"` renames the atom; `"set"` fills defaults of the new contract.
- `"children": "hoist"` moves the children of an atom that loses its slot up into its parent, right after it. On the root there is nowhere to hoist to: the report flags it for a person (wrap the content in a Stack).
- List every prop you keep (`"className": "className"`) so the report only shows what needs a decision.

## Run it

```sh
node <skill>/scripts/migrate-documents.mjs --map atom-migration.json --out migrated/ --doc <file|url> [--doc ...]
node <skill>/scripts/migrate-documents.mjs --map atom-migration.json --out migrated/ --docs-json documents.json
npx tsx <validate skill>/scripts/check-atoms.mts --doc migrated/<each>.json      # from the head app with the new atoms
```

It writes one migrated copy per document, keeping the file name (`old.json` → `migrated/old.json`; a URL becomes its path with `_` for `/`), and `migration-report.json`. Exit 1 when anything was dropped or not placed, so a pipeline stops for a human read.

## Read the report before shipping

| Note | Meaning |
|---|---|
| `dropped` | A value removed on purpose (a setting the reference has no prop for). Confirm the loss with the owner, or add the prop to the target first |
| `unmapped-value` | An enum value with no mapping: add it to `values` |
| `kept-unmapped` | A prop the map does not mention: map it, keep it explicitly, or drop it |
| `binding-check` | A binding moved to a field prop. Old free-text props often bound `/fields/X/value`; the migration binds `/fields/X`, so the state there must be the field object |
| `hoisted` | Children moved out of an atom that has no slot any more: check the result in Design Studio |

Documents without sample state validate their values but not their bindings; the validator says so. Run the published documents (with state) whenever you can.

## Shipping the migrated documents

Activated components cannot be changed in place (limit L7): each migrated document becomes a new document version and the rendering's component reference is repointed. The recipe and its traps: `design-library-atomic-lifecycle`. Migrate one component end to end first, compare it on a test page, then the rest.
