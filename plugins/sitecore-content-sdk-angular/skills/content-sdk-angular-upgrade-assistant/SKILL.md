---
name: content-sdk-angular-upgrade-assistant
description: "Upgrades @sitecore-content-sdk/angular, the CLI and Angular packages: changelog first, ng update, regenerate artifacts, SSR smoke test. Use when bumping versions. Not first-time setup, not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-upgrade-assistant
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-upgrade-assistant/SKILL.md
---

# Content SDK Upgrade Assistant (Angular)

Upgrading `@sitecore-content-sdk/*` and Angular packages in an Angular head app. Paths are relative to the head app.

## When to use

- Bumping `@sitecore-content-sdk/angular`, `@sitecore-content-sdk/cli` or Angular versions.
- Migrating from an older SDK.

## How to perform

Read first: `package.json`.

1. Check the Content SDK CHANGELOG and upgrade guides before changing versions.
2. Bump `@sitecore-content-sdk/angular` and `@sitecore-content-sdk/cli` as a set with the Angular major.
3. Use `ng update` for Angular packages so schematics run.
4. Regenerate artifacts: `npm run gen:env:dev`, `npm run sitecore-tools:generate-map`, `npm run sitecore-tools:build`.
5. Verify with `npm run build` (it also type-checks; there is no separate `type-check` script), `npm run lint`, and an SSR smoke test (`npm start`) covering both a full page load and a client-side navigation, since the two take different loader paths.
6. Re-check the loader API surface: `LoaderFn`, `LoaderContext`, `loaderResolver`, `createLoaderDataServiceMiddleware`.

Config files to review after an upgrade: `sitecore.config.ts`, `sitecore.cli.config.ts`, `angular.json` (builder, `outputMode: "server"`, SSR entry `src/server.ts`, `fileReplacements`, `allowedCommonJsDependencies`) and `tsconfig.json`.

## Hard rules

- `@sitecore-content-sdk/angular` and `@sitecore-content-sdk/cli` move together with the Angular major.
- Use `ng update` for Angular packages.
- Never edit `node_modules/`, `dist/` or `.angular/`. Generated files (`.sitecore/*`, `src/environments/environment.{dev,prod}.ts`) are regenerated, not hand-edited.

## Stop conditions

- Stop if the upgrade requires undocumented breaking env or config changes without user confirmation.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
