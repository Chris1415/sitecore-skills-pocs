# Atom props and content fields

For the reference atoms (`design-library-atomic-reference`, contract `assets/reference-contract.json`), stamp `20261105114751`. **The catalog in your app is the source of truth:** an app on plain Content Kit atoms has fewer props, and its Container uses only the first `breakpoints` entry (`references/facts.md` in the reference skill).

Design Studio names each content field after the prop it binds to. Do the same, or keep the coded component's field names when converting one.

| Atom | Content prop | Field type | Value in the document's `state.fields` | Value when placing with `fields` |
|---|---|---|---|---|
| Heading | `text` | Single-Line Text | `{ "value": "Title" }` | `Title` |
| Text | `text` | Single-Line Text | `{ "value": "Limited edition" }` | `Limited edition` |
| Paragraph | `richText` | Rich Text | `{ "value": "<p>Body</p>" }` | `<p>Body</p>` |
| Date | `date` | Date | `{ "value": "2026-11-20T00:00:00Z" }` | `20261120T000000Z` |
| Image | `image` | Image | `{ "value": { "src": "https://…", "alt": "…" } }` | `<image mediaid="{GUID}" alt="…" />` |
| Icon | `label` (optional) | Single-Line Text | `{ "value": "Opens in a new tab" }` | the label |
| Button | `link` | General Link | `{ "value": { "href": "/", "text": "Get started" } }` | `<link text="Get started" linktype="external" url="https://example.com" />` |
| Link | `link` | General Link | as Button | as Button |
| Number | `label` | Single-Line Text | `{ "value": "Quantity" }` | `Quantity` |

An **internal** General Link must carry an item id on this site (`linktype="internal" id="{GUID}"`). One with only a URL makes the layout service skip the whole component: it renders nothing, with no error.

## Presentation props

Closed enums mapped to tokens; the contract lists the values. The ones agents use most:
- Heading `level` (h1–h6, the outline) and `size` (sm–2xl, the look), independent of each other. Plain text in the field; the older form `<h2>Title</h2>` still works but is not for new content.
- Text `as`, `size`, `tone`, and `transform: "uppercase"` for an eyebrow.
- Button `variant`: primary, secondary and ghost on light surfaces; inverse and outline-inverse on dark ones.
- `tone: "inverse"` on any typography atom placed on a dark surface.
- Number takes plain `value`, `min`, `max`, `decimalsAllowed` beside its `label` field. It is under review: use it only where a coded component reads the value.

## Layout atoms

- **Stack** (`slots: ["default"]`): `direction`, `gap`, `padding`, `align`, `justify` from closed sets, `wrap` true or false. The default for anything that just stacks or lines up.
- **Container** (`slots: ["default"]`): `breakpoints`, mobile first. The first entry applies from zero; each later one starts at its `from` (sm, md, lg, xl) and changes only what it sets. Values are CSS strings (`direction`, `columns` as a number or `["2fr", "1fr"]`, `gap`, `padding`, `align`, `justify`, `wrap`, `margin`, `width`, `height`, `background`, `border`, `opacity`). Use it for columns that change with the viewport.

## A document using them

```json
{
  "root": "page",
  "elements": {
    "page": { "type": "Container", "props": { "breakpoints": [{ "direction": "column", "gap": "1.5rem" }, { "from": "md", "columns": ["1fr", "2fr"], "gap": "2rem" }] }, "children": ["image", "body"] },
    "image": { "type": "Image", "props": { "image": { "$state": "/fields/image" } }, "children": [] },
    "body": { "type": "Stack", "props": { "direction": "column", "gap": "md", "align": "start" }, "children": ["eyebrow", "heading", "paragraph", "date", "button"] },
    "eyebrow": { "type": "Text", "props": { "text": { "$state": "/fields/eyebrow" }, "size": "sm", "tone": "brand", "transform": "uppercase" }, "children": [] },
    "heading": { "type": "Heading", "props": { "text": { "$state": "/fields/text" }, "level": "h2", "size": "lg" }, "children": [] },
    "paragraph": { "type": "Paragraph", "props": { "richText": { "$state": "/fields/richText" } }, "children": [] },
    "date": { "type": "Date", "props": { "date": { "$state": "/fields/date" }, "format": "long", "tone": "muted" }, "children": [] },
    "button": { "type": "Button", "props": { "link": { "$state": "/fields/link" }, "variant": "primary" }, "children": [] }
  },
  "state": { "fields": {
    "image": { "value": { "src": "https://example.com/image.png", "alt": "Example" } },
    "eyebrow": { "value": "New" },
    "text": { "value": "Title" },
    "richText": { "value": "<p>Body</p>" },
    "date": { "value": "2026-11-20T00:00:00Z" },
    "link": { "value": { "href": "/", "text": "Get started" } }
  } }
}
```

Check a document like this without a head app: `node <design-library-atomic-validate>/scripts/check-against-contract.mjs --contract <reference>/assets/reference-contract.json --doc <file>`. With the head app, before activating: `check-atoms.mts --doc <file>`.
