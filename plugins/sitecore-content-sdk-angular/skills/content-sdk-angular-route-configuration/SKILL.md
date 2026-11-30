---
name: content-sdk-angular-route-configuration
description: "Routing in an Angular Content SDK app: the '**' catch-all behind scLocaleMatcher in app.routes.ts, kept in sync with app.routes.server.ts. Use when changing routes or fixing 404/500 status. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-route-configuration
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-route-configuration/SKILL.md
---

# Content SDK Route Configuration (Angular)

Routing in an Angular head app: one catch-all for Sitecore content behind `scLocaleMatcher`, mirrored in the server routes. Paths are relative to the head app.

## When to use

- Changing routes, resolvers or error pages.
- The wrong HTTP status is returned for 404 / 500.

## How to perform

Read first: `src/app/app.routes.ts`, `src/app/app.routes.server.ts`.

- **Root component:** `src/app/app.ts` with template `src/app/app.html`: `<sc-editing-scripts />`, `<app-cdp-page-view />`, `<router-outlet />`. Do not fetch Sitecore data here.
- **Single Sitecore entry:** the `path: '**'` route inside the `scLocaleMatcher(scConfig.angular.locales)` block renders `PageComponent` and resolves `{ page: loaderResolver('page'), dictionary: loaderResolver('dictionary') }`. `scLocaleMatcher` consumes the first URL segment when it matches a configured locale (exposed as the `locale` route param) and otherwise consumes nothing, so unprefixed URLs still match.
- **Error routes:** `404` and `500` exist at the top level in unprefixed and `:locale/`-prefixed form, plus inside the matcher block, so `@angular/ssr` can match them and emit the right status. Each resolves its own loader (`loaderResolver('404')` / `loaderResolver('500')`), which calls `getClient().getErrorPage(...)`.
- **Server routes:** `src/app/app.routes.server.ts` maps the same paths to `RenderMode.Server` and sets `status: 404` / `status: 500`. Adding or renaming a route means updating this file too, or the response status will be wrong.
- **Data flow:** all Sitecore data enters via loaders. `PageComponent` reads `toSignal(route.data)` and passes `page` into `<app-layout [page]="pageValue">`.
- **Navigation errors:** `provideRouter(routes, withNavigationErrorHandler(handleNavigationError()))` turns `NotFoundNavigationError` / `LoaderHttpError` into navigation to `notFoundRoute` / `errorRoute`, configured in `provideSitecoreAngular()`.

## Hard rules

- Single Sitecore entry: `path: '**'` to `PageComponent`, inside the `scLocaleMatcher(scConfig.angular.locales)` block.
- Attach data with `loaderResolver('<key>')`; the key must exist in `LOADERS`.
- `404` / `500` exist unprefixed **and** `:locale/`-prefixed.
- Every change to `app.routes.ts` needs the matching `ServerRoute` update in `app.routes.server.ts` (render mode and `status`).
- Do not fetch Sitecore data in `app.ts`.

## Stop conditions

- Stop if adding a second catch-all for Sitecore content.
- Stop if a route change cannot be mirrored in `app.routes.server.ts`.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
