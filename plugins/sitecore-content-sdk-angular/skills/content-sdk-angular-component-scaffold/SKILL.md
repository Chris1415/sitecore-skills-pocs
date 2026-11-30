---
name: content-sdk-angular-component-scaffold
description: "Creates a standalone Sitecore component under src/app/components/ in an Angular Content SDK app: input() signals, default export, field directives. Use when adding a component. Not Next.js."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-component-scaffold
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-component-scaffold/SKILL.md
---

# Content SDK Component Scaffold (Angular)

Create a new Sitecore-mapped component in an Angular head app. Paths are relative to the head app.

## When to use

- Adding a new Sitecore component from scratch.
- The user asks for the Angular component file structure or inputs.

## How to perform

Read first: `src/app/components/partial-design-dynamic-placeholder.component.ts` (the reference component).

1. Create a standalone component under `src/app/components/` (the path listed in `sitecore.cli.config.ts`). No `NgModule` feature pattern.
2. Declare `fields`, `params` and `rendering` with Angular `input()`.
3. Add `export default <ClassName>` alongside the named export. The generated map spreads the module (`{ ...ModuleImport }`), so both default and named variant exports are picked up.
4. Use selector prefix `app`, kebab-case (enforced by `eslint.config.mjs`). The class name must match the Sitecore rendering name.
5. Render fields with the structural directives `*scText` / `*scRichText` / `*scImage` / `*scLink`, not interpolation.
6. The map regenerates during `npm run dev` / `npm run build`. Run `npm run sitecore-tools:generate-map` if dev is not running.

`*.spec.ts` is excluded from map generation. The rendering name in Sitecore must match the exported class name.

## Hard rules

- Place components under `src/app/components/`; standalone only, no `NgModule`.
- Declare `fields`, `params` and `rendering` with `input()`.
- Add `export default <ClassName>` next to the named export.
- Selector prefix `app`, kebab-case; class name equals the Sitecore rendering name.
- Fields render through the `*sc*` directives, never by interpolating `field.value`.

## Stop conditions

- Stop if the component would fetch Sitecore layout itself instead of receiving it through the placeholder.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
