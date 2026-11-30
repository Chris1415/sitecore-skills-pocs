---
name: content-sdk-angular-loader-authoring
description: "Writes Content SDK loaders for Angular in src/content-sdk/loaders/ without Angular DI: LoaderContext helpers, LOADERS registry, /_data. Use when adding or debugging a loader. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-loader-authoring
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-loader-authoring/SKILL.md
---

# Content SDK Loader Authoring (Angular)

A loader is a plain function that fetches Sitecore data for a route. Read this skill before editing anything under `src/content-sdk/`. Paths are relative to the head app.

## When to use

- Adding, changing or debugging a loader.
- Any edit under `src/content-sdk/`.
- A component needs Sitecore data it does not currently receive.

## How to perform

Read first: `src/content-sdk/loaders/page.loader.ts`, `src/content-sdk/loaders/index.ts`.

**Why loaders live under `src/content-sdk/`, not `src/app/`.** A loader runs from two places:

1. **Angular SSR:** `loaderResolver(id)` in `src/app/app.routes.ts` runs inside the Angular injector and delegates to the server loader runner provided by `provideServerLoaderRunner()` (`src/app/app.config.server.ts`).
2. **Plain Express:** `createLoaderDataServiceMiddleware(config, { loaders: LOADERS, cache })` in `src/server.ts` serves `POST /_data` for client-side navigation. There is no Angular injector in this path.

The folder name encodes the contract: `src/content-sdk/` is framework-agnostic Sitecore integration, `src/app/` is the Angular DI world. A loader moved into `src/app/` with an injected service appears to work under SSR and then fails at runtime the first time a client-side navigation hits `/_data`. `loaderResolver()` and the providers in `app.config.ts` / `app.config.server.ts` may use DI; that is SDK infrastructure, not loader code.

**The `LoaderFn` contract:**

```ts
type LoaderFn<T = unknown> = (ctx: LoaderContext) => Promise<T> | T | LoaderRedirectResult;
```

`LoaderContext` carries `url`, `routeParams` (with `locale` defaulted to `scConfig.defaultLanguage`), `query`, `scParams` (site and personalization variants written by the Express middleware) and, server-side, `req` and `csdkRequestData`.

Helpers from `@sitecore-content-sdk/angular`:

| Helper | Returns |
|--------|---------|
| `getLanguage(context)` | Locale from the route params |
| `getSiteName(context)` | Site resolved by `createMultisiteMiddleware` |
| `getVariantId(context)` | Page variant from `createPersonalizeMiddleware` |
| `getComponentVariantIds(context)` | Component variants from personalization |
| `getEditingPreviewData(context.csdkRequestData)` | Editing/preview payload stashed by the editing render middleware |
| `splitLocaleFromPath(url, scConfig.angular.locales)` | `{ locale, nonLocalePath }` |

**Reference shape** (`page.loader.ts`: static imports, no `inject()`):

```ts
import type { LoaderFn, Page } from '@sitecore-content-sdk/angular';
import { NotFoundNavigationError, getEditingPreviewData, /* … */ } from '@sitecore-content-sdk/angular';
import scConfig from '../../../sitecore.config';
import { getClient } from '../client/sitecore-client';

export const pageLoader: LoaderFn<Page> = async (context) => {
  const previewData = getEditingPreviewData(context.csdkRequestData);
  const locale = getLanguage(context) || scConfig.defaultLanguage;
  const { nonLocalePath } = splitLocaleFromPath(context.url, scConfig.angular.locales);
  // getPreview / getPage
  if (!page) throw new NotFoundNavigationError();
  return page;
};
```

**Error signalling:**

- Not found: `throw new NotFoundNavigationError()`. The router navigates to `notFoundRoute` (`/404`) and `app.routes.server.ts` maps it to HTTP 404.
- Redirect: return a `LoaderRedirectResult`. Redirects are never written to the cache.
- Failure: throw. The resolver surfaces a `LoaderHttpError` and routes to `errorRoute` (`/500`).

**The single registry.** `src/content-sdk/loaders/index.ts` exports one `LOADERS` object (`page`, `dictionary`, `'404'`, `'500'`). The same object goes to `provideLoaderRegistry(LOADERS)` in `app.config.ts` and to `createLoaderDataServiceMiddleware(config, { loaders: LOADERS, cache: loaderCache })` in `server.ts`. There is no separate server loader set.

**Add a loader:** create `src/content-sdk/loaders/<name>.loader.ts` as a plain `LoaderFn` with static imports only; export it from `index.ts`; add it to `LOADERS`; attach `loaderResolver('<key>')` to the route in `src/app/app.routes.ts`. The registry key and the resolver argument must match. Verify the result is JSON-serializable.

## Hard rules

- Loaders live in `src/content-sdk/loaders/`, never in `src/app/`.
- **No `inject()`, no constructor DI, no Angular services in a loader body or anywhere under `src/content-sdk/`.**
- Get config and client by static import: `scConfig` from `sitecore.config.ts`, `getClient()` from `../client/sitecore-client`.
- Get request state from the `LoaderContext` argument with the helpers above.
- Register in the one `LOADERS` object; the key must match the `loaderResolver('<key>')` argument in `app.routes.ts`.
- Return JSON-serializable data: results cross `TransferState`.
- Signal not-found with `throw new NotFoundNavigationError()`.

## Stop conditions

- Stop if the task requires per-request Angular state that only DI can provide. Surface the conflict instead of injecting into a loader.
- Stop if asked to move loaders under `src/app/` or to maintain a second server-side loader set.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
