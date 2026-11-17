# Atomic design principles for SitecoreAI atoms

*Draft 1, 2026-11-16. These are the rules our atoms, analyses, skills and migrations measure against. Each rule names why it exists and how to check it. Written for public use: no environment details.*

An atom is code a developer maintains. A component made of atoms is content an author or an agent composes. Every rule below protects one of those two sides from the other.

## A. What an atom is

**A1. An atom is a leaf or a layout, nothing else.** No data fetching, no effects, no client state beyond what a native element already holds.
*Why:* a component built from atoms is a JSON document rendered inside an existing request. Data and state belong in coded components.
*Check:* no `fetch`, `useEffect`, `useState`, GraphQL or `use client` state in the atom's files.

**A2. Only layout atoms take children.** They declare `slots`. A leaf atom has `slots: []`.
*Check:* the catalog's `slots` match the renderer: a leaf never renders `children`.

**A3. One atom, one job, named for that job.** The description starts with a category from a fixed list (Typography, Media, Action, Layout, Form, Data) and says when to use it, not only what it is.
*Why:* Design Studio and AI choose atoms from these descriptions.

## B. Content stays authorable

**B1. Every authored value comes from a field.** Text, rich text, link, image, date and file props use the SDK field schemas, so authors edit them in Pages, translate them and personalize them.
*Check:* no free `z.string()` prop whose value an author would reasonably write (a label, a heading, an accessible name).

**B2. Free props are presentation choices, never content.** A free prop is allowed only for a choice a composer makes once per component: a variant, a size, a layout. Accessible names and placeholder text are content, so they come from fields too.

**B3. Render authored HTML only through the SDK's field rendering, or sanitize it.** Rich text is HTML by design. A single-line text field is not, so an atom never injects it as raw HTML.

**B4. Atoms stay editable when empty.** In editing mode an empty field still renders something selectable, such as a placeholder. Outside editing it renders nothing.

## C. Design stays governed

**C1. Presentation choices are closed enums.** `size`, `tone`, `variant`, `gap` and the like map to a fixed list of values. A composer picks; they cannot type a colour or a pixel value.

**C2. Every colour, type size and spacing comes from a design token.** Tokens are `--ds-*` variables defined in one place. They are named so a theme can map onto them one to one: group, then role, as in `ds-color` with `brand`, `surface` and so on.
*Check:* no fixed palette classes (`zinc-*`, `red-*`) and no hex values in atom code.

**C3. No `dark:` variants inside atoms.** Dark sections use `tone="inverse"` or a theme.
*Why:* `dark:` follows the viewer's operating system, not the page's design, and showed up as a stray grey field in Design Studio.

**C4. `className` is an escape hatch, not a feature.** Every atom keeps it for emergencies, and its description says so. Documents should not need it.
*Why:* document classes are compiled at request time, are invisible to review, and have broken a Design Studio canvas in our tests.

**C5. Free CSS values are allowlisted.** Where a schema still accepts a CSS value, such as the Container's background or border, the renderer passes it through an allowlist before writing it into a stylesheet. A document is content, and content must never inject styles.

## D. Layout works on every screen

**D1. Layout atoms are mobile first.** A layout is defined for the smallest screen, and larger breakpoints only override what changes.

**D2. Defaults never break.** A column layout does not wrap, children never squash, and an image keeps its aspect ratio at every width.
*Check:* render each layout atom at 390, 1280 and 3000 px.

## E. Lifecycle

**E1. Never delete an atom or rename its props while a document uses it.** Retire it with `legacy: true` and add a new key.
*Why:* a document with an unknown atom renders nothing, with only a console line.

**E2. The lock file is a CI gate.** Run the validation with `breakOnError` (or a script that parses its codes). Bump an atom's `version` by hand for changes the hash cannot see: descriptions, `.min`/`.max`, `withPropMeta`.

**E3. Validate documents against the atoms, not only their shape.** The SDK checks a document's structure. Every atom's props must also pass that atom's schema.

## F. Proof

**F1. An atom change is done when it renders in four places:** a local production build, the editing host, Design Studio's canvas, and the live site after publishing. Existing documents are compared before and after.
