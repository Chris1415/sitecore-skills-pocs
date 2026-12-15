---
name: sitecoreai-component-context
description: "Generates an AI-readable guide to a site's components (site structure, page stories, one reference per component: use when, fields, variants, look) as an Agentic Studio skill. Use so agents pick components well. Not for component review."
license: Apache-2.0
compatibility: "SitecoreAI sites with a Content SDK head app and serialized items (Sitecore Content Serialization). Scripts need Node 18+ and no dependencies. Agentic Studio custom skills with reference files (documented 2026-12); a live tenant read is optional."
metadata:
  author: Christian Hahn
  version: "0.1.0"
---

# Component context for AI agents

An agent composing a page sees a component's **name, ID and datasource options** and little else (the Marketer MCP `get_component` documents exactly that). It cannot tell two heroes apart, does not know which components only belong in a partial design, and guesses field lengths. This skill turns what the project already knows (head-app code, serialized items, real pages, build notes) into a **component guide**: a short procedure plus one reference file per component, written for an agent to choose, order and fill components.

The guide's default package is an **Agentic Studio custom skill** (body + reference Markdown files). The same folder works as a Claude skill or as a human-readable components map.

First proven on 2026-12-14: one site, 29 components and 13 real page stories, extracted from code and serialization in one session. Whether agents choose better with it is **not yet measured**: run the test protocol before promising it.

## When to use

- Agents (Agentic Studio Chat, a page-composing agent, Page builder chat) build pages on a site and choose the wrong component, variant or order.
- A site's component set changed and its guide must be regenerated.
- You want a reviewable, written description of every component for authors and reviewers anyway.

**Not for:** reviewing whether a component is authorable (`content-sdk-component-review`), composing a page yourself (`sitecoreai-content-composition`), writing copy (`sitecoreai-brand-voice`), planning a new component (`content-sdk-feature-planner`).

## Inputs

| Input | Required | Use |
|---|---|---|
| Serialized items of the site (`*.yml`) | yes | renderings, templates, Available Renderings, variants, designs, real pages |
| Head-app source (`src/components/`) | yes | what the code reads, empty states, variant exports, params |
| The project's decision notes (e.g. `docs/build-decisions.md`) | no | intent, the "why" behind odd fields |
| Brand voice source (spec, brand kit) | no | tone of the example content; never invent a voice |
| Live site or preview URL | no | screenshots for human reviewers |
| Live tenant (Marketer MCP or Authoring GraphQL) | no | confirm facts the snapshot may have wrong; confirm the tenant binding with the operator first |

## Procedure

1. **Scope.** Name the site (its item path), the output folder and the target (`agentic-studio` default, or `claude`). One guide per site: Available Renderings, variants and page designs are site-scoped.
2. **Inventory, by script.** Run `node scripts/inventory.mjs --items <items dir> --site <site path> --app <head app> --out inventory.json --md`. It is read-only and prints the facts the guide is built on: Available Renderings groups, page and partial designs, placeholder settings, headless variants, every real page's component order per language (with variant and datasource), each rendering's datasource and parameter fields with types, help text and standard values, and code/rendering mismatches. Read its warnings (for example a component placed twice on one page). The snapshot is only as fresh as the last serialization pull: anything load-bearing that you cannot see in the code, confirm on the live tenant or mark `(unverified)`.
3. **Site structure first.** Write the guide's `_site-structure.md` reference from the inventory using `references/site-structure-template.md`: page template, designs, placeholders, which components are chrome (partial designs only), and the **real page stories** top to bottom. Page stories are the strongest signal an agent gets: they come from real pages, not opinion.
4. **One component at a time.** For each component the site offers (every rendering in Available Renderings and in partial designs), collect its evidence: the inventory entry, its code folder, its rendering and template YAML, two real datasources, its decision notes. Then write the guide's `<component-kebab>.md` reference with `references/component-reference-template.md`. Rules:
   - **Every statement traces to evidence**, and the closing `_Source:_` line lists the files with the extraction date. Code beats prose: a field the code never reads is not guidance.
   - **"Do not use when" always names the alternative** (`→ use \`OtherComponent\` instead`). This is what separates look-alike components.
   - **Fields table:** type, required (from the code's empty-state behaviour, not only template validation), guidance, length or format, and a **real example** from existing content.
   - **Look and feel in words.** Agents read text; a screenshot is for the human reviewer only.
   - Gotchas: empty states, shared fields, values that come from the Dictionary instead of fields, list rows that are child items, anchors that depend on another component.
   - Unknowns are written as `(unverified)`, never guessed. Do not invent people, products or claims in examples.
   - For a large palette, give each component to a fresh sub-agent with only its evidence pack and the template, so one component's details do not leak into another's.
5. **The guide body.** Write `SKILL.md` from `references/guide-skill-template.md`: when to use, the selection procedure (page story → shortlist by job → check placement with the allowed-components tool → pick the variant → fill fields → check gotchas → report), quality checks, and the component index (one row per reference). No frontmatter for Agentic Studio.
6. **Check, by script.** Run `node scripts/check-guide.mjs <guide dir> --inventory inventory.json --site <site path>`. It fails on a missing section, a reference not in the index (the agent would never open it), a missing `Summary:` or `_Source:_` line, an image in `references/`, an offered component without a reference, or a reference for a component the site does not have. Fix every error; read every warning.
7. **Screenshots (optional, humans only).** Capture each component once from the live site or preview at 1440 px into `screens/<component>.jpg` and name it under the reference's summary. Never upload them as references: nothing documents images inside an Agentic Studio skill.
8. **Human review.** A person who knows the site reads every reference, starting with the `(unverified)` markers the checker counts. Until then the guide says "not yet reviewed by a human" in its footer.
9. **Deliver and test.** Upload per `references/delivery-agentic-studio.md`, attach the skill to the page-composing agent and **name it in the agent's Instructions** (a skill that is only attached is used unreliably). Then run the with/without protocol in `references/test-protocol-template.md` on a non-production environment. Report the result, good or bad.
10. **Keep it fresh.** There is no skills API, so the uploaded copy drifts. Regenerate when components change: re-run the inventory, regenerate the references whose evidence changed, re-run the checker, re-upload. The extraction date in every footer shows what is stale.

## Output

```
<guide>/                       e.g. agentic-studio/skills/<site>-components/
  SKILL.md                     procedure + component index (the skill body)
  references/                  _site-structure.md, then one <component>.md per offered component
  screens/<component>.jpg      optional, for reviewers, never uploaded
<guide>/../README.md           upload steps, how it was made, review status
<guide>/../test-protocol.md    the with/without briefs and scoring
```

## Quality checks

- `check-guide.mjs` exits 0 against a fresh inventory.
- Every offered component has a reference; no reference describes a component the site lacks.
- Chrome components (header, footer, navigation, consent) say plainly: never add to a page body.
- Page stories match the inventory's real pages.
- Each reference names its evidence and date; nothing reads like marketing copy about the component itself.
- The README states who reviewed it and whether the test protocol has run.

## Traps (measured)

- **Layout order is a delta.** `__Final Renderings` stores `p:before` / `p:after` against the shared layout; reading the XML top to bottom gives the wrong order. The inventory resolves it; still confirm a surprising order live.
- **Personalization rules nest `<r>` elements** inside `<rls>`; a naive parser counts them as renderings. The inventory drops them and flags the rendering `[personalized]`.
- **Placeholder keys appear with and without a leading slash** (`headless-main` and `/headless-main`) on the same page: same placeholder. On one site this hid a component placed twice on the home page (2026-12-15).
- **The site's Placeholder Settings may list nothing**: what an agent may add then comes from Available Renderings, and the live allowed-components tool is the final word.
- **Field help text is usually empty** in serialized templates, so required-ness and length come from the code's empty-state handling and real content, not from the template.

## Relationship to other skills

- `sitecoreai-content-composition`: how an agent composes a page with the Marketer MCP; the guide is its preferred inventory.
- `content-sdk-component-review`: whether a component is authorable; run it first when the guide keeps saying "(unverified)".
- `sitecoreai-brand-voice`: the voice for the example content and for the pages the agent writes.
- `content-sdk-variants-vs-siblings`: why two look-alike components are siblings or variants, which the "Do not use when" lines must reflect.
