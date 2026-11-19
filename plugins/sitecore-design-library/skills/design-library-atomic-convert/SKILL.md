---
name: design-library-atomic-convert
description: "Converts one coded Content SDK component into a low-code component built from atoms: map fields and markup to atoms, list what is lost, build side by side, compare, swap. Use when a component was rated low-code. Not rating components."
license: Apache-2.0
compatibility: "@sitecore-content-sdk/nextjs 3.0.0-beta.atoms, stamp 20261105114751, on SitecoreAI with Design Studio low-code. Builds through design-library-atomic-build."
metadata:
  author: Christian Hahn
  version: "0.1.2"
  status: beta
  verified: "2026-11-16: a coded CTA band (eyebrow, headline, rich text body, two links) converted to a low-code component with the same field names, built and activated through the APIs in 14 s, rendered with the same structure at 1280 and 390 px, no overflow, no console errors."
---

# Convert a coded component to a low-code component

The assessment (`content-sdk-atomic-design-assessment`) says *which* components can move. This skill moves one. The coded component stays untouched until the low-code one has proven itself on real pages.

## 1. Check the verdict still holds

Read the source. If any limit in `design-library-atomic-reference` applies to the component's core (a list over items, state, fetching, placeholders), stop: it is partial or keep-code. A limit on a detail (a motion effect, an editing-only placeholder) is a loss to record, not a blocker.

## 2. Map it

Write a mapping table before anything else. One row per authored field and per piece of structure:

| Source | Becomes | Note |
|---|---|---|
| `Eyebrow` (Single-Line Text) | Text, `transform: uppercase`, `size: sm` | Needed the Text atom: Heading would have been wrong |
| `Headline` (Single-Line Text) | Heading, `level: h2` | Level kept from the source's `tag="h2"` |
| `Body` (Rich Text) | Paragraph | |
| `PrimaryCta`, `SecondaryCta` (General Link) | Button `inverse`, Button `outline-inverse` | The band is dark: `secondary` paints dark text on it. The measured conversion used primary and secondary, which is how the gap was found; `outline-inverse` came after |
| Two-column grid, actions on the right | Container: column first, `columns: [2fr, 1fr]` from `md` | Mobile first: one column by default. Needs the reference Container: Content Kit's uses only the first entry |
| `.reveal`, `.magnetic` motion | — | **Lost:** no motion atom |
| Locale-prefixing link wrapper | — | **Lost:** check links in every language |
| `showText` / `isEditing` placeholders | — | **Lost:** authors edit in the side panel (L4) |

A list (`fields.Cards.map`, `fields.items.map`) becomes a Stack or Container with `repeat` and `$item` bindings (the reference skill's lists page). Rows from a Multilist keep their data model; child-item rows need the children resolver on the new rendering, or a move to a Multilist. A `{field.value && …}` guard becomes `visible` on the element.

Rules for the mapping:
- **Keep the field names and types.** The new datasource template then has the same fields, so content moves 1:1 and the code still reads the same way to developers.
- **Every structural choice becomes a prop**, never a `className`. If no prop expresses it, the atom set has a gap: note it and take it to `design-library-atomic-review`, do not hard-code it.
- **Map tokens, not pixels.** The look comes from the design system's tokens. A different brand look is a theme, not a conversion task.
- **List every loss.** The owner decides whether a loss is acceptable before anything is activated.

## 3. Build it side by side

1. Write the document with the mapped atoms and bindings (`{"$state": "/fields/<Name>"}`) and sample state.
2. Validate it from the head app: `npx tsx <design-library-atomic-validate>/scripts/check-atoms.mts --doc-only --doc <file>`. Activation is one-way (L7): fix everything first.
3. Build, activate and place it on a test page with `design-library-atomic-build`. The coded component keeps running on its pages.
4. **Content values for links:** an *internal* General Link must point at an item that exists on this site (`id="{GUID}"`). Measured: an internal link with only a URL made the layout service skip the whole component (`isContentResolved: false`), so it rendered nothing, with no error. Content copied from another site needs its links remapped.

Activation creates a new datasource template for the low-code component. Content is **copied** into new datasource items; the coded component's items stay, so both run side by side. Reusing the coded component's existing template is not tested.

## 4. Compare

- Screenshot the original and the new one at 390, 1280 and 3000 px, element-scoped.
- Compare **structure**, not the theme: element order, heading levels, link targets and labels, the mobile layout, no horizontal overflow, no console errors.
- Read the rendered HTML too: an empty component is often a content problem (step 3.4), not a document problem.

## 5. Swap and retire

Swap the rendering per page, starting with low-traffic pages: add the new component with the copied content (Agent API, `sitecoreai-agent`), remove the coded one (`sitecoreai-pages`), and publish. When no page uses the coded rendering, remove it from the available renderings, then delete the code in a later release. Record the conversion (mapping table, losses, screenshots) in the project's decision log.
