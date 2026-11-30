---
name: content-sdk-angular-graphql-data-fetching
description: "Fetches page, dictionary and preview data in an Angular Content SDK app via getClient() inside loaders, never HttpClient for layout data. Use when fetching Sitecore data. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-graphql-data-fetching
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-graphql-data-fetching/SKILL.md
---

# Content SDK Data Fetching (Angular)

All Sitecore data in an Angular head app enters through loaders that call the one `SitecoreClient`. Paths are relative to the head app.

## When to use

- Fetching page or dictionary data.
- Preview or Design Library data.
- A component needs additional Sitecore content.

## How to perform

Read first: `src/content-sdk/loaders/page.loader.ts`, `src/content-sdk/client/sitecore-client.ts`.

- **Client:** `src/content-sdk/client/sitecore-client.ts` exports `getClient()`, a **lazy singleton** that constructs `new SitecoreClient(scConfig)` on first use. It is lazy on purpose: build-time route extraction runs without credentials, and eager construction would throw.
- **Methods:** `getPage`, `getDictionary`, `getPreview`, `getErrorPage`, `getPagePaths`, `getSiteMap`, `getHeadLinks`.
- **Consumed by:** loaders (`getClient()` directly), `provideSitecoreAngular({ sitecoreClient: getClient() })` in `app.config.ts`, and the Express middleware in `server.ts` (sitemap, robots, llms.txt). In components, inject `SITECORE_CLIENT_TOKEN` (as `LayoutComponent` does for `getHeadLinks`).
- **In a loader:**
  - path: `splitLocaleFromPath(context.url, scConfig.angular.locales).nonLocalePath`
  - locale: `getLanguage(context)`
  - site: `getSiteName(context)`
  - page: `getClient().getPage(path, { locale, site, personalize })`
  - dictionary: `getClient().getDictionary({ locale, site })`
  - preview: `getEditingPreviewData(context.csdkRequestData)`, then `getPreview()`

## Hard rules

- All Sitecore data enters through loaders. Never `HttpClient` in a component for layout data.
- One client: `getClient()`. Do not call `new SitecoreClient(...)` anywhere else.
- Locale is passed as a separate argument, never baked into the path.

## Stop conditions

- Stop if fetching Sitecore layout client-side when the loader path is intended.
- Stop if the fetch would need Angular DI inside the loader body.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
