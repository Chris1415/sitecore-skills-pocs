---
name: content-sdk-atomic-design-assessment
description: "Assesses a Content SDK head app for Atomic Design in two phases: analyse (rate components against low-code limits, write an atom plan), then, after approval, build. Use when asked which components could become atoms. Not writing one atom."
license: Apache-2.0
compatibility: "Any Content SDK Next.js head app (the scan is read-only, Node 18+). Building needs @sitecore-content-sdk/nextjs beta.atoms on an App Router app; see content-sdk-app-router-atoms."
metadata:
  author: Christian Hahn
  version: "0.5.0"
  status: beta
  verified: "2026-11-19: a plain list over datasource items moved from partial to a cost after repeat rendered a Multilist list on a SitecoreAI test environment; a list grouped or sorted in code and a <details> disclosure stay partial. A 31-file brand app went from 4 / 18 / 9 to 9 / 13 / 9, a 27-file one from 3 / 10 / 14 to 13 / 0 / 14; a third brand app and the article starter are unchanged (their lists come from queries or carry other limits); scanner tests 18/18. 2026-11-18: rules re-tuned on a 31-file brand app (scanner 4 candidates, a read found 3; the 4th reads page fields), re-run on two more brand apps and four Sitecore kits. kit-nextjs-article-starter moved from 14 / 7 / 77 to 12 / 30 / 56: 21 files no longer inherit a hard signal from a sibling export of a shared helper (Flex's placeholder, Icon's state), spot-checked in the source; scanner tests 17/17, the 8 new ones fail on 0.3.1 except one false-positive guard. 2026-11-16: --plan run on Sitecore kit-nextjs-skate-park (13 files) and kit-nextjs-article-starter (98): article starter 14 / 7 / 77 as in the manual inventory, every partial and keep-code verdict carries limit ids. 2026-11-17: re-run with the Text atom, same verdicts, Text adopted for 9 components; scanner tests 9/9. Low-code components built from atoms on a SitecoreAI test environment."
---

# Atomic Design assessment: analyse, approve, build

Answers one customer question: **which of our components would be better as low-code components built from atoms, which atoms does that take, and what can never move?** It runs in two phases with an approval gate between them, because building atoms changes a shared contract:

- **Phase 1, analyse** (read-only, §§ 1–4): scan, review, write `atomic-plan.json` and a report.
- **Gate:** the owner of the design system approves the plan. Nothing is built before that.
- **Phase 2, build** (§ 5): the approved atoms first, then the components, each one validated.

Two other skills hold the reference data this one compares against: `design-library-atomic-reference` (the reference atom set, its source, the limits L1–L13, and its facts page with the current stamp and the terms) and `design-library-atomic-validate` (the checks).

## 0. Frame it honestly first

- **Atoms are beta** (`beta.atoms` dist-tag, exact pins, React App Router only). Pages Router, cache-components, Angular and .NET apps: stop and report it.
- **The payoff is marketer autonomy and convergence:** new layouts composed in Design Studio without a deploy, and one low-code component replacing several coded look-alikes. A team that ships few new section types gains little.
- **Page structure stays code:** placeholders, splitters, navigation, search, forms.
- **Authors edit low-code components in the right-hand panel**, not inline (L4). Say so before anyone counts on inline editing.

## 1. Scan

```sh
node <this skill>/scripts/scan-atomic-candidates.mjs --app <head-app-dir> --md > atomic-scan.md
node <this skill>/scripts/scan-atomic-candidates.mjs --app <head-app-dir> --plan atomic-plan.json
```

The scanner reads `src/components/**`, honours `componentMap.exclude`, follows local imports one level (for a named import, the module minus its other exports), and rates each file:

| Verdict | Meaning | Typical members |
|---|---|---|
| `low-code-candidate` | Only authored fields, static markup, param or variant styling, a plain list over datasource items | Content block, rich text, simple promo, CTA, quote, stat, card grid |
| `partial` | A low-code core plus something a document cannot do: a list grouped or sorted in code or over a constant in code, a `<details>` disclosure, integrated-GraphQL fields, reference or droplist fields, a fixed value list, content kept in code, structured data, page fields | Archive grouped by month, FAQ accordion, a footer built from a nav array, promo with JSON-LD |
| `keep-code` | Fetching (including GraphQL roots other than the datasource), client state, handlers, forms, placeholders, SVG computed from data | Navigation, search, forms, splitters, charts, header |

An editing branch (`isEditing`, empty-field placeholders) is listed as a cost, not counted toward the verdict: every low-code component loses inline editing (L4). A plain list over datasource items is a cost too (L1): the document's `repeat` renders it, and what remains is the data model (§ 2).

`--plan` writes, per component: the scanner's verdict, the **limit ids** that caused it, the costs (editing placeholders lost, the list's data model, large markup), the reference atoms it needs and which of those are not built yet. It adds an **atom backlog**: each atom with `adopt` (built in the reference: copy its source) or `build` (proposed in the reference, or a custom extension), and the components it unlocks. The plan starts `"approved": false`.

**It is a triage aid, and it errs towards `partial`.** On a 31-file brand app it rated 4 candidates where a read found 3. Known blind spots:
- **Page-item fields:** a component without a datasource that reads the page's own fields looks like a candidate (L13). Check every candidate's rendering for a datasource.
- **Logic two imports deep** is invisible.
- **A client helper** (`'use client'` in an imported module) is only a cost line: read it, since it may do work no atom does, such as rewriting links per locale.
- **Button and Link** cannot be told apart, so both are listed.

A file such as `Card.Rack.tsx` is counted as a file of the `Card` component: the summary gives files and components.

## 2. Review every non-keep-code verdict

Open the source of each `low-code-candidate` and `partial` and correct the plan entry (`verdict`, `limits`, `atoms`, `notes`, `"reviewed": true`):

1. **Fields.** Is every authored value a text, rich text, image, link or date field? Anything else is L5. Number and file fields have SDK schemas, but no reference atom shows their value on a page (the reference Number is a form input, not a display): they need a new atom first.
2. **Lists.** A list renders with the document's `repeat` (the lists page of `design-library-atomic-reference`). Rows from a **Multilist** convert as they are. Rows that are **child items** need the children resolver on the new rendering, an undocumented use of Authoring GraphQL that also drops the parent's own fields; or move them to a Multilist. A list that loses `<ul>` semantics where they matter (navigation, link lists) stays code.
3. **Variants.** Many presentations over the same fields is the strongest signal for atoms: each becomes a document, not a code variant.
4. **Editing.** `isEditing` branches that show empty-field placeholders are lost; authors use the side panel (L4).
5. **Labels.** Dictionary or `next-intl` microcopy is L6: move it to a field or keep code.
6. **Data shape.** Integrated-GraphQL components (`fields.data.datasource.<Field>.jsonValue`) need a rendering change (L10).
7. **Demand.** How often does marketing ask for a new look? Low demand means low value, whatever the verdict.

Every `partial` and `keep-code` keeps at least one limit id, so the verdict can be revisited when that limit moves.

## 3. Shape the atom set

Start from the reference set and add only what the plan demands:
- `adopt` atoms are copied from the reference set as they are (`design-library-atomic-reference`, its adopt guide).
- A `build` atom that the reference proposes (Accordion item, Video) follows the reference contract.
- A custom atom needs a reason the reference cannot cover and must pass the principles (leaf or layout, fields for content, enums mapped to tokens). If the existing code uses arbitrary spacing or colours, that inconsistency surfaces here: resolve the tokens with the design owner first.
- Target 8–15 atoms. More means the atoms have become components; fewer means composers fall back to `className`.

## 4. Report and approval

Write `atomic-design-assessment.md` next to the plan:
1. **Context:** app, SDK version, router, component count, the § 0 framing.
2. **Verdicts:** low-code / partial / keep-code counts, the table with limit ids, and the limits ranked by how many components they block.
3. **Atom set:** adopt / build, each with the components it unlocks.
4. **Token decisions** the atoms freeze, with open questions for the design owner.
5. **Waves:** pilot (one simple candidate end to end), wave 1 (atoms plus the highest-variant candidates), wave 2 (partials as hybrids), never (keep-code).
6. **Costs and risks:** beta pins, authoring changes (L4), the lock gate in CI, runtime CSS on the host, one-way activation (L7).
7. **Recommendation:** go, pilot or not now.

**Stop here until the plan is approved.** Set `"approved": true` and `"approvedBy"` only on the owner's word. A request that already says "and set the atoms up" approves trying the atoms in a branch or a copy, not the plan: build them there, leave `approved: false`, and say so in the report.

## 5. Build (approved plans only)

1. **The app first.** Move it to exact `beta.atoms` pins and wire it (`content-sdk-app-router-atoms`).
2. **Atoms, in backlog order.** Copy each `adopt` atom from the reference; write each `build` atom with `content-sdk-app-router-atom-create`. Then run `design-library-atomic-validate`, plus `--diff origin/<base>` to prove nothing published breaks. Regenerate the lock, deploy the editing host, and check the atom appears in Design Studio's Atoms panel.
3. **Components, in wave order.** Convert each `low-code-candidate` with `design-library-atomic-convert` (which builds through `design-library-atomic-build`). Keep the existing field names and types: activation creates a new datasource template, and content is **copied** into new datasource items 1:1 while the coded component's items stay. Validate the document before activating: activation is one-way.
4. **Side by side, never in place.** The low-code rendering lives next to the coded one; swap it per page after a visual compare, and retire the coded rendering when no page uses it.
5. **Write back.** Record in the plan what was built and what moved verdict, so the next run starts from facts.

## 6. Stop conditions

- Pages Router, cache-components, Angular or .NET app: report it, no build.
- Fewer than about 5 confirmed candidates: recommend **not now**; the fixed cost (beta upgrade, CI, governance) needs volume.
- No Design Studio on the customer's tenant: recommend a pilot only after access is confirmed.
