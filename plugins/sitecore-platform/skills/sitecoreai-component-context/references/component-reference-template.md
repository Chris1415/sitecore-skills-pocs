# Component reference template

One file per offered component: `references/<component-kebab>.md`. Agentic Studio uses the **H1 as the reference title** and the **Summary line as its summary**, so both must stand on their own. `check-guide.mjs` enforces the H1, the Summary line, the closing Source line, every heading and that no section is empty; with an inventory it also compares the Fields and Variants tables with the site.

## Shape

````markdown
# <Display Name> (`<componentName>`)

**Summary:** <one sentence: what it shows and the job it does on a page>

**Screenshot:** `screens/<component>.jpg` (<where captured>), captured <YYYY-MM-DD> at 1440 px wide. For human reviewers; the agent reads **Look and feel** below.
<or, when none was taken:> **Screenshot:** none taken (<why: no live or preview access | renders nothing without content | …>).

## Use when
- <the page situation it is for, in the author's words>
- <a second situation, if real>

## Do not use when
- <the situation a look-alike serves better> → use `<OtherComponent>` instead.
- <a situation where nothing should be placed> → no alternative: <what to do instead, e.g. leave it out>.

## Placement
- Placeholder `<key>` (page body | partial design <name>); Available Renderings group "<group>".
- Typical position: <opening | middle | close>. Real page: <A → **this** → C>.

## Fields (datasource template `<Template>`)
<list components: where the rows live (child items of template X) and how many rows read well>

| Field | Type | Required | Guidance | Length / format | Example (from real content) |
|---|---|---|---|---|---|
| <Name> | <Sitecore field type, + "shared" if shared> | <Yes / No / Recommended / Conditional> | <what to write> | <words, chars, ratio> | <real value> |

<labels that come from the Dictionary, not from fields>

## Variants
None — one presentation. | a table:

| Variant | When to pick it | Visual difference |
|---|---|---|

## Rendering parameters / styles
- **<Param>** (<droplist | checkbox>): `<a>` | `<b>` → <effect>. Standard value `<x>`; unset in code means `<y>` (say so when they differ).
- **<Param>** set in code only: no field on the parameters template, authors cannot change it.
- None read by the component.

## Look and feel
<3-5 sentences: layout, proportions, type scale, imagery treatment, motion, what it looks like when optional fields are empty>

## Gotchas
- <empty-state behaviour>
- <shared field, Dictionary label, anchor dependency, child-item rows>
- <publishing or caching behaviour, with the decision it rests on: (ADR-<n>) or (#<notes-anchor>), else (unverified)>

_Source: <code files>, <rendering yml>, <template folder or live schema>, <real datasources>, <real page>, <live reads: tool + item, e.g. Marketer MCP get_content_item_by_path …> · extracted <YYYY-MM-DD>_
````

## Where each part comes from

| Part | Read it from | Never from |
|---|---|---|
| Summary, Use when | the code's purpose, decision notes, the pages that use it | the component name alone |
| Do not use when | look-alike components in the inventory; sibling vs variant decisions | general web-design advice |
| Placement | inventory: Available Renderings group, partial designs, page stories | an assumed placeholder |
| Fields, types | inventory (template fields, base templates, standard values) | memory of a similar component |
| Required | the code: what renders nothing or a fallback when the field is empty | template validation alone (usually absent) |
| Length / format | real content, the CSS (line clamps, one-line headings), the code | a generic rule of thumb |
| Example | real datasources on real pages; linked items in stored order from `realDatasources` | invented copy, an order typed from memory |
| Variants | inventory `headlessVariants` + the variant exports in code | the SXA stock variant folders the component does not use |
| Parameters | the code's `params.*` reads (`paramsWithoutTemplateField`) + the parameters template and its standard values | a template field the code never reads (say so if found) |
| Publishing / caching | the latest decision (ADR or notes anchor) that covers it | an older decision a later one replaced |
| Look and feel | the code (layout classes, CSS), a screenshot | the screenshot alone |

## Rules

- **Facts, not praise.** "Bordered 12-column band, image spans two-thirds" helps an agent; "a stunning hero" does not.
- **Name the alternative** in every "Do not use when" line, using the other component's `componentName` in backticks, so the checker can confirm it exists; where nothing should be placed, write `→ no alternative: <what to do>`.
- **Mark what you could not confirm** with `(unverified)` and say what would confirm it.
- **Mention mismatches** between template and code (a parameter the code reads that the template does not define; a field nothing renders). They are review findings too.
- **Keep it under ~12 KB.** Repetition across references costs the agent context; put site-wide facts in `_site-structure.md`.

## Worked example (fictional site)

```markdown
# Quote Band (`QuoteBand`)

**Summary:** One large statement quote with an attribution line, framed full width; it gives a page a single voice moment.

**Screenshot:** none taken (fictional site).

## Use when
- A page needs one institutional statement between two content sections.

## Do not use when
- The quote is from a named person with a portrait → use `PersonQuote` instead.
- You need several short points → use `PrincipleList` instead.

## Placement
- Placeholder `headless-main`; Available Renderings group "Page Content".
- Late-middle position. Real page (About): PageHero → History → **QuoteBand** → CtaBand.

## Fields (datasource template `Quote Band`)
| Field | Type | Required | Guidance | Length / format | Example (from real content) |
|---|---|---|---|---|---|
| Quote | Single-Line Text | Yes | The statement, no quotation marks (added by code) | 8-20 words | We build what we would want to keep. |
| Attribution | Single-Line Text | No | Who stands behind it | 2-4 words | The founders |

## Variants
None — one presentation.

## Rendering parameters / styles
- None read by the component.

## Look and feel
A full-width band with a hairline frame; the quote is set very large in the display face, centred, with the attribution in small spaced capitals beneath. No imagery.

## Gotchas
- Empty Quote → the band renders nothing for visitors.

_Source: src/components/QuoteBand/QuoteBand.tsx, renderings/QuoteBand.yml, templates/Quote Band/, Data/QuoteBand/About Quote.yml, Home/About.yml · extracted 2026-12-15_
```
