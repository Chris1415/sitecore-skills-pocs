---
name: content-sdk-angular-ssr-express-middleware
description: "The Express middleware chain in src/server.ts of an Angular Content SDK app: fixed order, shared loader cache, server-only bundle boundary. Use when adding or reordering middleware. Not Next.js proxy."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-ssr-express-middleware
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-ssr-express-middleware/SKILL.md
---

# Content SDK SSR and Express Middleware (Angular)

`src/server.ts` builds the Express app: the Content SDK middleware chain plus the Angular SSR handler. The order is load-bearing. Paths are relative to the head app.

## When to use

- Adding or reordering Express middleware.
- Adding a server endpoint.
- SSR renders differently from client-side navigation.

## How to perform

Read first: `src/server.ts`, `src/app/app.config.server.ts`.

**Order (as upstream gives it for Angular):**

1. `express.json()`: must precede the `/_data` POST handler
2. `createSitecoreRevalidateMiddleware({ cache, defaultLocale, sites })`: `POST /api/revalidate`
3. `createSitemapMiddleware({ client, sites })`: `/sitemap.xml`, `/sitemap-:id.xml`
4. `createRobotsMiddleware({ client, sites })`: `/robots.txt`
5. `createLlmsTxtMiddleware({ client, sites })`: `/llms.txt`
6. `createEditingConfigMiddleware({ components, metadataImport })`: `/api/editing/config`
7. `createExperimentalFeaturesMiddleware()`: `/api/editing/experimental`
8. `createEditingRenderMiddleware()`: `/api/editing/render`
9. `createMultisiteMiddleware(...)`: resolves the site onto `req.scParams`
10. `createBotTrackingMiddleware(...)`: sets the `sc_bot` cookie **before** personalize decides to skip
11. `createRedirectsMiddleware(...)`: short-circuits before any CDP call
12. `createPersonalizeMiddleware(...)`: reads the site resolved in step 9
13. `createLoaderDataServiceMiddleware(config, { loaders: LOADERS, cache })`: `POST /_data`
14. `express.static(browserDistFolder, ...)`
15. `angularApp.handle(req, { cache: loaderCache, req, res })`: SSR

Upstream note, kept visible: here multisite (9) runs before bot tracking (10). The Next.js templates run BotTracking before Multisite in their proxy chain. This skill states the Angular order only.

**Why it matters:** multisite precedes personalize (personalize reads the resolved site); bot tracking precedes personalize (the cookie gates the skip); redirects precede personalize (avoid a wasted CDP call); editing endpoints precede static and SSR; `/_data` precedes the SSR catch-all.

**Shared matcher:** steps 8 to 11 share `middlewareMatcher` (`excludePaths: ['/healthz', '/metrics', /\.[^/]+$/]`). The SDK already skips `/api/*`, `/sitecore/*`, files with extensions, and editing/preview requests. Only add app-specific routes there.

**Request context:** `angularApp.handle(req, { cache, req, res })` puts the loader cache and the Node `req` / `res` on `REQUEST_CONTEXT`, which the SSR loader resolver and the server analytics provider both read.

**Providers:** `app.config.server.ts` adds `provideServerRendering(withRoutes(serverRoutes))` and `provideServerLoaderRunner()`. Without `provideServerLoaderRunner()` the SSR branch of `loaderResolver` throws. In `app.config.ts`, `provideClientHydration()` is deliberately absent: with hydration the server-rendered DOM is reused and directive listeners (notably `RouterLink` clicks) can fail to attach. Do not add it without an explicit request and a plan to verify routing.

**Add an endpoint:** register it before `express.static` and the SSR handler, and after `express.json()` if it reads a body. If it should be exempt from multisite / redirects / personalize, add it to `middlewareMatcher.excludePaths`.

## Hard rules

- Keep the order above. Multisite before personalize; bot tracking before personalize; redirects before personalize; editing before static and SSR; `/_data` before the SSR handler.
- New endpoints register before `express.static`; add app-specific exemptions to `middlewareMatcher.excludePaths`.
- Pass the **same** `loaderCache` instance to the revalidate middleware, the `/_data` middleware and `angularApp.handle(req, { cache, req, res })`.
- `express`, `unstorage`, `node:*` and every `create*Middleware` are server-only. Never import them from `src/app/**`.
- SSR needs `provideServerLoaderRunner()` in `app.config.server.ts`.

## Stop conditions

- Stop if a change would move personalize before multisite or `/_data` after the SSR handler.
- Stop if a server-only import would become reachable from `src/main.ts`.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
