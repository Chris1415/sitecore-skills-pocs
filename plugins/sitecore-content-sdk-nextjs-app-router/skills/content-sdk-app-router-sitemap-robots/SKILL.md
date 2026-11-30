---
name: content-sdk-app-router-sitemap-robots
description: "Sitemap, robots.txt and llms.txt in a Content SDK App Router app: route handlers, rewrites, and the trap that an empty RobotsContent field serves 'Disallow: /'. Use when configuring SEO or a live site is not crawled."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/* 2.x (peer dependencies: Next.js 16.2+, React 19.2+), and access to a SitecoreAI Edge endpoint with valid Edge context values (SITECORE_EDGE_CONTEXT_ID etc.)."
metadata:
  author: Christian Hahn
  version: "0.6.7"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: 70eccc43
  upstream_name: content-sdk-sitemap-robots
  upstream_path: packages/create-content-sdk-app/src/templates/nextjs-app-router/.agents/skills/content-sdk-sitemap-robots/SKILL.md
---

# Content SDK Sitemap and Robots (App Router)

Sitemap, robots.txt and llms.txt are served via **route handlers** and rewrites. Use the SDK route handler helpers and sites from .sitecore/sites.json.

## When to use

- User asks to add or change sitemap, robots.txt or llms.txt.
- Task involves SEO, sitemap.xml, or robots route.
- User mentions "sitemap," "robots," "SEO," or "rewrites."

## How to perform

- Sitemap: `src/app/api/sitemap/route.ts` with `createSitemapRouteHandler({ client, sites })`; robots: `src/app/api/robots/route.ts` with `createRobotsRouteHandler({ client, sites })`. Use sites from `.sitecore/sites.json`. Add rewrites in `next.config.ts` for `/sitemap*.xml` and `/robots.txt` with `locale: false`. Set `dynamic = 'force-dynamic'` if needed.

## Where robots.txt content actually comes from

**The route handler serves nothing of its own — the body is CMS content.** `createRobotsRouteHandler` resolves the site from the request host, then calls `client.getRobots(siteName)`, which issues one Edge query:

```graphql
query RobotsQuery($siteName: String!) {
  site { siteInfo(site: $siteName) { robots } }
}
```

`siteInfo.robots` is the **`RobotsContent`** shared field on the site's Settings item — `/sitecore/content/<Collection>/<Site>/Settings`, field `{64971FA7-F8AC-4C88-9BB2-2949F2A28670}`, shown in Pages under **Robots → Robots content**. Changing robots.txt is a content edit, not a code change.

**An empty `RobotsContent` field does NOT mean "no robots.txt" — it means `Disallow: /`.** Sitecore composes the document server-side when the field is empty and returns a literal `User-agent: *\nDisallow: /`, which the handler serves as a clean **HTTP 200**. Every crawler honours it, so a site with an untouched Settings item launches **excluded from search** while every other check is green. Verified against a live SitecoreAI CM 2026-08-12 across six sites: the five with an empty field all served the blocking document; the one with an authored value served it back verbatim.

Two consequences worth internalising:

- **The SDK's `if (!robotsContent)` branch is unreachable in practice.** It exists to return a 404 when Edge yields nothing, but Edge never yields nothing — it always composes a document. The field is the only control surface, so "we didn't configure it" and "we blocked all crawlers" are the same state.
- **A publish is required.** Preview and live return the same `siteInfo.robots` only while the field is empty, because both serve the same composed default; that equality says nothing about an authored value. Measured 2026-08-14 right after writing the field: preview returned `Allow: /` while live still returned `Disallow: /`. The write lands on master, preview Edge follows within seconds, and **live Edge does not change until the Settings item is published**. This field is subject to the usual preview/live divergence.

  So **verify against the live Edge context, never preview**: a preview-side check passes while the public site stays blocked.

The default you almost always want:

```
User-Agent: *
Allow: /
```

**Do not "fix" a blocking robots.txt with a static `public/robots.txt`.** The rewrite would shadow the CMS-managed value and take robots.txt out of the author's reach permanently. Fix `RobotsContent` on the Settings item.

⚠️ Sitecore auto-appends a `Sitemap:` line to whatever the field contains, pointing at the **CM host** (`https://xmc-….sitecorecloud.io/sitemap.xml`) rather than the site's public domain — observed on every site measured, including correctly-configured ones. Verify it before treating the served robots.txt as production-correct.

## Hard Rules

- **Sitemap:** `src/app/api/sitemap/route.ts` — use `createSitemapRouteHandler({ client, sites })`. Export `{ GET }`. Use `sites` from `.sitecore/sites.json`. Set `export const dynamic = 'force-dynamic'` if the handler relies on request (plain template; not needed with `cacheComponents`).
- **llms.txt:** `src/app/api/llms-txt/route.ts` — use `createLlmsTxtRouteHandler({ client, sites })` from `@sitecore-content-sdk/nextjs/route-handler`, with a rewrite from `/llms.txt`; the plain template sets `export const dynamic = 'force-dynamic'` because it reads request headers. The content is managed in SitecoreAI; the SDK only serves it (no authoring UI, no generation).
- **Robots:** `src/app/api/robots/route.ts` — use `createRobotsRouteHandler({ client, sites })`. Same pattern.
- **Rewrites:** In `next.config.ts`, add rewrites for `/sitemap*.xml`, `/robots.txt` and `/llms.txt` to these route handlers. Use `locale: false` so they are not localized.
- Use the same SitecoreClient instance as the rest of the app; do not create a dedicated client for sitemap/robots.
- Avoid hardcoding the site list; use .sitecore/sites.json.
- **Sitemaps are resolved by host only** (no locale in the cache key). A single-language sitemap carries no `xhtml:link` although `xmlns:xhtml` is declared, and `<loc>` uses the **CM host** when the site has no target hostname (measured 2026-10-02). hreflang in the sitemap depends on the site's alternate-links setting (open). Multi-language SEO: `content-sdk-app-router-dictionary-and-i18n`.
- **Never ship a static `public/robots.txt`** — it shadows the CMS-managed `RobotsContent` field and removes robots.txt from authoring control.
- **Before calling a site done, fetch `/robots.txt` and read the body.** Assert 200 *and* that it does not say `Disallow: /`. A 200 is not sufficient — the blocking default is served at 200.

## Stop Conditions

- Stop if the user wants to serve sitemap/robots from a different origin or with different auth; document and suggest proxy or edge config.
- Do not add new env vars for sitemap/robots without documenting them in .env.example.
- Do not change rewrite paths without updating docs and any references.

## References

- [Content SDK skills overview](https://github.com/Chris1415/sitecore-skills-pocs#skills-by-cluster).
- [Official Content SDK docs](https://doc.sitecore.com/sai/en/developers/content-sdk/sitecore-content-sdk-for-sitecoreai.html).
