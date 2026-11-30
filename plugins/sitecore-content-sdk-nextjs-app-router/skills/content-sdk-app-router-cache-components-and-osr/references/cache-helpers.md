# Adding a cache helper

Match `src/lib/cache/get-sitecore-page.ts`: `'use cache'` as the first statement, fetch through the single client, set the lifetime with `cacheLife('default')` (from `next/cache`; change the profile to tune it), compute the tags with `collectSitecorePageCacheTags` or `buildSitecoreDictionaryCacheTag` (`@sitecore-content-sdk/nextjs`), and call `cacheTag(tag)` for each. Keep `/api/revalidate` excluded from the proxy matcher.
