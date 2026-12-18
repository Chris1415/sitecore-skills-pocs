---
name: content-sdk-app-router-troubleshoot-editing
description: "Troubleshoots SitecoreAI Pages editing, preview and design library in a Content SDK App Router app: draftMode, preview data, locale, component maps. Use when editing or preview is broken, chromes are missing or data is wrong."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/* 2.x (peer dependencies: Next.js 16.2+, React 19.2+), and access to a SitecoreAI Edge endpoint with valid Edge context values (SITECORE_EDGE_CONTEXT_ID etc.)."
metadata:
  author: Sitecore
  version: "0.4.9"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: 70eccc43
  upstream_name: content-sdk-troubleshoot-editing
  upstream_path: packages/create-content-sdk-app/src/templates/nextjs-app-router/.agents/skills/content-sdk-troubleshoot-editing/SKILL.md
---

# Content SDK Troubleshoot Editing (App Router)

This skill focuses on **diagnosing** editing, preview, and design library issues. For implementing editing-safe rendering (draftMode, getPreview/getDesignLibraryData, API routes), use the **`content-sdk-app-router-editing-safe-rendering`** skill; the two are complementary (implementation vs. troubleshooting).

Diagnose and fix editing, preview, and design library issues without breaking the single client or proxy order. This app uses **draftMode()** for preview data: from the request headers in the plain template, from **searchParams** in the Cache Components template.

## When to use

- User reports that editing, preview, or design library is broken or inconsistent.
- Task involves debugging "not working in editor," missing chromes, or wrong data in preview.
- User mentions "editing broken," "preview not working," "design library," or "editor issues."

## How to perform

- Confirm `draftMode()` and the template's preview source (headers via `getPreviewData`, or searchParams) for getPreview/getDesignLibraryData; ensure `setRequestLocale` is called at the top of the page. Verify editing API routes are not rewritten (check proxy matcher) and both component maps include the component. Check env (editingSecret, API config) and .env.example documentation.

## Hard Rules

- **Preview flow:** Use `draftMode()` in Server Components; when enabled, the plain template calls `client.getPreviewData(await headers())` and passes the result to `isDesignLibraryPreviewData`, `client.getDesignLibraryData` or `client.getPreview`; the Cache Components template passes `await searchParams` to the same calls instead (create-content-sdk-app templates, checked 2026-11-30). A preview read wrapped in `'use cache'` shows stale drafts. Ensure site/locale are passed correctly (e.g. from route params or editingParams).
- **next-intl:** Ensure `setRequestLocale(\`${site}_${locale}\`)` is called at the top of the page; missing setRequestLocale can cause locale or dictionary issues in editor.
- Editing API routes (`src/app/api/editing/config/route.ts`, `editing/render/route.ts`) must be reachable and use the same component maps (component-map.ts and component-map.client.ts) and config as the app. Check matcher in proxy.ts so /api/editing is not rewritten or blocked.
- **Segment not-found without site or locale:** check that `[[...path]]/layout.tsx` calls `setCachedPageParams({ site, locale })` and `not-found.tsx` reads `getCachedPageParams()`.
- Check that both component maps include all components used in the layout; missing registration causes "component not found" in editor.
- Environment: editingSecret and API config must be set (in env); document in .env.example only. Do not log or commit secrets.
- **Symptom: Pages shows a German body but English labels and `<html lang="en">`** → the editing render takes `[locale]` from `route`, not `sc_lang` (measured 2026-10-02); see `content-sdk-app-router-dictionary-and-i18n` § 8.
- **New Design Library symptoms** (code read, nextjs 2.4.0 – 2.5.2 and content 2.4.0 – 2.4.1; not seen on a live editing host; each bullet names its first version):
  - **Server-component update fails with `Unauthorized`** → the Design Library server actions need a valid `x-sitecore-editing-secret` header, which only `/api/editing/render` sets. The POST did not pass through that route, or the secret is wrong. From nextjs 2.5.1, and in 2.4.2; nextjs 2.4.0, 2.4.1 and 2.5.0 do not check.
  - **Browser console warns `Component Library: event skipped - invalid origin`** → messages are accepted only from the parent frame and its origin; the page is framed by another origin. From content 2.4.1; content 2.4.0 accepted any origin.
  - **`DEBUG=content-sdk:editing` no longer shows the sent and expected secret** → it logs a fixed "invalid editing secret" line; compare the values in the environment settings. From nextjs 2.5.2; 2.4.x, 2.5.0 and 2.5.1 still log both values.
- **Design Library `library-low-code` mode / `atoms:*` events** (beta.atoms only) → `content-sdk-app-router-atoms`.

## Stop Conditions

- Stop if the fix would require changing CI, deployment, or SitecoreAI project settings; suggest the user do that and document the required env or config.
- Stop if the issue might be in Sitecore (layout, template) rather than the app; suggest checking layout and content in SitecoreAI.
- Do not recommend disabling security (e.g. skipping secret validation) without explicit user request and warning.

## References

- `content-sdk-app-router-editing-safe-rendering` skill and [Content SDK skills overview](https://github.com/Chris1415/sitecore-skills-pocs#skills-by-cluster) for preview and editing flow.
- [Official Content SDK docs](https://doc.sitecore.com/sai/en/developers/content-sdk/sitecore-content-sdk-for-sitecoreai.html).
