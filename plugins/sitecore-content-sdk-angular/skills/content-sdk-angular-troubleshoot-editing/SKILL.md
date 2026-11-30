---
name: content-sdk-angular-troubleshoot-editing
description: "Debugs Sitecore Pages editing, preview and Design Library in an Angular Content SDK app: editing middleware order, /api/editing/config, preview payload, map keys. Use when editing breaks. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-troubleshoot-editing
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-troubleshoot-editing/SKILL.md
---

# Content SDK Troubleshoot Editing (Angular)

Debugging Sitecore Pages editing, preview and the Design Library in an Angular head app. Paths are relative to the head app.

## When to use

- Editing, preview or Design Library misbehaves.
- Pages shows stale content or an empty placeholder in the editor.

## How to perform

Read first: `src/server.ts`, `src/content-sdk/loaders/page.loader.ts`.

Background: editing is Metadata mode only. Sitecore Pages calls `GET /api/editing/render`; `createEditingRenderMiddleware()` validates the secret, sets the CSP `frame-ancestors` header, attaches the preview payload to the same Express `req` and hands off to Angular SSR. `/api/editing/config` returns the component map keys, `.sitecore/metadata.json` and `editMode: 'metadata'`.

Check, in order:

1. **Middleware order:** `createEditingConfigMiddleware`, `createExperimentalFeaturesMiddleware` and `createEditingRenderMiddleware` must be registered **before** `express.static` and the SSR handler.
2. **Config endpoint:** `/api/editing/config` returns the expected component names and `editMode: 'metadata'`. Missing names usually mean a stale `.sitecore/component-map.ts` (regenerate with `npm run sitecore-tools:generate-map`).
3. **Secret:** `SITECORE_EDITING_SECRET` is set on the server. A missing value falls back to a placeholder and the render request is rejected.
4. **Loader path:** `getEditingPreviewData(context.csdkRequestData)` is reached in `pageLoader`. If it is not, the request never went through the editing render middleware.
5. **Stale content:** points at the loader cache. Editing requests are supposed to bypass it.
6. **Fields not editable:** usually interpolation was used instead of an `*sc*` directive.

## Hard rules

- Registration order of the three editing middlewares is fixed (before static and SSR).
- Editable fields render through `*sc*` directives so the `<code class="scpm">` markers are emitted.
- Do not add caching that applies to editing requests.

## Stop conditions

- Escalate if the problem is in the Pages editor or the platform rather than app code.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
