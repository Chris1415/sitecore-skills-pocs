---
name: design-library-atomic-overview
description: "Start here for atoms and low-code components: how an atom travels from code through deployment to Design Studio, the Component builder, Page Builder and the live page, and which atomic skill fits which job. Use when new to atoms. Not doing the task."
license: Apache-2.0
compatibility: "@sitecore-content-sdk/nextjs 3.0.0-beta.atoms.20261105114751 on SitecoreAI with Design Studio low-code, App Router head app."
metadata:
  author: Christian Hahn
  version: "0.2.4"
  status: beta
  verified: "2026-11-16: every step below was walked on a SitecoreAI test environment: atoms deployed, components built in Design Studio and through the APIs, placed in Pages, rendered on the editing host and in a production build."
---

# Atoms, end to end

**Atoms are code. Components are content.** A developer writes a small set of atoms; a designer or an agent composes components from them in Design Studio; authors place those components on pages like any other rendering. No deploy is needed for a new component, only for a new atom.

**Needs other plugins.** These skills hand off to skills in `sitecore-content-sdk-nextjs-app-router` (wiring and writing atoms), `sitecore-content-sdk` (assessment, build flow, debugging) and `sitecore-platform` (auth, Agent, Pages, Sites, Publishing APIs). Install all four.

## The path of an atom

| Step | Where | What happens | Owned by |
|---|---|---|---|
| 1. Write | head app, `src/components/atoms/<name>/` | A renderer plus a zod schema: content props are Sitecore field schemas, presentation props are enums mapped to design tokens. Copy a reference atom where one fits | developer · `design-library-atomic-reference` (adopt), `content-sdk-app-router-atom-create` (new) |
| 2. Register | `src/atoms/catalog.ts`, `registry.tsx`, exported by the one `src/atoms/index.ts` | The catalog key is the atom's public name; the registry maps it to the renderer | developer · `content-sdk-app-router-atoms` |
| 3. Lock | `.sitecore/atoms.lock.json` | `npm run sitecore-tools:atoms:update`, then commit. The build runs `atoms validate`, but it only warns about a stale lock unless `breakOnError` is on: make CI the gate | developer, CI |
| 4. Validate | CI | Principles, wiring, imports, schema, breaking changes | `design-library-atomic-validate` |
| 5. Deploy | editing host | The editing host serves the catalog to Design Studio | developer · `dotnet sitecore cloud editinghost deploy --environment-id <eh> --upload --working-dir <deployable root>` (`content-sdk-website-build-flow`) |
| 6. Compose | Design Studio → Create component (the low-code builder; not the older FEaaS Component builder) | The **Atoms** panel lists the catalog (only under Create component). Drag atoms, set props, bind props to the component's fields | designer · or an agent: `design-library-atomic-build` |
| 7. Save | component store (`{edge}/mms/<path>`, "MMS" in the SDK) | The composition is a JSON document (elements, props, bindings like `{"$state": "/fields/Headline"}`, sample state; lists via `repeat`, conditions via `visible`) | Design Studio |
| 8. Activate | SitecoreAI | **One-way.** Creates the rendering, a datasource template from the component's fields, and a component reference pointing at the document | designer · `design-library-atomic-lifecycle` for changes |
| 9. Place | Pages (Page Builder) | Authors add the component like any rendering and fill its fields **in the right-hand panel** (no inline editing inside atoms) | author |
| 10. Render | head app | The layout carries the component reference; the app fetches the document and renders each element through the registry with the bound field values | runtime |
| 11. Publish | Experience Edge | Publish the page and its datasource; the document is served from the component store | author, or `sitecoreai-publishing` |

Two things trip people up:
- **Atoms change with a deploy, components change in Design Studio.** A new prop needs steps 1–5; a new layout of existing atoms needs only 6–11.
- **An activated component is not edited in place.** A change is a new document version and a repointed reference (L7).

## Which skill for which job

| You want to… | Skill |
|---|---|
| Understand the atom set to aim for, and what low-code cannot do | `design-library-atomic-reference` |
| Find out which existing components could become low-code, and plan it | `content-sdk-atomic-design-assessment` |
| Write or change one atom | `content-sdk-app-router-atom-create` |
| Wire atoms into a head app | `content-sdk-app-router-atoms` |
| Check atoms and documents, catch breaking changes | `design-library-atomic-validate` |
| Judge an atom set and get proposals | `design-library-atomic-review` |
| Build a component from atoms through the APIs | `design-library-atomic-build` |
| Convert one coded component to low-code | `design-library-atomic-convert` |
| Move custom or older atoms and their documents to the reference | `design-library-atomic-migrate` |
| Change, repoint or remove an activated component | `design-library-atomic-lifecycle` (undocumented calls only) |
| See every atom with its props, before Design Studio | `design-library-atomic-validate` (`--catalog`) |
| Which calls Sitecore does not document | the reference skill's facts page, § Undocumented calls |
| Fix something that misbehaves | `design-library-atomic-troubleshooting` |

## The usual journeys

- **New to atoms:** this page, wire the app for `beta.atoms` (`content-sdk-app-router-atoms`), adopt the reference atoms, then build one component (`design-library-atomic-build`).
- **Existing head app:** assessment (analyse, then the owner approves the plan) → move the app to `beta.atoms` and wire it (`content-sdk-app-router-atoms`, which has a retrofit guide for apps not scaffolded on `beta.atoms`) → adopt reference atoms, atom-create only for approved extensions, validate → convert the candidates one by one. **Fewer than about 5 confirmed candidates after reading them means "not now"**: the beta upgrade, CI and governance need volume. Lists no longer block: the document's `repeat` renders them (since 2026-11-19 the assessment counts a plain list as a candidate). What usually blocks now is data fetching, client state and logic in code.
- **Existing atoms:** review → for each differing atom, adopt (additive change) or migrate (breaking change, or early free-text Content Kit) → validate with `--diff`.
- **Day to day:** validate in CI on every change to `src/atoms` or `src/components/atoms`.

## Honest limits today

Early Access and beta pins on the whole app ("intended for testing in non-production environments", Sitecore's announcement of 2026-11-19); React App Router only; lists through the document's `repeat`, best over a Multilist; no inline editing; one-way activation, and no delete in Design Studio ("contact a developer"); no defined path to move components between environments. The full list with evidence: `design-library-atomic-reference` (L1–L13).

The current stamp, the lock behaviour, the file rules and every term used here (document, component store, ComponentRef, activation, mock datasource, adopt, extend): the `design-library-atomic-reference` skill's `references/facts.md`. When a skill disagrees with that page, the page wins.
