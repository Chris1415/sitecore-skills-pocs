---
name: sitecoreai-component-context
description: "Documents a site's components for AI agents (component catalog: page stories, use when, fields, variants, look) as an Agentic Studio skill. Use when agents pick the wrong component or a guide needs regenerating. Not for component review."
license: Apache-2.0
compatibility: "SitecoreAI sites with a Content SDK head app. Reads serialized items (Sitecore Content Serialization) and, when connected, the Developer MCP, Marketer MCP and Authoring GraphQL, read-only. Scripts need Node 18+, no dependencies. Agentic Studio custom skills (documented 2026-12)."
metadata:
  author: Christian Hahn
  version: "0.8.0"
---

# Component context for AI agents

An agent composing a page sees a component's **name, ID and datasource options** and little else (the Marketer MCP `get_component` documents exactly that). It cannot tell two heroes apart, does not know which components only belong in a partial design, and guesses field lengths. This skill turns everything the project and the tenant can tell (head-app code, serialized items, the Developer and Marketer MCPs, test pages, the authoring API, build notes) into a **component guide**: a short procedure plus one reference file per component, written for an agent to choose, order and fill components.

The guide's default package is an **Agentic Studio custom skill** (body + reference Markdown files). The same folder works as a Claude skill or as a human-readable components map.

First produced on 2026-12-14 for one site (29 components, 15 real pages with 12 distinct component orders), from code and serialization in one session; its inventory script reproduces those page stories. Neither that guide nor this procedure has been reviewed by a site owner or tested in Agentic Studio: whether agents choose better with it is **not yet measured**, so run the test protocol before promising it.

## When to use

- Agents (Agentic Studio Chat, a page-composing agent, Page builder chat) build pages on a site and choose the wrong component, variant or order.
- A site's component set changed and its guide must be regenerated.
- You want a reviewable, written description of every component for authors and reviewers anyway.

**Not for:** reviewing whether a component is authorable (`content-sdk-component-review`), composing a page yourself (`sitecoreai-content-composition`), writing copy (`sitecoreai-brand-voice`), planning a new component (`content-sdk-feature-planner`).

## Inputs

Use **every source that is available**; each sees what the others do not. Live sources are read **read-only**, and only after the operator confirmed which tenant they are bound to. How to find each one, how to read it (tools, query, auth), its limits and which wins on a conflict: `references/sources.md`. This skill needs no other skill; the ones it names are optional depth.

| Source | Gives |
|---|---|
| Serialized items (`*.yml`) | renderings, templates, Available Renderings, variants, designs, real pages: the base, read by `inventory.mjs` |
| Head-app source (`src/components/`) | what the code reads, empty states, variant exports, params |
| Developer MCP | components and templates with their fields, live: fills schema gaps, or replaces a missing snapshot |
| Marketer MCP | **real content**: pages, components on each page, datasource values, allowed components per placeholder, HTML and screenshots |
| Test pages, if the site has them (e.g. a `Components Preview` tree) | every component and variant rendered with full content: how each variant looks and what it shows (demo content, never a page story) |
| Authoring GraphQL / management APIs, if a client is configured | anything else: field help text and sources, standard values, insert options, site settings |
| Decision notes (e.g. `docs/build-decisions.md`), spec, brand voice | intent, the "why" behind odd fields, tone; never invent a voice |

## Procedure

1. **Scope and sources.** Name the site (its item path), the output folder and the target (`agentic-studio` default, or `claude`). One guide per site: Available Renderings, variants and page designs are site-scoped. Then run **step 0 of `references/sources.md`**: find which sources exist here (serialized items, head app, Marketer MCP, Developer MCP, Authoring GraphQL, test pages, notes), confirm the tenant binding with the operator before any live read, and write the source list down.
2. **Inventory, by script.** `node <this skill>/scripts/inventory.mjs --items <items dir>[,<dir>] --site <site item path> --app <head app> [--lang <code>] [--scaffolding <test or probe page name>[,…]] --out <work folder>/inventory.json --md`. Run it from the project: `--out` is resolved against the current directory, so write it next to the guide, never into this skill's folder. It is read-only and writes only `--out`, which it refuses inside an `--items` or `--app` folder. Always name `--site`: without it the datasource and row counts span every site in the items. Name every test, probe or demo page tree with `--scaffolding` (a `Components Preview` tree is marked by default) so its stories do not pass for real ones. It gives the facts the guide is built on:
   - Available Renderings groups by name and by id, since two renderings of one collection can share a name (renderings serialized elsewhere, such as Forms or FEaaS, are counted as `notSerialized`), page designs (also through the template mapping), partial designs, placeholder settings, headless variants;
   - every page's components: what its **page design** adds, partial by partial (`designRenderings`, with page-relative `page:` datasources resolved per page), and its own layout per language, resolved through template standard values, the page's own layout and the language's final layout (deletions included), with variant, datasource and a `[personalized]` flag. Design-driven pages with no layout of their own are included. Where the page's own components sit between the partials' is not in the items: confirm it live or say so;
   - per rendering: display name, its stored `ComponentQuery` (the fields it really delivers, row limits and linked items: strong evidence when the code is missing), datasource and parameter fields (type, help text, standard values, inherited fields), **child rows as they really exist** (templates of the children of every serialized datasource, with rows per datasource; template standard values and branches are not counted as datasources, nor are datasources under a scaffolding page or used only by one, so demo content does not skew the counts, nor datasources outside the named site that none of its real pages use (`instancesOutsideSite`); a Datasource Template that is a **branch** is resolved to the template it creates, with the branch's default rows), the real pages that use it, page designs included, and its **real datasources with their linked items** (`realDatasources`: every field holding item IDs, such as a Multilist, with its targets in stored order, one level deep);
   - with `--app`: per component its files, exports, the `params` read in its own files **and its direct project-local imports**, the `fields` read in its own files, the imports themselves (add them to the evidence pack), plus components without a rendering and renderings without code. `paramsWithoutTemplateField` lists params the code reads that no field of the parameters template defines: an author cannot set them (`parametersTemplateIncomplete` when a base template is not serialized, so check live). A component is named by its file, as the generated component map names it, so a kebab-case folder holding `HeroBanner.tsx` is `HeroBanner`, and a folder with no file of its own name only groups components (`Layout/Header.tsx` is `Header`); a key in `.sitecore/component-map.ts` counts as code. The reads are found by pattern, so **an empty read list is not evidence**: open the code before dropping a field.

   No serialized items? Build the same facts live (`references/sources.md` § Order and precedence) and run the checker without `--inventory`: it then checks the shape only and says so (G040), so coverage, site scope, variants and field names are yours to check by hand.

   Read its warnings (stderr and the `--md` output): a `Presentation` folder with no start item, a site with no pages or no Available Renderings, a page pointing at a datasource the snapshot lacks (missing content, or a showcase page using a design it does not fill), the same component twice on a page, an offered rendering serialized without a `componentName` (it is in no list the checker reads: document it by hand), item files that repeat an id. It exits 1 and writes nothing when the named site, or any site, is not found. The snapshot is only as fresh as the last serialization pull: confirm on the live tenant anything load-bearing you cannot see in code, or mark it `(unverified)`. A site is a folder holding `Presentation`; its start item is the `StartItem` of `Settings/Site Grouping`, else a child named `Home`.
3. **Fill the gaps live.** List what the inventory could not show (a template not serialized, empty help text, a page not in the snapshot, a variant you cannot picture, a row count with no real datasource) and ask the narrowest live source for each: schema from the Developer MCP or Authoring GraphQL, real pages and content from the Marketer MCP, variant looks from test pages, or from real pages that place the variant when there are none. Note each fact's source; what no source shows stays `(unverified)`.
4. **Site structure first.** Write the guide's `_site-structure.md` reference from the inventory using `references/site-structure-template.md`: page template, designs, placeholders, which components are chrome (partial designs only), and the **real page stories** top to bottom. Page stories are the strongest signal an agent gets: they come from real pages, not opinion.
5. **One component at a time.** For each component the site offers (every rendering in Available Renderings and in partial designs), collect its evidence: the inventory entry, its code folder, its rendering and template YAML (or the live schema), two real datasources with their live values, its Components Preview page if there is one, its decision notes. Then write the guide's `<component-kebab>.md` reference with `references/component-reference-template.md`. Rules:
   - **Every statement traces to evidence**, and the closing `_Source:_` line lists the files with the extraction date. Code beats prose: a field the code never reads is not guidance.
   - **"Do not use when" always ends with the next move**: the alternative (`→ use \`OtherComponent\` instead`), which is what separates look-alike components, or, when the right move is to leave the component out, `→ no alternative: <what to do>`.
   - **Fields table:** type, required (from the code's empty-state behaviour, not only template validation), guidance, length or format, and a **real example** from existing content.
   - **Look and feel in words.** Agents read text; a screenshot is for the human reviewer only.
   - Gotchas: empty states, shared fields, values that come from the Dictionary instead of fields, list rows that are child items, anchors that depend on another component.
   - **Orders and counts come from data.** An example of linked items (which models a compare table shows, in which order) is copied from `realDatasources`, never typed from memory; a row count is the range real datasources hold.
   - **Parameters: code and template must agree.** A param in `paramsWithoutTemplateField` is written as "set in code, authors cannot change it", not as an option. Where a parameter has a standard value, compare it with the default the code assumes when the param is unset; if they differ (the template says on, the code treats unset as off), say what an author really sees and report the mismatch.
   - **Publishing, caching and redeploy claims cite the decision they rest on** (an ADR or a decision-note anchor), or are `(unverified)`. Before writing one, look for a later decision that replaced it (search the notes for the ADR number and for "superseded"); delivery behaviour is the fact most often changed after a component is built.
   - **Without head-app code**, required-ness comes from the `ComponentQuery` and from what real datasources always fill, and the look from a screenshot of a live page if one is reachable; otherwise those cells are `(unverified)` and the README says the code was not available.
   - Unknowns are written as `(unverified)`, never guessed. Do not invent people, products or claims in examples.
   - Renderings offered but not serialized in the project (`notSerialized` in the inventory: stock SXA components, Forms, FEaaS, any platform rendering) get no reference: name each group in the site structure as outside the guide, so the agent knows they exist and that the guide does not cover them. Read one live if it matters.
   - For a large palette, give each component to a fresh sub-agent with only its evidence pack and the template, so one component's details do not leak into another's.
6. **The guide body.** Write `SKILL.md` from `references/guide-skill-template.md`: when to use, the selection procedure (page story → shortlist by job → check placement with the allowed-components tool → pick the variant → fill fields → check gotchas → report), quality checks, and the component index (one row per reference). No frontmatter for Agentic Studio.
7. **Check, by script.** `node <this skill>/scripts/check-guide.mjs <guide dir> --inventory <work folder>/inventory.json --site <site item path>`. Pass `--inventory` whenever there is one. It warns on a field name the datasource template does not have (G037, only where the template and its base templates are serialized), a site variant the reference does not name (G036), a missing `**Screenshot:**` line or a named screenshot that is not there, a "Do not use when" line with no next move, and a publishing or caching claim that cites no decision. It fails on a missing or empty section, two references for one component, a reference not in the index table (the agent would never open it), a missing `Summary:` or `_Source:_` line, an image in `references/`, an offered component without a reference, a reference for a component that is no rendering at all (G031) or belongs to another site: neither offered here nor placed on one of its real pages (G033), or a variant the site does not have. It does not compare page stories, placement or the wording of any section: check the stories by hand against `inventory.mjs --md`; the rest is the human review. Fix every error; read every warning.
8. **Screenshots (optional, humans only).** Capture each component once from the live site or preview at 1440 px into `screens/<component>.jpg` and name it on the reference's `**Screenshot:**` line. Without one, the line says `none taken (<why>)` so a reviewer knows it was not forgotten. Never upload them as references: nothing documents images inside an Agentic Studio skill.
9. **Human review.** A person who knows the site reads every reference, starting with the `(unverified)` markers the checker counts. Until then the guide says "not yet reviewed by a human" in its footer.
10. **Deliver and test.** `[probe-gated]` This step has not been run on a tenant, and the guide's shape (an index that tells the agent to open one reference per component) rests on Agentic Studio opening reference files on demand, which Sitecore does not document. Probe it first (`references/delivery-agentic-studio.md` § Step 0b): upload the skill with two references and ask the agent what one of them says about a field. If it cannot quote the reference, use the single-body fallback described there. Then upload per that file, attach the skill to the page-composing agent and **name it in the agent's Instructions** (reported as needed for reliable use; not re-checked, so confirm it in the same probe). Then run the with/without protocol in `references/test-protocol-template.md` on a non-production environment. Report the result, good or bad.
11. **Keep it fresh.** There is no skills API, so the uploaded copy drifts. Regenerate when components change: re-run the inventory, regenerate the references whose evidence changed, re-run the checker, re-upload. The extraction date in every footer shows what is stale.

## Output

```
<delivery>/                    e.g. agentic-studio/
  README.md                    upload steps, how it was made, review status (references/readme-template.md)
  test-protocol.md             the with/without briefs and scoring
  skills/<site>-components/    the guide (<guide> above)
    SKILL.md                   procedure + component index (the skill body)
    references/                _site-structure.md, then one <component>.md per offered component
    screens/<component>.jpg    optional, for reviewers, never uploaded
```

## Quality checks

- `check-guide.mjs --inventory … --site …` exits 0 against a fresh inventory. A G040 line means coverage was not checked: expected only when there are no serialized items.
- Every offered component has a reference; no reference describes a component the site lacks.
- Chrome components (header, footer, navigation, consent) say plainly: never add to a page body.
- Page stories match the inventory's real pages (checked by hand; the checker does not).
- Each reference names its evidence and date; nothing reads like marketing copy about the component itself.
- The README states who reviewed it and whether the test protocol has run.

## Traps (measured)

- **Layout order is a delta.** `__Final Renderings` stores `p:before` / `p:after` against the shared layout; reading the XML top to bottom gives the wrong order. The inventory resolves it; still confirm a surprising order live.
- **A delta deletes with a child element.** SCS writes a removed rendering as `<r uid="…"><p:d /></r>`, not as an attribute; a parser that misses it reports a component twice (measured 2026-12-15: a home page whose strip had been re-added under another placeholder spelling).
- **Personalization rules carry `uid` and `s:id` too.** Inside `<rls>`, `<rule>`, `<condition>` and `<action>` elements look like renderings to a naive parser. The inventory drops the rule block and flags the rendering `[personalized]`; the personalized datasources are not listed, so read them from the layout or the live tenant if the guide mentions them.
- **Placeholder keys appear with and without a leading slash** (`headless-main` and `/headless-main`) on the same page: same placeholder.
- **The page layout can live on the page template's standard values**; the page then holds only a delta, or nothing. Reading only the page's own fields misses those components.
- **The site's Placeholder Settings may list nothing**: what an agent may add then comes from Available Renderings, and the live allowed-components tool is the final word.
- **Field help text is usually empty** in serialized templates, so required-ness and length come from the code's empty-state handling and real content, not from the template.
- **Components Preview pages hold demo content.** They show every variant, which real pages rarely do, but their copy was written to fill the slots: use them for look and variants, never for page stories or the Example column.

## Relationship to other skills

All optional: use them if they are installed; every step above works without them.

- `sitecoreai-content-composition`: how an agent composes a page with the Marketer MCP; the guide is its preferred inventory.
- `content-sdk-component-review`: whether a component is authorable; run it first when the guide keeps saying "(unverified)".
- `sitecoreai-brand-voice`: the voice for the example content and for the pages the agent writes.
- `content-sdk-variants-vs-siblings`: why two look-alike components are siblings or variants, which the "Do not use when" lines must reflect.
