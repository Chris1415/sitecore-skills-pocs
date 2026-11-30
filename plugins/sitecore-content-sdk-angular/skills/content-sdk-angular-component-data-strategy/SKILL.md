---
name: content-sdk-angular-component-data-strategy
description: "How a component gets Sitecore data in an Angular Content SDK app: placeholder inputs, route resolve data, SitecoreContextService, no component-level fetch. Use when wiring data or it is missing after navigation. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-component-data-strategy
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-component-data-strategy/SKILL.md
---

# Content SDK Component Data Strategy (Angular)

How a component receives Sitecore data in an Angular head app (standalone components, signals, Angular SSR). Paths are relative to the head app.

## When to use

- Deciding how a component gets its Sitecore data.
- Data is present on SSR but missing after a client-side navigation.

## How to perform

Read first: `src/app/pages/page.component.ts`, `src/app/shared/layout.component.ts`.

How data reaches components:

1. **SSR:** the route resolver runs the loader directly and writes the result to `TransferState` under `loader:<loaderId>:<url>`.
2. **Browser first paint:** the resolver reads that `TransferState` key once and removes it.
3. **Client-side navigation:** `ClientLoaderDataService` POSTs to `/_data`, which runs the same loader on the server through the same cache. `ClientPreLoaderDataService` prefetches all loader ids for the target route in parallel (Angular resolvers otherwise run sequentially); prefetch requests carry `x-sc-purpose: prefetch` so personalization skips the CDP call.
4. **In components:** resolved values arrive as `ActivatedRoute.data['page']` and `['dictionary']`, and reactively through `SitecoreContextService.page()` / `.dictionary()`.

`PageComponent` reads `toSignal(route.data)` and passes `page` into `<app-layout [page]="pageValue">`. Placeholders are rendered with `<sc-placeholder [name]="'headless-main'" [rendering]="scRoute()!">`; each rendering is resolved against `SITECORE_COMPONENT_MAP` and instantiated, and the component receives `fields`, `params` and `rendering` as inputs.

## Hard rules

- Mapped components receive `fields` / `params` / `rendering` from `<sc-placeholder>`. Do not fetch inside them.
- Page-level data comes from route resolve data (`route.data['page']`, `['dictionary']`), read with `toSignal()` as in `PageComponent`.
- For reactive access anywhere in the tree, inject `SitecoreContextService` (`page()`, `dictionary()`, `isEditing`, `effectiveLocale`).
- New page-level data means a new loader, not a component-level fetch.
- Loader results must be JSON-serializable: they cross `TransferState` on first paint and `POST /_data` on navigation. Class instances, functions, `Date` objects and `Map`s do not survive.
- The browser never touches the loader cache, only HTTP to `/_data`. The request body sent to `/_data` cannot be trusted to declare hostname, cookies or site; the server derives those from the real Express `req`.

## Stop conditions

- Stop if introducing a second data-fetch path (component-level `HttpClient` for layout data) without clear need.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
