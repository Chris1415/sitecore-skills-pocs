---
name: content-sdk-angular-dictionary-and-i18n
description: "Locales in an Angular Content SDK app: URL segments, scLocaleMatcher, angular.locales, getLanguage, dictionary via ngx-translate. Use for locale or translation issues. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-dictionary-and-i18n
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-dictionary-and-i18n/SKILL.md
---

# Content SDK Dictionary and i18n (Angular)

Locales are URL segments (`/{locale}/{path}`, for example `/en/about`, `/fr-FR/about`). Paths are relative to the head app.

## When to use

- Locale, dictionary or translation issues.
- Adding a supported language.

## How to perform

Read first: `sitecore.config.ts`, `src/app/app.routes.ts`, `src/content-sdk/loaders/dictionary.loader.ts`.

- **URL model:** `scLocaleMatcher(scConfig.angular.locales)` consumes the first URL segment when it matches a configured locale and exposes it as the `locale` route param. Unprefixed URLs fall back to `scConfig.defaultLanguage`.
- **Adding a locale:** edit `sitecore.config.ts` and pass it in the **first argument** of `defineConfig` (the app ships an empty `{}` there):

  ```ts
  export default defineConfig({ angular: { locales: ['en', 'fr-FR'] } }, environment);
  ```

- **Config:** `angular.locales` is the locale list and `defaultLanguage` is the fallback. `scConfig.angular.locales` and `scConfig.defaultLanguage` are the resolved read paths code consumes. `defaultLanguage` is prepended to the list automatically when missing, and `redirects.locales` is derived from `angular.locales`.
- **In loaders:** `getLanguage(context)` reads the `locale` route param (fall back to `scConfig.defaultLanguage`). `splitLocaleFromPath(context.url, scConfig.angular.locales).nonLocalePath` gives the clean Sitecore item path. Locale goes to `getPage` / `getDictionary` as a separate argument, never baked into the path.
- **Dictionary:** `dictionaryLoader` calls `getClient().getDictionary({ locale, site })`. The result lands in route data as `dictionary` and in `SitecoreContextService.dictionary()`.
- **Translation:** `SitecoreTranslateLoader` bridges the dictionary into `@ngx-translate/core`. The root component calls `translate.use(lang)` when `page.locale` changes.
- **In the app:** `SitecoreContextService.effectiveLocale` resolves `page.locale`, then the URL locale, then the default. `LocaleUrlSerializer` (provided for `UrlSerializer`) keeps `routerLink` URLs locale-aware.

## Hard rules

- To add a locale, edit `sitecore.config.ts` (first argument of `defineConfig`). `scConfig.angular.locales` is the resolved read path: never assign to it at runtime. Keep `angular.locales` the single source of truth.
- `defaultLanguage` comes from env (`CSDK_PUBLIC_SITECORE_DEFAULT_LANGUAGE` / `SITECORE_DEFAULT_LANGUAGE`), not from a literal in `sitecore.config.ts`. Keep it aligned with Sitecore.
- Never send a locale-prefixed path to `getPage`.
- Page content is translated by Sitecore language versions, not by a client-side translation library. Do not add a second translation source for it.
- Let `LocaleUrlSerializer` and `*scLink` / `*scRouterLink` prepend locale prefixes. Do not build them by hand.

## Stop conditions

- Stop if assuming locale from headers or a cookie instead of the route param.
- Stop if adding a parallel translation source for page content.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
