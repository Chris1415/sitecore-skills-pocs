---
name: content-sdk-angular-component-registration
description: "Registers components in .sitecore/component-map.ts and the SITECORE_COMPONENT_MAP token in an Angular Content SDK app. Use when a component shows as missing or the map changes. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-component-registration
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-component-registration/SKILL.md
---

# Content SDK Component Registration (Angular)

Components are registered in a generated component map, provided through the `SITECORE_COMPONENT_MAP` injection token. Paths are relative to the head app.

## When to use

- A component renders as "missing component" in the layout or the editor.
- The task touches the component map or `componentMap.paths`.

## How to perform

Read first: `.sitecore/component-map.ts`, `sitecore.cli.config.ts`.

- **Where:** `.sitecore/component-map.ts`, a `Map<string, AngularContentSdkComponent>` keyed by Sitecore rendering name. It always contains the built-in `['Form', ScFormComponent]` entry.
- **Generated from:** `src/app/components/`, the paths listed in `sitecore.cli.config.ts` under `componentMap.paths` (`exclude: ['**/*.spec.ts']`). The generator scans for `@Component(` decorators. Run `npm run sitecore-tools:generate-map`; `npm run dev` watches and regenerates automatically.
- **Wired via:** `{ provide: SITECORE_COMPONENT_MAP, useValue: componentMap }` in `src/app/app.config.ts`, and imported directly in `src/server.ts` for `createEditingConfigMiddleware`.
- **Unmapped renderings** fall back to `ScMissingComponentComponent` (the "missing component" symptom); hidden renderings to `ScHiddenRenderingComponent`.

## Hard rules

- Every layout component must appear in `.sitecore/component-map.ts`, keyed by its Sitecore rendering name.
- Prefer regeneration (`npm run sitecore-tools:generate-map`) over hand-editing. Do not edit the file by hand unless the generator genuinely cannot express the case.
- The built-in `['Form', ScFormComponent]` entry is emitted by the generator. Do not remove it.
- Components need a default export for the `{ ...Module }` spread to resolve.

## Stop conditions

- Stop if renaming map entries would break published layout without a matching Sitecore-side update.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
