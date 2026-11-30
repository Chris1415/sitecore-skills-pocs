---
name: content-sdk-angular-field-usage-image-link-text
description: "Renders Sitecore fields in Angular templates with the structural directives scText, scRichText, scImage, scLink, scRouterLink. Use for title, body, image or link fields. Not Next.js components."
license: Apache-2.0
compatibility: "Requires @sitecore-content-sdk/angular 1.x (peer dependencies: @angular/core and @angular/ssr ^21.0.0, @ngx-translate/core ^17.0.0, zone.js ^0.15.0) in an Angular 21 head app. Edge context values for a SitecoreAI Edge endpoint."
metadata:
  author: Sitecore
  version: "0.1.0"
  upstream_repo: Sitecore/content-sdk
  upstream_commit: d354022e
  upstream_name: content-sdk-field-usage-image-link-text
  upstream_path: packages/create-content-sdk-app/src/templates/angular/.agents/skills/content-sdk-field-usage-image-link-text/SKILL.md
---

# Content SDK Field Usage: Text, RichText, Image, Link (Angular)

Fields are rendered with **structural directives**, applied to a host element you supply. There are no `<sc-text>`-style element components. Paths are relative to the head app.

## When to use

- Rendering Sitecore fields in an Angular template.
- The user mentions Text, RichText, Image or Link.

## How to perform

| Directive | Host | Usage |
|-----------|------|-------|
| `*scText` | any element | `<h1 *scText="fields().Title"></h1>`, HTML-encoded via `textContent` |
| `*scRichText` | any element | Rich HTML via `innerHTML`, with internal link interception |
| `*scImage` | `<img>` | Sets `src`, `alt` and dimensions from an `ImageField` |
| `*scLink` | `<a>` | Anchor from a `LinkField`; locale-aware |
| `*scRouterLink` | `<a>` | Sitecore link resolution over Angular `RouterLink`; locale-aware |

- Validate the field exists before rendering.
- In editing mode these directives emit the `<code class="scpm">` metadata markers Pages needs.
- `eslint.config.mjs` disables `@angular-eslint/template/elements-content` because these directives populate host element content at runtime.

## Hard rules

- Use the structural directives on a host element. Do not invent `<sc-text>`-style components.
- Never interpolate `field.value` directly. The directives emit the editing metadata markers Pages needs.
- **Security:** `scTextEncode="false"` assigns `innerHTML` and `*scRichText` intentionally bypasses strict sanitization. Use them only for content authored in the CMS, and rely on CSP.
- `*scLink` / `*scRouterLink` are locale-aware. Do not prepend the locale manually.

## Stop conditions

- Stop if bypassing the SDK directives for user-controlled HTML without sanitization.
- Stop if a change would remove editing metadata markers from an editable field.

## References

- [Content SDK for Angular docs](https://doc.sitecore.com/sai/en/developers/content-sdk/angular/10/sitecore-content-sdk-for-angular.html).
- [Upstream skill and docs](https://github.com/Sitecore/content-sdk/tree/dev/packages/create-content-sdk-app/src/templates/angular/.agents).
