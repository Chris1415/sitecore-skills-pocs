# Adding a cache helper

Match `src/lib/cache/get-sitecore-page.ts`: `'use cache'` as the first statement, fetch through the single client, set the lifetime with `cacheLife('default')` (from `next/cache`; change the profile to tune it), compute the tags with `collectSitecorePageCacheTags` or `buildSitecoreDictionaryCacheTag` (`@sitecore-content-sdk/nextjs`), and call `cacheTag(tag)` for each. Keep `/api/revalidate` excluded from the proxy matcher.

## Tagging an extra GraphQL read (2.5.x)

From 2.5.x the package root also exports `buildSitecoreItemCacheTag({ itemId, locale })` (code read, nextjs 2.5.2: marked `@public`, params are item id and locale only, no version). Use it in a helper that reads extra Sitecore data over GraphQL (navigation, a linked item), so that a publish of that item revalidates the entry. It lowercases the id, strips braces and turns a 32-hex GUID into the hyphenated form the webhook side builds; a hand-written `sc:item:` string can miss that. On 2.4.x the package root does not export it (checked on 2.4.0): there the tag string is written by hand in the shape of SKILL.md § 4. The route builder and the webhook body parsers are `@internal` on both lines.
