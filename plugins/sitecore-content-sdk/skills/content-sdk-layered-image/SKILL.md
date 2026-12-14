---
name: content-sdk-layered-image
description: "Models a layered image (one picture of depth layers that move on scroll) as a Sitecore component: layer rows as datasource children, depth by row order, sub-layers, pinned scroll, Pages editing. Use for a parallax or depth hero. Not flat images."
license: Apache-2.0
compatibility: "SitecoreAI Authoring GraphQL v1 and Experience Edge. Content SDK head app on Next.js App Router (measured on @sitecore-content-sdk/nextjs 2.x, React 19, 2026-12-14). The Sitecore model is router-neutral; the head-app reference is App Router."
metadata:
  author: Christian Hahn
  version: "0.8.0"
---

# Layered image component

A layered image is **one picture delivered as several images of the same canvas**: an opaque back plate and one or more transparent cut-outs in front of it. The head app stacks them and moves each by its depth while the visitor scrolls, so the picture seems to have space in it.

One image field cannot hold that. This skill is the model and the component that can, built so an editor keeps it up with plain field edits and by moving rows. Where the layer files come from (an image model, a designer, a photo retouch) is outside this skill: it starts at "the files exist".

Measured on one SitecoreAI tenant and one App Router head app: built, authored through the Marketer MCP, published and viewed live with two scenes of three layers each (2026-12-12); depth by row order, sub-layers and the two variants built and viewed on a deployed site (2026-12-14).

## When it is the right component

| Situation | Use |
|---|---|
| A hero or section opener where depth is the point, and someone can supply separate layer files | this component |
| One still image | an Image field; do not build this |
| The whole page is one scroll-driven scene | not this. That is a page design, and it does not survive as a reusable authored component |
| Many unrelated images in a row | a list component (`content-sdk-list-component`) |

Budget: **two to five layers**. Each layer is a full-canvas image download; three is the common case.

## What it is good for

Offer these when someone asks what a layered image can do; detail, limits and what each one needs: `references/use-cases.md`. For a wider catalogue (configurators, shop the look, seasonal and scheduled layers, chapters, a layer library), where each option would live in Sitecore, and the accessibility, performance and sharing guard rails: `references/ideas-and-options.md`.

They are examples, not a closed list. The model is small on purpose (ordered layers, sub-layers, a few dropdowns); when a brief asks for something that is not here, work out what would change per layer and what per placement, and propose it.

- **Granular control**: change one part of a picture (the figure, the sky, a product) without redoing the rest.
- **Scroll and pointer motion**: the pinned scene the visitor walks into, with the title in front of or behind the subject.
- **A from-to change on scroll**: day to night, weather, season, before and after, with sub-layers.
- **Cheap variants**: a second scene reuses most layers and changes one, for a season, a campaign or a market.
- **Personalization and A/B tests per layer**: an audience gets the variant scene; only one image differs.
- **A layer library**: plates and cut-outs kept as reusable media and assembled into scenes.
- **Explaining the picture**: the `Flat` and `Layers` variants show the original and its parts, for an article.

## The content model

It is a **list component** (see `content-sdk-list-component` for the four legs; all four apply here): the layers are children of the datasource, so an editor adds, removes and reorders them in place.

```
Layered image                (datasource template, the container)
  Fallback image   Image         optional: the whole picture as one flat file
  Title            Single-Line Text
  Text             Rich Text
  └─ Image layer             (child row template, 1..n, far to near in tree order)
       Image          Image         one layer, same canvas as every other layer
       Small screens  Droplist: Centre | Left | Right                 (optional)
       Entrance       Droplist: None | Fade in | Fade out | Slide away (optional)
       └─ Image layer        (optional sub-layer: what this layer turns into on scroll)

LayeredImage Parameters      (rendering parameters template, each a Droplist over option items)
  Motion           Both | Pointer | Scroll | None
  Strength         Subtle | Normal | Strong
  Title position   In front | Behind subject
  Atmosphere       None | Haze | Focus pull                    (optional)
  Mood             None | Warm dawn | Cold moonlight | Old photograph   (optional)
  Ambient          None | Drifting fog | Rain | Flickering light        (optional)
  Time shift       None | Day to night | Night to day          (optional, colour wash only)
```

Why each choice:

- **Rows are children, not a Multilist.** A layer belongs to one picture. A child row is added in one action in Pages and travels with the datasource.
- **Depth is the row's place in the list.** The first row is the farthest layer (travel factor 0.15), the last the nearest (1), the rest evenly between. An editor changes depth by moving a row. Earlier versions had a `Depth` dropdown on every row; it was dropped (2026-12-14) because a dropdown on the layer item was hard to manage in Pages, and order plus a depth value were two things to keep in step. Cost: two layers cannot share a depth, and the spacing is always even.
- **Give every row an explicit sort order** (`__Sortorder`, for example 100, 200, 300). Rows created without one arrive by name, not in the order they were authored (measured: three rows came back alphabetically and the picture stacked wrong). The branch's first row carries one; set it on every row you create by script or MCP.
- **Sub-layers carry a from-to change.** A layer row may hold layer rows: the row template's standard values list the row template itself as insert option. The **first** sub-layer is what its layer turns into on the pinned scroll: same depth, drawn right over its parent, fading in, far layers first. Moving a layer moves its other state with it. Only the first sub-layer is read; sub-layers count neither for depth nor for the picture's name. An earlier model paired neighbouring rows through a row dropdown, and the pairing broke when rows were reordered, so the tree now says it all.
- **`Time shift` only picks a colour wash.** The scene shifts whenever one layer has a sub-layer with an image; the placement option adds a dusk (`Day to night`) or dawn (`Night to day`) wash mid-way, or none.
- **The fallback image is its own field on the container, and it is optional.** Filled, it is shown alone while no layer has an image, and its alt names the picture. Empty, it is ignored: the layers' own alts name the picture, far to near. A scene assembled from a library of layers has no matching flat picture. It is not "layer 0", and the component does not swap to it under reduced motion: there the layers stand still, stacked.
- **Motion options are rendering parameters**, because they describe this placement, not the picture. The same datasource can sit still on one page and move on another.
- **Every option is a dropdown.** Each is a Droplist over its own folder of option items named after the choices (a field-less `Option` template, sort order set; see `content-sdk-create-component`); the default sits on standard values. A Droplist stores the option's **name**, so the value arrives as the plain word. Switching validated text to Droplists on a live model kept the stored words, delivered unchanged on preview and live (2026-12-13).
- **A new presentation choice is one more dropdown and one class.** The component turns the value into a class, the stylesheet does the rest, and an empty or unknown value adds no class, so rows written before the field existed render as before. Put a choice on the **row** when it is about one layer, on the **placement** when it is about how this page shows the picture, on the **container** when it belongs to the picture wherever it is placed.
- **Container template**: base templates `_HorizonDatasourceGrouping` and `_PublishingGroupingTemplate`, `__Masters` on its standard values = the row template, and the rendering's `Datasource Template` = a **branch** that ships one row (with a sort order). Without the branch a new datasource opens empty and the editor has nothing to click.
- **Datasource location** `page:/Data` unless the picture is shared across pages.

Build it with the Authoring GraphQL recipe in `content-sdk-create-component` and the list legs in `content-sdk-list-component`. Templates and the rendering are collection-scoped; Available Renderings and the placeholder's allowed controls are per site, so register the rendering in both for each site that uses it.

**Git-deployed CM trap:** a field removed from a template that was deployed from the CM repo is only gone once its serialized file is removed from the repo and deployed; a delete on the CM reports success and removes nothing.

## Delivery: one Integrated GraphQL query

Set this as the rendering's `ComponentQuery`. It returns the container fields, the rows and each row's first sub-layer in one call, and every value arrives as `jsonValue`, so each stays editable in Pages.

```graphql
query LayeredImageQuery($datasource: String!, $language: String!) {
  datasource: item(path: $datasource, language: $language) {
    fallbackImage: field(name: "Fallback image") { jsonValue }
    title: field(name: "Title") { jsonValue }
    text: field(name: "Text") { jsonValue }
    children(first: 8) {
      results {
        image: field(name: "Image") { jsonValue }
        smallscreens: field(name: "Small screens") { jsonValue }
        entrance: field(name: "Entrance") { jsonValue }
        children(first: 1) { results { image: field(name: "Image") { jsonValue } smallscreens: field(name: "Small screens") { jsonValue } entrance: field(name: "Entrance") { jsonValue } } }
      }
    }
  }
}
```

- **`first: 8` is the layer budget.** Rows beyond it never arrive; say so in the component.
- **Rows arrive in tree order, and that order is the depth.** The component does not sort them.
- A layer row without an image is skipped outside editing, together with its sub-layer, and shown as an empty, selectable tile in editing.

## Variants

Two Headless Variants beside `Default`, reading the same datasource, so they cannot drift from the scene:

- **`Flat`**: the flat image alone, as a plain figure.
- **`Layers`**: the layers taken apart. An exploded stack (CSS 3D, far plate at the back; pointing at it, tapping it or tabbing to it puts it together), then one tile per layer captioned "Layer n · farthest" or "· nearest". In Pages it shows the default editing view.

Placement options (Motion, Mood and the rest) do nothing on these two. Three traps:

- **A variant file has no default export.** The generated component map spreads the variant files into one entry, and the SDK falls back to `default` before `Default`, so a variant's default export would replace the scene on every placement.
- **Create an explicit `Default` variant item and sort it first.** Once a rendering has variant items, a placement without a variant resolves to the first one.
- **A raw placement stores the variant item's GUID** in the `FieldNames` parameter, not its name.

## The head app

Full code for the query mapper, the motion module, the client stack, the component, the variants and the CSS: `references/head-app.md`. The rules that matter:

1. **Pin, then move.** The section is a tall scroll track (about 150, 190 or 240 viewport heights for Subtle, Normal, Strong) and the stage inside it is `position: sticky`. Scroll progress `p` runs 0 to 1 over the pinned distance. A layer that only drifts while the section passes by is barely visible.
2. **Scale and lower by depth.** Per layer: `scale(1 + p × 0.45 × strength × depth)` and a downward shift of `p × 10% of stage height × strength × depth`. Pointer motion (at most 28 × 14 px for the nearest layer, fine pointers only) is an extra: touch devices have none.
3. **Transforms are a pure function of scroll and pointer position.** The baseline is one script that writes them in one `requestAnimationFrame`. Where the browser has scroll timelines the stylesheet drives the scroll part and the script keeps only the pointer (matched in Chromium; Firefox and Safari not confirmed). No scroll library, no state that can drift.
4. **Gate all of it on `prefers-reduced-motion: no-preference`**, in CSS as well as script. Without the gate the section is one still frame of normal height. Never put the pin outside the gate.
5. **Pin below a sticky site header**: the stage's `top` is the header height, its height the viewport minus that, and progress reads the same `top`.
6. **Overscan each layer** (about 6% on every side) so a moving layer never shows its cut edge.
7. **Listen for pointer moves on `window`.** The stack sits behind the copy and a scrim and never receives pointer events itself (measured).
8. **Server component outside, one small client component inside.** Keep pure helpers (`scrolls()`, `depthAt()`) in a plain module: a function exported from a `'use client'` file cannot be called from the server component.
9. **Image loading.** The back plate is the LCP image: preload it with high priority. The other layers load eagerly too. For a 16:9 canvas use `sizes="(orientation: portrait) 178vh, 100vw"`, or phones get a blurred file.
10. **Accessibility.** The stack is one image to assistive tech: `role="img"` labelled with the fallback image's alt, or without one with the layers' alts joined far to near; with no alt anywhere it carries no role.
11. **The sub-layer handover owns `opacity`.** The sub-layer fades in from `p = .15 + depth × .3` over `.22`, and its parent hides once it is whole. An `Entrance` on either of the two does not show while pinned. Still, unpinned or under reduced motion, the picture holds its leading layers.

### Optional extras

- **`Small screens` (row).** A portrait phone shows about a quarter of a 16:9 picture's width (measured at 390 px), so a layer at a side is cropped away. `Left` or `Right` sets that layer's `object-position` in a portrait media query. It suits foreground layers.
- **`Entrance` (row).** Fade in, fade out or slide away with the scroll progress, through `opacity` and `translate`, never `transform`. Keep the fade window short: a half-faded layer reads as a ghost.
- **`Atmosphere` (placement).** `Haze`: a fixed blur and dimming on the far layers, one paint. `Focus pull`: the far layers sharpen in three steps, not per frame.
- **`Mood` (placement).** A colour wash over the whole picture, one pseudo-element blended with `soft-light` or `color`. Not a `filter` on the stack: that creates a stacking context and traps the title.
- **`Ambient` (placement).** One self-running loop (fog, rain, flicker) with a pause button (WCAG 2.2.2), off under reduced motion, a flicker under three changes a second (WCAG 2.3.1).

Worked examples (a layer library, day against night, a personalized scene, a five-layer scene): `references/use-cases.md` § 3.

### Title behind the subject

`Title position = Behind subject` renders the title between the farthest layer and the nearer ones, so a foreground cut-out passes in front of the letters. Stacking order inside the stage: far layers 1, title 2, nearer layers 3, scrim 4, copy 5. The stack must not create its own stacking context. It needs at least two layers and a title; otherwise the title stays in front.

### Editing in Pages

Stacked layers cover each other, so only the top one could be clicked. **In editing mode render no moving stack.** In order:

1. **The assembled still picture**: plain images stacked far to near, no motion, not clickable, sized by the first layer's ratio. Tiles alone were not enough: the first author asked where the finished picture was (2026-12-13).
2. **One tile per layer** on a checkerboard, captioned "Layer n · farthest" or "· nearest" plus any row option. A sub-layer's tile sits under its layer's tile, set in, captioned "Layer n turns into this on scroll". Adding or moving a sub-layer happens in the content tree.
3. **The flat image as a separate figure below the list**, captioned as not a layer. In the list an author took it for one.

Captions are plain text, not field components. Not verified: selecting and editing a tile, a sub-layer tile in particular, in the real Pages canvas `[probe-gated]`.

## Authoring and upkeep

Through the Marketer MCP (see `sitecoreai-content-composition`): create the page, add the component, create further `Image layer` items under the datasource with a sort order each, set `Image` on each, set `Fallback image`, `Title` and `Text` on the container. A sub-layer is an `Image layer` created under a layer row. Measured: adding the component created the datasource but not the branch's default row. Rendering parameters are set on the component.

**Changing a picture is the editor's job and needs no developer.** The rules to hand over:

- **Same canvas for every file**: identical pixel size and framing for all layers, sub-layers and the flat image.
- **Replace one layer** by pointing that row's `Image` at a new file (measured: a full scene swap was three row updates and one container update).
- **Change depth by moving rows**, far first, near last.
- **Keep the flat image in step, or leave it empty.** A flat image that shows another scene is worse than none.
- **Format**: opaque plate as JPEG or WebP, cut-outs as PNG or WebP with alpha. Check that transparency survives the hosting platform's image optimizer (measured: 79% transparent pixels before and after). A client that gets a JPEG back has no alpha.
- **Back plate must be complete.** Where a cut-out moves, the plate behind it shows.

## Publishing

Publish in dependency order: templates and branch, option items, parameters template, rendering with its variant items, the site's Available Renderings and placeholder settings, the media, then the page with its `Data` children and their sub-layers. A page published before its rendering renders nothing and reports no error. A parent page marked "never publish" keeps every child off the delivery edge, whatever the publish job reports.

## Verification

- Edge: `fields.data.datasource.children.results` of the expected length in the expected order, sub-layers under `children.results` of their row, and each image URL answers 200.
- Browser, desktop and phone width: the stage is sticky, `p` runs 0 to 1, the last row ends larger and lower than the first; a sub-layer fades in over its layer.
- Reduced motion emulated: stage not sticky, no transforms, normal height, leading layers only.
- Editing: assembled picture, then the tiles with sub-layers under their layers, then the flat image apart.
- No console errors.

Verified 2026-12-14 in Chromium at desktop size on a deployed site: a day-to-night scene and a weather scene with sub-layers. Not verified: Firefox, Safari, and editing a sub-layer tile in Pages.

## Stop conditions

- **No separate layer files exist.** Do not fake depth by moving one flat image; build a plain image component.
- **The layers do not share one canvas.** Fix the files first. Per-layer offset and scale fields would move the problem onto the editor for good.
- **More than five layers are asked for.** Ask what the fifth adds; every layer is a full-canvas download.

## Related

- `content-sdk-list-component`: the four legs that make child rows editable in Pages.
- `content-sdk-create-component`: creating templates and the rendering through Authoring GraphQL.
- `content-sdk-variants-vs-siblings`: variant files and `FieldNames`.
- `content-sdk-app-router-editing-safe-rendering`: editing-mode rendering rules.
- `content-sdk-field-usage-image-link-text`: the Image field component.
- `sitecoreai-content-composition`: authoring the page through the Marketer MCP.
