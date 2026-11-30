---
name: content-sdk-app-router-graphql-data-fetching
description: "Fetches page, layout and dictionary data through the Sitecore client in a Content SDK App Router app: getPage, getDictionary, getErrorPage, static params, preview data. Use when fetching page data or the Layout Service."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/* 2.x (peer dependencies: Next.js 16.2+, React 19.2+), and access to a SitecoreAI Edge endpoint with valid Edge context values (SITECORE_EDGE_CONTEXT_ID etc.)."
metadata:
  author: Sitecore
  version: "0.4.7"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: 70eccc43
  upstream_name: content-sdk-graphql-data-fetching
  upstream_path: packages/create-content-sdk-app/src/templates/nextjs-app-router/.agents/skills/content-sdk-graphql-data-fetching/SKILL.md
---

# Content SDK GraphQL Data Fetching (App Router)

All Sitecore data fetching goes through the single client in `src/lib/sitecore-client.ts`. Use getPage, getDictionary, and related methods correctly. This app does **not** use getComponentData; layout data comes from getPage.

## When to use

- User asks how to fetch page data, layout, or dictionary phrases.
- Task involves getPage, getDictionary, getErrorPage, getPreview, getDesignLibraryData, or getAppRouterStaticParams.
- User mentions "sitecore client," "Layout Service," "page data," or "dictionary."

## How to perform

- Use the client from `src/lib/sitecore-client.ts` only. In the catch-all page: `await params`, then `client.getPage(path ?? [], { site, locale })`. For SSG use `generateStaticParams` and `client.getAppRouterStaticParams(siteNames, locales)`. For preview use `draftMode()`, then `getPreview`/`getDesignLibraryData` with the preview data (see Hard Rules).

## Hard Rules

- Use the single SitecoreClient instance in `src/lib/sitecore-client.ts`. Do not create a second client or instantiate SitecoreClient elsewhere.
- Pass **site** and **locale** from route params (e.g. `await params` in the page). Do not rely on global state for site/locale in server code.
- **Catch-all page:** `client.getPage(path ?? [], { site, locale })`. Params are a Promise (Next.js 15+); use `await params` to get `{ site, locale, path? }`.
- **Preview:** Use `draftMode()`; if `draft.isEnabled`, the plain template calls `client.getPreviewData(await headers())` and passes the result to `isDesignLibraryPreviewData`, `client.getDesignLibraryData` or `client.getPreview`; the Cache Components template passes `await searchParams` to the same calls instead (create-content-sdk-app templates, checked 2026-11-30). Otherwise use getPage with site and locale (Cache Components: `getSitecorePage` from `src/lib/cache/`). Never wrap preview reads in `'use cache'`.
- **SSG:** `generateStaticParams` — use `client.getAppRouterStaticParams(siteNames, locales)` where site names come from `.sitecore/sites.json` (e.g. `sites.map((s) => s.name)`), locales from `src/i18n/routing.ts` (e.g. `routing.locales.slice()`). Only call it when `process.env.NODE_ENV !== 'development'` and `scConfig.generateStaticPaths` is true. Otherwise the plain template returns `[]`; do not synthesize a fallback param. The Cache Components template must not return `[]` (Next.js rejects an empty `generateStaticParams` there) and returns one placeholder `{ site: BUILD_VALIDATION_SITE, locale, path: [] }` from `src/lib/sitecore-build-validation.ts`; the page and `generateMetadata` skip Edge for it (`isBuildValidationSite`).
- Config for the client comes from `sitecore.config.ts`; use environment variables, never hardcode secrets.

## Stop Conditions

- Stop if the task requires moving the client to another folder without clear requirement; suggest keeping a single instance in lib.
- Do not add direct GraphQL or fetch to Layout Service bypassing the client unless the task explicitly requires it.
- Stop if a client component fetches page data; fetch in Server Components (Cache Components: through the cache helpers, never `client.getPage` directly in pages or i18n).

## References

- [Content SDK skills overview](https://github.com/Chris1415/sitecore-skills-pocs#skills-by-cluster).
- [Official Content SDK docs](https://doc.sitecore.com/sai/en/developers/content-sdk/sitecore-content-sdk-for-sitecoreai.html).
