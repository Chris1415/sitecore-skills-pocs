# Lists in a low-code component

A document renders a list with the `repeat` field on a slot atom (Stack or Container). No Repeater atom exists or is needed. Measured 2026-11-19 on stamp `20261105114751` (limit L1 in `limits.md`).

## How it works

`repeat` renders the element's children once per item of an array in state. On a page, the state is the rendering's `fields`, so any array in the layout data can be the list. Inside the repeated children, `{ "$item": "<path>" }` reads from the current item and `{ "$index": true }` gives its position. Paths are JSON pointers without the leading `/`.

```json
{
  "root": "list",
  "elements": {
    "list": { "type": "Stack", "props": { "direction": "column", "gap": "md" },
              "repeat": { "statePath": "/fields/Cards", "key": "id" }, "children": ["card"] },
    "card": { "type": "Stack", "props": { "gap": "sm" }, "children": ["title", "body"] },
    "title": { "type": "Heading", "props": { "text": { "$item": "fields/Title" }, "level": "h3" }, "children": [] },
    "body": { "type": "Paragraph", "props": { "richText": { "$item": "fields/Body" } }, "children": [] }
  }
}
```

- `key` names a stable property of each item (`id` for Sitecore items). Without it the index is used.
- `visible` on the repeated element filters items: `"visible": { "$item": "fields/Featured/value", "eq": true }`.
- A nested list reads from the enclosing item: `"repeat": { "statePath": { "$item": "fields/Links" } }`. This form is valid only inside another `repeat`.
- An empty array renders the wrapper and no rows.
- A `repeat` with no child is rejected by the SDK's structural check.

## Which data model

| Rows come from | Layout data | Status |
|---|---|---|
| A **Multilist** (or Treelist) field on the component's datasource | `fields.<Field>` = `[{ id, url, name, displayName, fields }]` | **Proven on a tenant**: activation created the Multilist field, the editing host rendered every row. The parent's own fields stay available |
| **Child items** of the datasource, with the Datasource Children resolver on the rendering | `fields.items` = the same item shape | Shape captured on preview, render proven locally. The resolver replaces `fields`, so the parent's own fields (a heading, an intro) are gone. Setting a resolver on an activated rendering is an undocumented use of Authoring GraphQL |
| An integrated-GraphQL query on the rendering | `fields.data.datasource.children.results` | Rendered locally only (L10) |

Default to a **Multilist**: it is the only route that keeps the parent's fields and needs no undocumented call. Design Studio offers it in its field picker (Select: Checklist, Droplist, Multilist, Multilist with search, Multiroot treelist, Treelist; "Configure components fields" in the Sitecore docs), and the docs give its layout shape: Multilist and Treelist "map directly to an object `{}` or array `[]`", with no `value` wrapper ("Field types in rendering data"). Its cost is the one `content-sdk-collection-data-model` names: an author picks rows that exist elsewhere instead of adding them in place, and the rows need a home (a shared folder, or the component's data folder).

## Known cost: list semantics

Stack and Container render `<div>` elements, so a repeated list loses the `<ul>`/`<li>` markup that tells a screen reader it is a list of N items. Where that matters (navigation, link lists, steps), keep the list as code, or extend Stack with an element choice (`as: ul | li`) and write the reason down. Not built in the reference set.

## Not known yet

Sitecore's docs page "Set a repeater for an array" is about the older Component builder (FEaaS), not about atoms: do not follow it for a low-code component.

- Whether Design Studio can author `repeat`, or shows a document that has one. No UI for it was seen. A document with `repeat` can be built and saved through the Components API (`design-library-atomic-build`); the store keeps it unchanged.
- Whether the Studio canvas draws a list without sample rows, and what the mock datasource holds for a Multilist.
- How authors pick the rows in Pages: the Multilist is edited in the right-hand panel like every other field (L4); not tried yet.

## Check it

`check-atoms.mts --doc` (`design-library-atomic-validate`) checks `repeat` and `$item`: `$item` outside a `repeat`, a `repeat` whose `statePath` is not an array in the sample state, and an `$item` path that the first sample item does not have. Give the document sample state with at least one row, or the rows' bindings are not checked.
