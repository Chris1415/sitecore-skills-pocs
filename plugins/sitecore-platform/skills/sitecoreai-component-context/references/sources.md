# Sources: where the guide's facts come from

Use **every source that is available** and gather all you can: each one sees something the others do not. Every live source is **read-only** here: this skill never writes to a tenant. Before the first live read, confirm with the operator which tenant and environment the connection is bound to (an MCP URL names no tenant, so a read-back proves nothing about the binding).

## The sources

| Source | Gives | Use it for | Limits |
|---|---|---|---|
| **Serialized items** (`*.yml`, Sitecore Content Serialization) | renderings, templates and fields, Available Renderings, Headless Variants, page and partial designs, placeholder settings, every serialized page's layout | `inventory.mjs` (the base of the guide) | only as fresh as the last pull; only what the modules include; help text often empty |
| **Head-app code** (`src/components/`, `.sitecore/component-map.ts`) | fields and params the code reads, empty states, variant exports, helpers | required-ness, real behaviour, gotchas | says nothing about content |
| **Developer MCP** (SitecoreAI, beta) | sites, components and content types (templates) with their fields, live | templates, fields and components the snapshot lacks, or no snapshot at all | schema only, no pages or content; tool names change while in beta, so use the tools it lists |
| **Marketer MCP** (SitecoreAI) | pages of a site, components on a page with datasources and variants, content items and their field values, components allowed per placeholder, page HTML, screenshots, preview URL | **real content**: real page stories (also for pages not serialized), real example field values, real row counts, look | content and placement, not template definitions; `get_component` gives ID, name and datasource options only |
| **Components Preview test pages** (a `Components Preview` tree: one subpage per component, every variant placed) | each component and each variant rendered with full content | what a variant looks like and which fields it shows; a screenshot per variant | demo content, not real content: never a page story, never the Example column; they are marked `scaffolding` in the inventory |
| **Authoring GraphQL / management APIs** (when a client is configured) | any item, template, field definition, standard value, Site Grouping, hosts, page hierarchy | gaps the MCPs do not cover: help text, field sources, standard values, insert options, site settings | needs credentials the operator set up; never ask for a secret in chat |
| **Decision notes** (e.g. `docs/build-decisions.md`), spec, brand voice | intent, the reason behind an odd field, tone | the "why" in guidance and gotchas | may be stale: code and items win |

## Order and precedence

1. **Snapshot first**: run `inventory.mjs` on the serialized items and the head app when they exist. It is fast, complete for what it holds, and needs no tenant.
2. **Fill each gap from the narrowest live source**: schema from the Developer MCP or Authoring GraphQL, content and pages from the Marketer MCP, variant looks from the Components Preview pages.
3. **No serialized items at all**: build the same facts live (Developer MCP for components and templates, Marketer MCP for pages and their components, Authoring GraphQL for the rest). `inventory.mjs` reads files only, so `check-guide.mjs` then runs without `--inventory`: say in the README that coverage was checked by hand.
4. **When sources disagree**: the live tenant wins for content and placement, code wins for behaviour, the snapshot is the record of what is deployed from source. Write down a disagreement as a gotcha or `(unverified)`, never pick silently.

## Recording it

Name the source of every fact in the reference's `_Source:_` line, live ones included (`Marketer MCP get_components_on_page /Home, 2026-12-15`). A fact no available source could show is written `(unverified)`. The README lists which sources were available for this run and which were not.
