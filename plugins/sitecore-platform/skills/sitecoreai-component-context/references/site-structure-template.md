# Site structure template

`references/_site-structure.md` is the first reference an agent opens. It holds the site-wide facts once, so component references do not repeat them. Build it from the inventory (`inventory.mjs --md` prints every part).

## Shape

````markdown
# <Site> site structure

**Summary:** How a <Site> page is built: <page template(s)>, <page design> adding <partial designs>, and the body placeholder (`<key>`) where page components are stacked in order.

## Page template
- Which pages use which page template; its own fields (Title, navigation title, any filter that hides a page from menus).
- `Data` folders under pages hold page-local datasources, not pages.

## Page designs and partial designs
- Page design → the partial designs it adds, and what each partial design renders in which placeholder.
- The rule an agent must follow: never add the chrome components to a page body.

## Placeholders
- Body placeholder(s) and the chrome placeholders. Note when the same key appears with and without a leading slash.
- What Placeholder Settings allow, or that they allow nothing and Available Renderings decides.

## Available Renderings groups
- Each group and its components (body vs chrome); groups that hold renderings from outside the project (Forms, FEaaS: the inventory's `notSerialized`), named as not covered by this guide.

## Headless Variants
- Per component, its variants. Stock variant folders that belong to no project component, named as such.

## Typical page stories
1. **<Page>:** A → B (Variant) → C
2. ...
- The pattern: how pages open, what sits in the middle, how they close.

## Gotchas
- Personalized components, per-language layouts (a component present in one language only), duplicates the inventory flagged, branches or templates for other sites.

_Source: <serialized folders read>, <live reads, e.g. Marketer MCP pages of the site> · extracted <YYYY-MM-DD>_
````

## Rules

- **Page stories come from real pages only**, top to bottom, per the inventory. Mark the variant in brackets and `[personalized]` where flagged. A page that exists in several languages with the same story is listed once; a difference between languages is a gotcha.
- **Skip scaffolding pages** (a Components Preview tree, test pages) in the stories: they are not how real pages are built. Say they exist.
- **Say what the agent should do with each fact.** "Placeholder settings list nothing" is a fact; "so check the allowed-components tool before adding" is guidance.
