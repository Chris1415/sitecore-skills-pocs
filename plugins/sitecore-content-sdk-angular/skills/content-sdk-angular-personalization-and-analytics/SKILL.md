---
name: content-sdk-angular-personalization-and-analytics
description: "Personalize middleware, variants in loaders, SITECORE_ANALYTICS events and bot tracking in an Angular Content SDK app. Use when a variant does not show or adding events. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-personalization-and-analytics
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-personalization-and-analytics/SKILL.md
---

# Content SDK Personalization and Analytics (Angular)

Personalize middleware, analytics events and bot tracking in an Angular head app. Paths are relative to the head app.

## When to use

- Personalized variants are not applied, or are applied to the wrong request.
- Adding analytics events.

## How to perform

Read first: `src/server.ts`, `src/app/components/content-sdk/cdp-page-view.component.ts`.

**Personalization.** `createPersonalizeMiddleware(...)` calls Sitecore CDP and writes `variantId` / `componentVariantIds` onto `req.scParams`. `pageLoader` forwards them with `getVariantId(context)` / `getComponentVariantIds(context)` into `getPage(..., { personalize: { ... } })`.

- It skips `/api/*`, editing and preview, bots, and prefetch requests (`x-sc-purpose: prefetch`). A prefetch must never fire a CDP exposure event.
- A CDP timeout falls back to the default variant rather than blocking the render.
- It requires Edge configuration (`contextId` / `clientContextId`) and does not work against local containers.
- Personalized responses are sent with `Cache-Control: private, no-store` so CDNs never cache one visitor's variant.
- Variant ids are part of the loader cache key.
- Browser-side CDP event tracking is not implemented.

**Analytics.** Inject the `SITECORE_ANALYTICS` token (`pageView`, `event`, `identity`, `form`). `cdp-page-view.component.ts` is the reference consumer: it fires `pageView` on navigation only when `page.mode.isNormal`. The browser implementation is disabled in `isDevMode()` and when `api.edge.clientContextId` is missing. The server implementation needs `req` / `res` on `REQUEST_CONTEXT`.

**Bot tracking.** `createBotTrackingMiddleware(...)` sets the `sc_bot` cookie and emits a dedicated bot page-view. It does not run on localhost/dev. It must run before personalize, because the cookie gates the skip.

## Hard rules

- Personalize runs after multisite, bot tracking and redirects. Do not move it.
- Forward variants with `getVariantId(context)` / `getComponentVariantIds(context)`.
- Never fire CDP events during prefetch, editing or preview.
- Never block the render on CDP.
- Do not cache personalized responses at a CDN.
- Fire analytics events only when `page.mode.isNormal`.

## Stop conditions

- Stop if a change would send CDP events during prefetch, editing or preview.
- Stop if browser-side CDP event tracking is requested: it is not implemented in this SDK version.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
