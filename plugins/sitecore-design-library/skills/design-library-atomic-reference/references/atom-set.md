# The reference atoms in detail

Each entry: the contract (props, `?` = optional), why it is shaped that way, and what it is not for. Every content prop is a Sitecore field schema; every presentation prop is a closed enum that maps to `--ds-*` design tokens; every atom has an optional `className` described as an escape hatch. Rules cited (A1, B3 …) are the atomic design principles in `design-library-atomic-validate/references/principles.md`.

## Typography

**Heading** `1.1.0` — `text: Text`, `level?: h1…h6`, `size?: sm…2xl`, `tone?: default | muted | brand | inverse`
- Renders plain text in a real heading element. `level` is the outline, `size` is the look: they are independent on purpose.
- An older value that wraps the text in one heading tag (`<h2>Title</h2>`) still works and sets the level; any other markup is removed (B3).
- Not for: short labels or metadata (use Text), body copy (Paragraph).

**Text** `1.0.0` — `text: Text`, `as?: span | p | strong`, `size?: sm | md | lg` (body scale), `tone?: default | muted | brand | inverse`, `transform?: none | uppercase`
- Plain text from a single-line field, escaped. Fills the gap that pushed authors to misuse Heading for an eyebrow, a location or a price line; found while converting a coded CTA band.
- Not for: anything with formatting (Paragraph).

**Paragraph** `1.0.0` — `richText: RichText`, `size?: sm | md | lg`, `tone?: default | muted | inverse`
- Rich text rendered as HTML (B3: sanitise it, or render through the SDK's rich text component).
- Content Kit's version had no `version`; the reference gives it `1.0.0`.

**Date** `1.0.0` — `date: Date`, `format?: short | medium | long | full`, `showTime?`, `tone?: default | muted`
- Formats in the page language, in UTC, so server and browser agree. Renders `<time datetime>`.
- An empty Sitecore date (`0001-01-01`) renders nothing.

## Media

**Image** `1.0.0` — `image: Image`
- Proposed additions: `aspect?: auto | square | video | portrait` and `fit?: cover | contain`, with defaults that keep today's look.

**Icon** `1.0.0` — `name: <closed set>`, `size?: sm | md | lg | xl`, `tone?`, `label?: Text`
- A closed set of shapes drawn with `currentColor`, never free SVG (C1). Decorative (`aria-hidden`) unless the label field has text.
- The set is the design system's, not a library's: extending it is a design decision, and it is versioned with the atom.

**Video** *(proposed)* — a file field or an embed URL. Needs a consent decision for third-party embeds before it can be a reference atom.

## Action

**Button** `1.2.0` — `link: Link`, `variant?: primary | secondary | ghost | inverse | outline-inverse`, `accessibleName?: Text`
- `accessibleName` is a field so authors can translate it. The older free-string `ariaLabel` and the composer hint `placeHolderText` are kept readable for existing documents (deprecated, B1).
- Not for: inline links in a sentence or a list (Link).
- On a dark surface use `inverse` (filled) and `outline-inverse` (outlined); `secondary` and `ghost` paint dark text. `outline-inverse` was added in 1.2.0 when a converted CTA band needed both on one dark band: a compatible enum value, not a new atom.

**Link** `1.0.0` — `link: Link`, `tone?: default | muted | brand | inverse`, `underline?: always | hover | none`
- Internal links render through the framework router, external ones as `<a>` with `noopener`.

## Layout

**Stack** `1.1.1` — slot `default`; `direction?: row | column`, `gap?`, `padding?: none…xl` (spacing tokens), `align?`, `justify?`, `wrap?`
- `wrap` is off by default and applies to rows only: a column never wraps, because a wrapping column spills sideways on wide screens (principle D2).
- 1.1.1 corrected its description, which called it "the only atom that accepts children" (Container has a slot too). The atom's description is part of the lock hash, so the lock changed with it.

**Container** `1.0.0` — slot `default`; `breakpoints?: [ … ]`, mobile first
- Columns per breakpoint; every entry after the first starts at its own `from` width (Content Kit used only the first). Content Kit's free CSS values stay allowlisted; prefer token enums for gap, padding and background (proposed).

**Accordion item** *(proposed)* — slot `default`; `summary: Text`, `open?`
- On native `<details>`/`<summary>`, so it is interactive without React state (A1). Test accessibility and the editing canvas before adopting.

**Repeater** *(Sitecore roadmap)* — renders its slot once per child item. The single biggest unlock for list components (limit L1). Do not build a home-made one: plan components so that a Repeater can wrap them later.

## Form

**Number** `1.1.0`, **legacy** — `label: Text`, `value?`, `min?`, `max?`, `decimalsAllowed?`
- A native input with no form behind it. Keep it only where a coded component reads the value; otherwise retire it with `legacy: true`. Under review.

## Deliberately absent

| Asked for | Why not |
|---|---|
| Badge | A Text with a tone |
| Divider | Spacing or a border on Stack or Container |
| Card | A component built from atoms, not an atom |
| Carousel, Tabs, Menu | Client state (L3) |
| Search, Navigation | Data fetching (L2) |
