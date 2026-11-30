---
name: content-sdk-angular-editing-safe-rendering
description: "Makes Angular Content SDK components work in Sitecore Pages editing, preview and Design Library: metadata mode, getEditingPreviewData, sc-editing-scripts. Use when editing breaks. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-editing-safe-rendering
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-editing-safe-rendering/SKILL.md
---

# Content SDK Editing-Safe Rendering (Angular)

Editing and preview in an Angular head app. Paths are relative to the head app.

## When to use

- Editing or preview is broken.
- A component must work in Sitecore Pages or the Design Library.

## How to perform

Read first: `src/content-sdk/loaders/page.loader.ts`, `src/app/app.html`.

- **Mode:** Metadata only. There is no Experience Editor chrome support.
- **Flow:** Sitecore Pages calls `GET /api/editing/render`. `createEditingRenderMiddleware()` validates the secret, sets the CSP `frame-ancestors` header, attaches the preview payload to the same Express `req`, rewrites the URL and hands off to Angular SSR. Unlike Next.js there are no preview cookies and no internal HTTP round-trip.
- **In the loader:** `getEditingPreviewData(context.csdkRequestData)`, then `getClient().getPreview(previewData)`.
- **In the app:** `<sc-editing-scripts />` is the first element in `src/app/app.html`. It injects the Pages client scripts when `page.mode.isEditing`. `page.mode` exposes `isEditing`, `isPreview`, `isNormal`.
- **Endpoints:** `/api/editing/config` (component map keys + `.sitecore/metadata.json` + `editMode: 'metadata'`), `/api/editing/experimental`, `/api/editing/render`. All stay registered before the static handler and the SSR handler.
- **Placeholders:** in editing mode `<sc-placeholder>` emits `<code class="scpm">` chrome markers and tags empty placeholders with `sc-jss-empty-placeholder`.
- **Cache:** disabled for editing requests.

## Hard rules

- Editing is Metadata mode only.
- Read the preview payload with `getEditingPreviewData(context.csdkRequestData)` in the loader, then `getClient().getPreview()`.
- `<sc-editing-scripts />` stays the first element of `src/app/app.html`.
- Render editable fields through the `*sc*` directives so the `<code class="scpm">` markers are emitted. Bypassing them breaks editing.
- Branch on `page.mode.isEditing` / `.isPreview` / `.isNormal`, not on env checks.
- The loader cache is bypassed for editing requests. Do not add caching that ignores that.

## Stop conditions

- Stop if a change would break the editing endpoints in `src/server.ts` or remove editing metadata from fields.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
