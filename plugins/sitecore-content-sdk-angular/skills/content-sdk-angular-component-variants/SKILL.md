---
name: content-sdk-angular-component-variants
description: "Variants of one component type in an Angular Content SDK app via module exports and rendering.params, then map regeneration. Use for variants or several presentations of one component. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-component-variants
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-component-variants/SKILL.md
---

# Content SDK Component Variants (Angular)

One component type with several presentations, in an Angular head app. Paths are relative to the head app.

## When to use

- One component type with multiple presentations or SXA variants.

## How to perform

Read first: `.sitecore/component-map.ts`.

- Export the default variant as the module default and each named variant as a named export from the same file. The generated map spreads the module (`{ ...Module }`), so default and named exports are all registered.
- Follow existing patterns in `src/app/components/`.
- Regenerate the map after changes: `npm run sitecore-tools:generate-map` (or leave `npm run dev` running).
- Variant selection comes from `rendering.params`. Read it with `computed()` rather than branching in the template.

## Hard rules

- Default variant: module default export. Other variants: named exports from the same file.
- Regenerate the map after every change.
- Select the variant from `rendering.params` via `computed()`.

## Stop conditions

- Stop if a variant rename would break published layout without a Sitecore update.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
