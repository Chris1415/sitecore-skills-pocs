---
name: design-library-atomic-troubleshooting
description: "Fixes low-code component problems: renders nothing on a page, canvas blank after a className, 'generate a mock data source', saves returning 502, squashed Button, missing Image. Use when one misbehaves in Studio or on a page. Not app wiring."
license: Apache-2.0
compatibility: "@sitecore-content-sdk/nextjs 3.0.0-beta.atoms, measured on stamps 20261104151713 (Content Kit atoms) and 20261105114751 (reference atoms)."
metadata:
  author: Christian Hahn
  version: "0.1.2"
  status: beta
  verified: "2026-11-05: every row seen on one environment, in Design Studio or in the rendered page. Causes marked open were not traced."
---

# Troubleshoot low-code components

Component renders nothing at all, or the app is not wired: start with `content-sdk-app-router-atoms` § 8. This skill covers what happens after that works.

## In Design Studio

| Symptom | Cause | Fix |
|---|---|---|
| Component draws, then the **canvas goes blank**; Layers stay correct | **A `className` in the document.** Removing only that prop stopped it, with the same document otherwise. Any class makes the preview call the `compileCssAction` Server Action. How that blanks the canvas is open: the action's code is harmless, and the console shows `atoms:catalog` sent twice, as if the iframe remounted | Leave `className` out of documents. Style through the atom's code or the app's CSS. Container layout props do not trigger it. Pages are unaffected: the same class rendered there |
| "To display variant, generate a mock data source"; Layers stay skeletons | No mock: only the UI creates one on its own | `POST /datasources/mocks?siteId=` (`design-library-atomic-build`) |
| Active component **is an empty Container**, though you added atoms | Layout saves failed with 502, and Studio activated anyway without waiting | Check first: read the document from the store. Then rebuild, or repoint (`design-library-atomic-lifecycle`). Watch for a save taking 30 s |
| Layout save takes about 30 s, then **502** with an HTML page | Intermittent backend failure. Cause open. The same layout saved fine in other sessions, so the layout is not the cause | Retry, and always read back before activating. Studio doesn't |
| Canvas text differs from the mock | At least the Button's link text came from the document's `state`, not the mock | Not a fault |
| "AI generated" badge on something no AI made | Every Hosted variant gets `aiGenerated: true` | Not a fault |
| Atoms panel shows only under Create component | Existing components open in another mode | Studio → Create component |

## In the browser console and network tab

These looked alarming and did no harm in working sessions:

- `POST /components/parse` → 500 (`type: "nextjs-pages"`)
- `GET <editing host>/?_rsc=…` → 404
- `GET …/components/{draftId}/sites` → 404 before activation
- "send message" warnings from `use-atoms-layout-channel.ts`

The editing host's log is blind to a healthy session. Nothing in it proves the builder is off.

## On the page

| Symptom | Cause | Fix |
|---|---|---|
| **Button is a thin bar across the full width** | Container's `columns` rule: `> * { flex: 0 0 …; max-width: …; height: 100% !important }` overrides the Button's `h-10`. It applies from `columns: 1` | Use `direction: "column"`, or wrap the Button in a Stack or another Container |
| Children sit in one row | A Container with empty props is a wrapping row | `breakpoints: [{ "direction": "column" }]`, or a Stack |
| Later `breakpoints` entries do nothing | Content Kit's Container uses only the first entry | Adopt the reference Container, which reads each entry's `from` |
| **Nested column far too narrow** | Content Kit defect: the nested Container's `<style>` sibling takes the `nth-child` slot | The reference Container has the fix (the `design-library-atomic-reference` skill's `references/adopt.md`). On a Kit Container, patch the selector; a reinstall overwrites it |
| `<h2>` looks like body text | Content Kit's Heading: Tailwind's reset, with no heading style in the app | Use the reference Heading's `size`, or style headings in the app. `className` works on the page but blanks Studio's canvas |
| **Image missing, and the next atom takes its column** | The atom returns null on an empty `src`: the field is empty or the media id is wrong | Check `mediaItem.id` from the upload (it is not at the top level), and the item's image field |
| Unchanged after a change | The URL is cached for up to a day, or the page is not republished | Use a new document path, then publish (`design-library-atomic-lifecycle`) |
| Live: `The field 'layout' does not exist` | The environment was never published | Environment publish first (`sitecoreai-publishing`) |
| **Component renders nothing**; its layout entry says `isContentResolved: false` and has no fields | An **internal** General Link without an item id (`linktype="internal" url="/x"`, typical for content copied from another site). Measured: the layout service then skips the whole component's content, with no error | Point the link at an item on this site (`id="{GUID}"`), or make it external. Read the rendered layout, not only the item |
| An atom added to the code is missing from documents' checks | It is not in the lock file | `npm run sitecore-tools:atoms:update`; `design-library-atomic-validate` reports it as S2 |
| The build passed with a stale lock | `atoms validate` only warns unless `breakOnError` is on | Make CI the gate (the `design-library-atomic-reference` skill's `references/facts.md`) |

## What to capture when something else breaks

With **Preserve log** on, while reproducing it:

1. **Network**, filtered to `POST`, and the failing calls.
2. **Console**, including any `atoms:error` and the expanded `send message` warnings.
3. **The stored document:** `https://edge-platform.sitecorecloud.io/mms/<ComponentRef>` (`[UNDOCUMENTED]`, U2).

A browser capture may hold your environment's editing secret in plain text. Do not share one unread.
