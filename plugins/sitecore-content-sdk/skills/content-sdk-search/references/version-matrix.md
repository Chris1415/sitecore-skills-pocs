# Version matrix: search rides on nextjs

You pin `@sitecore-content-sdk/search` by pinning `@sitecore-content-sdk/nextjs` (nextjs → react → search). Check with `npm ls @sitecore-content-sdk/search`. Docs gate features on the **Content SDK** version; npm shows the **search package** version. Both are right.

| `react` / `nextjs` | `search` | Adds |
|---|---|---|
| 1.3.0 | 0.1.0 | keyphrase, sort, paging |
| 1.4 / 1.5 | ^0.1.2 | — |
| 2.0.0 | ^0.2.0 | — |
| 2.1 / 2.2 | ^0.3.0 | CDP `sessionId` |
| 2.3.0 | ^0.4.0 | `locale`, `facet` |
| **2.4.0** | **^0.5.0** | `suggest()`, MLT (`seedItemId`, `seedItemUrl`) |
| 2.5.x (nextjs 2.5.2 / react 2.5.1) | ^0.5.0 | — (same `search` 0.5.0 files, same hooks; package diff, 2026-12-17) |

npm dist-tags on 2026-12-17: `latest` 0.5.0; `canary` 0.6.0-canary.20261217; `beta.atoms` 0.6.0-beta.atoms.20261217; `canary-hotfix` 0.5.1-canary-hotfix.20261208. The `beta.atoms` 0.6.0 tarball has the same `types/` and `dist/` as 0.5.0 (tarball diff, 2026-12-17), so it carries facets, suggest and MLT. On 2026-10-02 `beta.atoms` was 0.4.0 and behind `latest` (no facets, suggest or MLT): tags move, so run `npm view @sitecore-content-sdk/search dist-tags` and read the types before using a pre-release for search.

- `search` declares `engines.node >= 24`. Check the hosting Node major (Vercel project setting) before relying on it.
- The SYNC starter's component code uses none of facets, suggest, MLT or locale even where its lockfile allows them: that is non-adoption, not a version lock.
- `content-sdk-upgrade-assistant` does not diff the search API surface; read `packages/search/CHANGELOG.md` across an upgrade.
