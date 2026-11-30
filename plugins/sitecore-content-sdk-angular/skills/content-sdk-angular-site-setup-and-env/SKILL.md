---
name: content-sdk-angular-site-setup-and-env
description: "Configuration of an Angular Content SDK app: sitecore.config.ts defineConfig, CSDK_PUBLIC_ browser vs server env, generated environment files. Use when configuring or adding env vars. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-site-setup-and-env
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-site-setup-and-env/SKILL.md
---

# Content SDK Site Setup and Env (Angular)

Configuration and environment variables of an Angular head app. Paths are relative to the head app.

## When to use

- Configuring the site, API or environment variables.
- Adding a new environment variable.

## How to perform

Read first: `sitecore.config.ts`, `.env.example`, `generate-environment.ts` (in the app scripts folder).

- **`sitecore.config.ts`:** `defineConfig({}, environment)` from `@sitecore-content-sdk/angular/config`. It merges explicit overrides (**first argument**, shipped as an empty `{}`), the browser-safe `CSDK_PUBLIC_*` values from `src/environments/environment.ts` (second argument) and `process.env` on the server. This file is the only place Sitecore configuration changes. Structural settings go in the first argument: `angular.locales`, `angular.loadersCache`, `angular.linkPrefetch`, `multisite`, `redirects`, `personalize`. Endpoints, keys and secrets stay in env. The exported `scConfig` the rest of the app imports is the **resolved, read-only** result.
- **Browser env:** `generate-environment.ts` (in the app scripts folder) reads `.env`, `.env.local` and `.env.dev` / `.env.prod` and writes **only `CSDK_PUBLIC_*` keys** into `src/environments/environment.dev.ts` / `environment.prod.ts`. `angular.json` swaps `environment.ts` for the right one per configuration. `process.env` does not exist in the browser; the generation step is the workaround.
- **Server env:** `src/load-env.ts` (dotenv) is the first import in `src/server.ts` and `src/main.server.ts`. Secrets such as `SITECORE_EDITING_SECRET`, `SITECORE_REVALIDATE_SECRET`, `SITECORE_EDGE_CONTEXT_ID` and `SITECORE_API_KEY` stay in `process.env`.
- **Other config files:**
  - `sitecore.cli.config.ts`: `defineCliConfig({ config, build: { commands: [generateMetadata(), generateSites()] }, componentMap: { paths: ['src/app/components'], exclude: ['**/*.spec.ts'] } })`. Node/build-time only.
  - `angular.json`: `@angular/build:application` builder, `outputMode: "server"`, SSR entry `src/server.ts`, environment `fileReplacements` per configuration, `allowedCommonJsDependencies`.
  - `tsconfig.json`: path aliases `client/*`, `components/*`, `lib/*`, `.sitecore/*`.
- **Add a variable:** decide if it is browser-safe. Browser-safe: name it `CSDK_PUBLIC_*`. Server-only: read it from `process.env` in `src/server.ts` or `sitecore.config.ts`. Either way, document it in `.env.example` with a placeholder.
- **Regenerate env files:** `npm run gen:env:dev` / `npm run gen:env:prod`.

## Hard rules

- Browser-safe values are named `CSDK_PUBLIC_*`. Only those are copied into `environment.{dev,prod}.ts`.
- Server secrets stay in `process.env`. Never give them a `CSDK_PUBLIC_` name.
- Do not read `process.env` from `src/app/**`.
- Non-secret structural settings go in the first argument of `defineConfig`. Endpoints, keys and secrets come from env via the second argument and `process.env`, never as literals.
- `scConfig.*` is read-only. Change configuration by editing `sitecore.config.ts`, never by assigning to `scConfig` at runtime, and do not duplicate a value at a call site.
- Document every new variable in `.env.example` with a placeholder. Never commit `.env`. If editing `.env` for local dev, add only the variable name and tell the user to set the value.
- Never hand-edit the generated `environment.dev.ts` / `environment.prod.ts`.

## Stop conditions

- Stop if asked to commit secrets, hardcode API keys, or expose a server secret through a `CSDK_PUBLIC_` variable.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
