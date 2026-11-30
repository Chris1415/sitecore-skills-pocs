# Sitecore Content SDK - Angular

Skills for Content SDK head apps built with Angular (standalone components, signals, Angular SSR, an Express server). Ported from the official Angular template skills in [Sitecore/content-sdk](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents) (Apache-2.0, branch `dev` at commit `d354022e`, 2026-11-27).

The upstream skills are short stubs that link into the template's layered `AGENTS-*.md` docs. Here each skill folds the sections it needs into its own body, so it works without those docs. The facts are upstream's; nothing was added. Skill names use `content-sdk-angular-<topic>` where upstream uses `content-sdk-<topic>`, and each skill records its `upstream_name` and `upstream_path`.

Measured against `@sitecore-content-sdk/angular` 1.1.0 (peer dependencies: Angular 21, `@ngx-translate/core` 17, `zone.js` 0.15). Not for Next.js: do not install it next to a Next.js router plugin.

Install with the core plugin:

```text
/plugin install sitecore-content-sdk-angular@sitecore-skills-pocs
/plugin install sitecore-content-sdk@sitecore-skills-pocs
```

Known upstream inconsistency, kept as upstream states it: the Angular docs run multisite before bot tracking in the Express chain, while the Next.js templates run BotTracking before Multisite.
