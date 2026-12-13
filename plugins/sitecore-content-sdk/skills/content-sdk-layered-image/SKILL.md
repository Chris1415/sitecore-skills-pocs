---
name: content-sdk-layered-image
description: "Models a layered image (one picture of depth layers that move on scroll) as a Sitecore component: layer rows as datasource children, depth step, motion options, pinned scroll scene, Pages editing. Use for a parallax or depth hero. Not flat images."
license: Apache-2.0
compatibility: "SitecoreAI Authoring GraphQL v1 and Experience Edge. Content SDK head app on Next.js App Router (measured on @sitecore-content-sdk/nextjs 2.x, React 19, 2026-12-12). The Sitecore model is router-neutral; the head-app reference is App Router."
metadata:
  author: Christian Hahn
  version: "0.7.0"
---

# Layered image component

A layered image is **one picture delivered as several images of the same canvas**: an opaque back plate and one or more transparent cut-outs in front of it. The head app stacks them and moves each by its depth while the visitor scrolls, so the picture seems to have space in it.

One image field cannot hold that. This skill is the model and the component that can, built so an editor keeps it up with plain field edits. Where the layer files come from (an image model, a designer, a photo retouch) is outside this skill: it starts at "the files exist".

Measured 2026-12-12 on one SitecoreAI tenant and one App Router head app: built, authored through the Marketer MCP, published and viewed live with two scenes of three layers each.

## When it is the right component

| Situation | Use |
|---|---|
| A hero or section opener where depth is the point, and someone can supply separate layer files | this component |
| One still image | an Image field; do not build this |
| The whole page is one scroll-driven scene | not this. That is a page design, and it does not survive as a reusable authored component |
| Many unrelated images in a row | a list component (`content-sdk-list-component`) |

Budget: **two to five layers**. Each layer is a full-canvas image download; three is the common case.

## What it is good for

Offer these when someone asks what a layered image can do; detail, limits and what each one needs: `references/use-cases.md`. For a wider catalogue (configurators, shop the look, before and after, seasonal and scheduled layers, chapters, a layer library), where each option would live in Sitecore, and the accessibility, performance and sharing guard rails: `references/ideas-and-options.md`.

They are examples, not a closed list. The model is small on purpose (layers, a depth, a few dropdowns); when a brief asks for something that is not here, work out what would change per layer and what per placement, and propose it.

- **Granular control**: change one part of a picture (the figure, the sky, a product) without redoing the rest.
- **Scroll and pointer motion**: the pinned scene the visitor walks into, with the title in front of or behind the subject.
- **Cheap variants**: a second scene reuses most layers and changes one, for a season, a campaign or a market.
- **Personalization and A/B tests per layer**: an audience gets the variant scene; only one image differs.
- **A layer library**: plates and cut-outs kept as reusable media and assembled into scenes, for example one setting with a line of products.

## The content model

It is a **list component** (see `content-sdk-list-component` for the four legs; all four apply here): the layers are children of the datasource, so an editor adds, removes and reorders them in place.

```
Layered image                (datasource template, the container)
  Fallback image   Image         optional: the whole picture as one flat file
  Title            Single-Line Text
  Text             Rich Text
  └─ Image layer             (child row template, 1..n)
       Image       Image         one layer, same canvas as every other layer
       Depth          Droplist over eight option items: 1 (farthest) to 8 (nearest)
       Small screens  Droplist: Centre | Left | Right        (optional)
       Entrance       Droplist: None | Fade in | Fade out | Slide away   (optional)

LayeredImage Parameters      (rendering parameters template, each a Droplist over option items)
  Motion           Both | Pointer | Scroll | None
  Strength         Subtle | Normal | Strong
  Title position   In front | Behind subject
  Atmosphere       None | Haze | Focus pull                  (optional)
```

Why each choice:

- **Rows are children, not a Multilist.** A layer belongs to one picture. A child row is added in one action in Pages and travels with the datasource.
- **Depth is a step from 1 to 8, picked from a dropdown.** 1 is the farthest layer, 8 the nearest; the code maps a step evenly onto a travel factor (0.15 for 1 up to 1 for 8). Eight steps because the row budget is eight, so every layer can have its own depth. Make the field a `Droplist` whose `Source` is a folder of eight option items named `1` to `8` (a small field-less `Option` template, sort order set; see `content-sdk-create-component` for the option-items pattern). A Droplist stores the option's **name**, so the delivered `jsonValue.value` is the step as a string. Put "1 is the farthest layer, 8 the nearest" in the field's short description.
- **Not a free number, and not free text.** A free number lets an author type a value out of range and lets two scenes on one site move differently for no reason. The first version was a Single-Line Text validated as `^(Far|Mid|Near)$`: a typo such as `near` was typed first and refused afterwards. Three words in a dropdown fixed the typo but made every layer beyond the third share a depth, so the first author asked for numbers (2026-12-13).
- **Changing the depth scale on a live model: keep the old values readable.** Switching the field type and the option list kept the existing rows' stored values, and they kept arriving on preview and live. So the mapping code accepts the old words beside the new steps, the head app is deployed first, and only then are the rows moved to the new values and published. Publishing the new values before the deploy would give every layer the fallback depth and break the stacking order.
- **The fallback image is its own field on the container, and it is optional.** Filled, it is shown alone while no layer has an image, and its alt names the picture. Empty, it is ignored: the layers render as usual and their own alts name the picture, far to near. It must be optional because a scene assembled from a library of layers has no matching flat picture (decided 2026-12-13). It is not "layer 0", and the component does not swap to it under reduced motion: there the layers stand still, stacked.
- **Motion options are rendering parameters**, because they describe this placement, not the picture. The same datasource can sit still on one page and move on another.
- **Every option is a dropdown.** `Motion`, `Strength` and `Title position` are Droplists, each over its own folder of option items named after the choices; the default sits on the parameter template's standard values. A Droplist stores the option's name, so the parameter arrives as the plain word. They started as validated text and were switched on a live model without touching the component: the placed component kept its stored words and delivered the same values on preview and live before and after (2026-12-13).
- **Optional extras are more dropdowns, and each is one class.** `Small screens` and `Entrance` on the row and `Atmosphere` on the placement were added after browser probes (`references/use-cases.md`). The pattern is the point, more than these three: a new presentation choice is a Droplist whose value the component turns into one class, the stylesheet does the rest, and an empty or unknown value adds no class, so rows written before the field existed render as before. Put a choice on the **row** when it is about one layer, on the **placement** when it is about how this page shows the picture, on the **container** when it belongs to the picture wherever it is placed. Treat the three as examples; a brand may need others (a tint, a mask, a different entrance) or none.
- **Container template**: base templates `_HorizonDatasourceGrouping` and `_PublishingGroupingTemplate`, `__Masters` on its standard values = the row template, and the rendering's `Datasource Template` = a **branch** that ships one row (depth `Far`). Without the branch a new datasource opens empty and the editor has nothing to click.
- **Datasource location** `page:/Data` unless the picture is shared across pages.

Build it with the Authoring GraphQL recipe in `content-sdk-create-component` and the list legs in `content-sdk-list-component`. Templates and the rendering are collection-scoped; Available Renderings and the placeholder's allowed controls are per site, so register the rendering in both for each site that uses it.

## Delivery: one Integrated GraphQL query

Set this as the rendering's `ComponentQuery`. It returns the container fields and the rows in one call, and every value arrives as `jsonValue`, so each stays editable in Pages.

```graphql
query LayeredImageQuery($datasource: String!, $language: String!) {
  datasource: item(path: $datasource, language: $language) {
    fallbackImage: field(name: "Fallback image") { jsonValue }
    title: field(name: "Title") { jsonValue }
    text: field(name: "Text") { jsonValue }
    children(first: 8) {
      results {
        image: field(name: "Image") { jsonValue }
        depth: field(name: "Depth") { jsonValue }
        smallScreens: field(name: "Small screens") { jsonValue }
        entrance: field(name: "Entrance") { jsonValue }
      }
    }
  }
}
```

- **`first: 8` is the layer budget.** Rows beyond it never arrive; say so in the component.
- **Sort the rows by depth in the component, far to near.** Rows created without a sort order arrive by name, not in the order they were authored (measured: three rows came back alphabetically and the picture stacked wrong). Depth is the stacking order anyway, so sorting by it removes the editor's need to care about tree order.
- A layer row without an image is skipped outside editing and shown as an empty, selectable tile in editing.

## The head app

Full code for the query mapper, the motion module, the client stack, the component and the CSS: `references/head-app.md`. The rules that matter:

1. **Pin, then move.** The section is a tall scroll track (about 150, 190 or 240 viewport heights for Subtle, Normal, Strong) and the stage inside it is `position: sticky`. Scroll progress `p` runs 0 to 1 over the pinned distance. A layer that only drifts while the section passes by is barely visible; a pinned stage gives the motion a whole screen of scroll to play in.
2. **Scale and lower by depth.** Per layer: `scale(1 + p × 0.45 × strength × depth)` and a downward shift of `p × 10% of stage height × strength × depth`. The far plate nearly holds still, the near cut-out grows towards the visitor. Pointer motion (at most 28 × 14 px for the nearest layer, fine pointers only) is an extra, never the main effect: touch devices have none.
3. **Transforms are a pure function of scroll and pointer position.** The baseline is one script that writes them in one `requestAnimationFrame`. Where the browser has scroll timelines (`@supports (animation-timeline: view())`) the stylesheet can drive the scroll part itself and the script keeps only the pointer: `references/head-app.md` § Native scroll timelines (matched the script's numbers in Chromium; Firefox and Safari not confirmed). No scroll library, no state that can drift.
4. **Gate all of it on `prefers-reduced-motion: no-preference`**, in CSS as well as script. Without the gate the section is one still frame of normal height. Never put the pin outside the gate: a reduced-motion visitor would scroll through an empty tall section.
5. **Pin below a sticky site header**, not under it: the stage's `top` is the header height and its height is the viewport minus that. Read the same `top` in the progress calculation, or progress starts early.
6. **Overscan each layer** (about 6% on every side) so a moving layer never shows its cut edge.
7. **Listen for pointer moves on `window`.** The stack sits behind the copy and a scrim and never receives pointer events itself (measured: a listener on the stack never fired).
8. **Server component outside, one small client component inside.** Only the stack that attaches the listeners is a client component. Keep pure helpers (`scrolls()`, travel maths) in a plain module: a function exported from a `'use client'` file cannot be called from the server component.
9. **Image loading.** The back plate is the LCP image: preload it with high priority. The other layers load eagerly too (a late cut-out pops in over a visible plate). On a portrait screen a landscape canvas is cropped by `object-fit: cover`, so the image is wider than the viewport: use `sizes="(orientation: portrait) 178vh, 100vw"` for a 16:9 canvas, or phones get a blurred file.
10. **Accessibility.** The stack is one image to assistive tech: `role="img"` labelled with the fallback image's alt, or without a fallback with the layers' own alts joined far to near; with no alt anywhere it carries no role. Give every layer image an alt in the Media Library for that reason.

### Optional extras

- **`Small screens` (row).** A portrait phone shows about a quarter of a 16:9 picture's width (measured at 390 px), so a layer that lives at a side, such as a gate or a frame, is cropped away completely. `Left` or `Right` sets that layer's `object-position` inside a portrait media query and brings it back; the other layers keep their framing. Moving a layer breaks its alignment with the plate, so it suits foreground layers.
- **`Entrance` (row).** A layer fades in, fades out or slides away with the scroll progress. The motion script writes `transform` inline, so an added effect uses `opacity`, `translate` or `scale`, never `transform`. Keep the fade window short: a half-faded layer reads as a ghost. Scope the rules to the pinned track inside the reduced-motion gate, so every layer is fully visible when nothing moves.
- **`Atmosphere` (placement).** `Haze` puts a fixed soft blur and dimming on the far layers: one paint, cheap. `Focus pull` sharpens the far layers as the visitor scrolls in; step the blur (three steps here) instead of following the scroll, because a blur that changes every frame repaints every frame.

- **`Mood` (placement).** A colour wash over the whole picture (for example Warm dawn, Cold moonlight, Old photograph): one pseudo-element above the layers and under the scrim and copy, blended with `soft-light` or `color`. It changes a scene without new images. Not a `filter` on the stack: that creates a stacking context and the title can no longer sit between layers.
- **`Ambient` (placement).** One loop that runs by itself (for example Drifting fog, Rain, Flickering light): one element, one keyframe animation on `transform`, `background-position` or `opacity`. A loop that starts on its own and runs over five seconds needs a pause control (WCAG 2.2.2), so it ships with a small client button; it is off under reduced motion, and a flicker stays under three changes a second (WCAG 2.3.1).

Worked examples of a layer library, day against night, a personalized scene and a five-layer scene: `references/use-cases.md` § 3.

### Title behind the subject

`Title position = Behind subject` renders the title between the far layers and the nearer ones, so a foreground cut-out passes in front of the letters. Stacking order inside the stage: far layers 1, title 2, nearer layers 3, scrim 4, copy 5. The stack must not create its own stacking context, or the title cannot sit between its children. It needs at least two layers and a title; otherwise fall back to the title in front.

### Editing in Pages

Stacked layers cover each other, so only the top one could be clicked. **In editing mode render no moving stack**: lay every layer and the flat image out side by side as tiles on a checkerboard, each with a caption ("Layer 2 · depth 4", "Flat image · optional"). The depth in the caption is plain text, not a `Text` field component: an inline text chrome would let an author type past the dropdown, and the value is picked in the field panel of the layer item. **Above the tiles show the layers assembled as one still picture**, so the author sees what the parts add up to: plain images stacked far to near, no motion, not clickable (`pointer-events: none`), sized by the first layer's own ratio. Tiles alone were not enough: the first author to open the component asked where the finished picture was (2026-12-13). Measured through the editing render endpoint while the depth was still an inline text: nine field chromes, each bound to its own item (three Image, three Depth, Fallback image, Title, Text); the three Depth chromes go away with the plain caption (not measured again). Selecting a layer in the real Pages canvas has not been confirmed by hand yet `[probe-gated]`: open the page in Pages, click a tile, replace its image.

## Authoring and upkeep

Through the Marketer MCP (see `sitecoreai-content-composition`): create the page, add the component (the branch creates the datasource with one row), create further `Image layer` items under the datasource, set `Image` and `Depth` on each, set `Fallback image`, `Title` and `Text` on the container. All of it worked as plain item and field writes; rendering parameters are set on the component.

**Changing a picture is the editor's job and needs no developer.** The rules to hand over:

- **Same canvas for every file**: identical pixel size and framing for all layers and the flat image. A layer exported at another size or crop no longer lines up.
- **Replace one layer** by uploading the new file and pointing that row's `Image` at it (measured: a full scene swap was three row updates and one container update).
- **Keep the flat image in step, or leave it empty.** If a layer changes what the picture shows, upload a new flat image too or clear the field: a flat image that shows another scene is worse than none.
- **Format**: opaque plate as JPEG or WebP, cut-outs as PNG or WebP with alpha. Check that transparency survives the image optimizer of the hosting platform (measured: 79% transparent pixels before and after). A client that gets a JPEG back has no alpha.
- **Back plate must be complete.** Where a cut-out moves, the plate behind it shows. A plate with a hole where the subject was looks broken at the first scroll.

## Publishing

Publish in dependency order: templates and branch, parameters template, rendering, the site's Available Renderings and placeholder settings, the media, then the page with its `Data` children. A page published before its rendering renders nothing and reports no error. A parent page marked "never publish" keeps every child off the delivery edge, whatever the publish job reports.

## Verification

- Edge: the page's layout holds the component with `fields.data.datasource.children.results` of the expected length, and each layer image URL answers 200.
- Browser, desktop and phone width: the stage is sticky while its track scrolls, `p` runs 0 to 1, the nearest layer ends larger and lower than the far plate.
- Reduced motion emulated: stage not sticky, no transforms, normal height.
- Editing: the assembled still picture on top, then one tile per layer plus the flat image, each tile selectable.
- No console errors, and the HTML of the published page holds one layer element per row.

## Stop conditions

- **No separate layer files exist.** Do not fake depth by moving one flat image; build a plain image component.
- **The layers do not share one canvas.** Fix the files first. Per-layer offset and scale fields would move the problem onto the editor for good.
- **More than five layers are asked for.** Ask what the fifth adds; every layer is a full-canvas download.

## Related

- `content-sdk-list-component`: the four legs that make child rows editable in Pages.
- `content-sdk-create-component`: creating templates and the rendering through Authoring GraphQL.
- `content-sdk-app-router-editing-safe-rendering`: editing-mode rendering rules.
- `content-sdk-field-usage-image-link-text`: the Image field component.
- `sitecoreai-content-composition`: authoring the page through the Marketer MCP.
