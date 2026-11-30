---
name: content-sdk-angular-loader-cache-and-revalidation
description: "Server-only loader cache (unstorage, stale-while-revalidate) and POST /api/revalidate in an Angular Content SDK app. Use when content is stale after publish or tuning the cache. Not Next.js ISR."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-loader-cache-and-revalidation
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-loader-cache-and-revalidation/SKILL.md
---

# Content SDK Loader Cache and Revalidation (Angular)

Angular has no framework ISR. This head app caches **loader results** instead. Paths are relative to the head app.

## When to use

- Stale or missing content after a publish.
- Tuning caching, revalidation or the storage driver.

## How to perform

Read first: `src/server.ts`, `sitecore.config.ts`.

- **Creation:** `createLoaderCache({ revalidate, enabled, defaultSiteName, driver })` in `src/server.ts`, backed by `unstorage` (memory driver by default; a filesystem driver is shown in the comments).
- **One instance** is passed to all three of: `createSitecoreRevalidateMiddleware({ cache, ... })` (the `POST /api/revalidate` webhook), `createLoaderDataServiceMiddleware(config, { loaders, cache })` (the `/_data` endpoint) and `angularApp.handle(req, { cache: loaderCache, req, res })` (the SSR handler).
- **Configure** by editing `sitecore.config.ts` and passing the values in the **first argument** of `defineConfig`:

  ```ts
  defineConfig({ angular: { loadersCache: { enabled: true, revalidate: 300 } } }, environment)
  ```

  Both fields default when omitted (`enabled: true`, `revalidate: 300`). `scConfig.angular.loadersCache` is the resolved read path used by `src/server.ts`. Per-route overrides go on the resolver: `loaderResolver('page', { enabled, revalidate, tags })`.
- **Behaviour:** stale-while-revalidate. A hit returns immediately, a stale entry returns immediately and refreshes in the background, a miss runs the loader synchronously. Keys include site, locale and personalization variant. Editing and preview requests bypass the cache entirely (detected via the editing params header). Redirects are never cached.

## Hard rules

- Pass the same cache instance to the revalidate middleware, the `/_data` middleware and `angularApp.handle`.
- Do not assign to `scConfig.angular.loadersCache`; edit `sitecore.config.ts`.
- Cache keys include site, locale and personalization variant. Do not drop any of them.
- Editing and preview requests bypass the cache. Redirects are never cached.
- `unstorage`, `createLoaderCache` and every `create*Middleware` are **server-only**. Never import them from a file reachable by `src/main.ts` or from `src/app/**`.
- In production use a driver backed by shared storage. A per-process memory map is inconsistent across workers.
- Protect `POST /api/revalidate` with `SITECORE_REVALIDATE_SECRET`.

## Stop conditions

- Stop if a change would make the cache reachable from the browser bundle, or cache personalized or editing responses.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
