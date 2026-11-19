---
name: design-library-atomic-build
description: "Builds a Design Library low-code component from atoms through the APIs, with no UI: catalog, document, validation, draft, activation, mock, page placement, publish. Use when an agent should create an atom-based component. Not writing atoms."
license: Apache-2.0
compatibility: "@sitecore-content-sdk/nextjs 3.0.0-beta.atoms, measured on stamps 20261104151713 (Content Kit atoms) and 20261105114751 (reference atoms). Environment automation client. Node 18+; tsx in the head app for validation."
metadata:
  author: Christian Hahn
  version: "0.2.3"
  status: beta
  verified: "2026-11-05: built end to end by an automation client on one environment; opened in Design Studio, rendered through the editing path, published, and rendered by next build + next start on the live context. 2026-11-16: a converted CTA band built on the reference atoms the same way, placed and rendered. No Vercel deployment."
---

# Build a low-code component from atoms

An agent can do what Design Studio's Create component does, using REST only. The result looks the same in Studio as a component built by hand: same structure, canvas and Layers. **BETA:** one environment and one stamp were measured. Re-verify before relying on it.

## Before you start

- The head app is wired for atoms and deployed to the editing host (`content-sdk-app-router-atoms`). The atoms live in that app, so a new atom needs a deploy, a new component does not.
- An **environment** automation client (`sitecoreai-auth`). It can create drafts and activate them. An org client gets 401 on the Components API.
- **Activation locks the component**, by design, and it is the only way onto a page. Validate first. To change or remove one later: `design-library-atomic-lifecycle`.
- **"Component builder" in Sitecore's docs is a different product** (FEaaS), and so are their "low code components". The builder here is Design Studio → Create component. Sitecore's docs do not cover atoms, and the scaffold's bundled `content-sdk-atoms-*` skills cover only atoms and the lock file.

## Recipe

**Two calls here are undocumented by Sitecore** (step 7 is U2 and step 9 is U1 on the reference skill's facts page): they can change without notice. The rest is in Sitecore's [Components API reference](https://api-docs.sitecore.com/sai/components-api). Base: `https://edge-platform.sitecorecloud.io/authoring/api/v1`. The draft API stores any field type string without checking it; a Multilist field survives activation as a real Multilist (lists: the reference skill's lists page). Exact payloads: `references/api-recipe.md`. Site and page ids come from the Sites API (`sitecoreai-sites`). A full example document (a CTA band): `references/props-and-fields.md`; `renderingHost` for the draft: `references/api-recipe.md`.

1. **Read the atoms** from `src/atoms/catalog.ts` and each atom's schema. No API lists them: the catalog reaches Studio by `postMessage` from the editing host.
2. **Write the document.** A JSON tree of `{ root, elements, state }`. Bind content with `{ "$state": "/fields/<field>" }`. Prop and field formats: `references/props-and-fields.md`.
3. **Validate it**, from the head app folder, with `design-library-atomic-validate`:
   ```sh
   npx tsx <validate skill>/scripts/check-atoms.mts --doc-only --doc <document.json>
   ```
   No head app at hand: `node <validate skill>/scripts/check-against-contract.mjs --contract <reference contract> --doc <document.json>` checks it against the reference set. Exit 1 on any fault. The head-app check runs the SDK's `validateAtomsDocument` and checks every element against the atom's own schema. The SDK check alone is structural: it caught 1 of 6 planted faults (unknown atom, unknown prop, wrong enum and missing field all passed).
4. **Create the draft:** `POST /components/drafts` with `type: "Hosted"`.
5. **Save fields, name and group:** `PATCH /components/drafts/{id}`.
6. **Save the layout:** `PATCH /components/drafts/{id}` with `variants[].code`, the document as a string. This write puts the document in the store. A 502 here is possible; retry.
7. **Read it back and compare before activating.** `GET /components/drafts` returns the document path in `variants[].code`; fetch `https://edge-platform.sitecorecloud.io/mms/<path>` (`[UNDOCUMENTED]`, U2). Design Studio does not wait for a save, and one component went live empty after its saves failed. Do not repeat that.
8. **Activate:** `POST /components/drafts/{id}/activation`. It creates the rendering, data template, folder template, parameters template, data folder, variant and group entry, and removes the draft.
9. **Create the mock:** `POST /datasources/mocks?siteId=`. **Required, and `[UNDOCUMENTED]` (U1):** it is not in the public Components API spec, yet without it Studio's canvas stops at "To display variant, generate a mock data source".
10. **Place it with content:** Agent API `POST /pages/{id}/components` with `fields` (`sitecoreai-agent`). This creates the content item.
11. **Check the render:** Agent API `GET /pages/{id}/html` and `/screenshot`.
12. **Publish when ready:** `sitecoreai-publishing`. A never-published environment has an empty live schema, so publishing a single page cannot work: run an environment publish first.

## Rules that bite

- **No `className` in a document for now.** It renders on pages, but Studio's canvas drew the component and then went blank. See `design-library-atomic-troubleshooting`.
- **Container `columns` force their children:** width and `height: 100% !important`. A Button directly inside becomes a thin full-width bar, even with `columns: 1`. To stack, use `direction: "column"`, with `align: "flex-start"` if children should keep their width.
- **Empty Container props give a wrapping row,** not a stack.
- **Heading:** the reference Heading takes plain text plus `level` and `size`. Content Kit's Heading reads the tag from the value (`<h2>…</h2>`), and Tailwind's reset leaves that `h2` looking like body text unless the app styles it.
- **Values in `state.fields` are defaults for Studio.** On a page, the rendering's content replaces them.
- **Studio labels every Hosted variant "AI generated"** (`aiGenerated: true`), also when no AI was involved.

Converting an existing coded component: `design-library-atomic-convert`. Writing a new atom: `content-sdk-app-router-atom-create`. Terms and current facts: the `design-library-atomic-reference` skill's `references/facts.md`.
