# Layered image: use cases

What the component is good for, and what each use needs. Section 1 works with the model as the skill describes it. Section 2 lists extensions that were tried in the browser, with which of them were built. Read all of it as examples to think from, not as the full list of what a layered image may do.

## 1. Works with the model as it is

| Use case | How | Watch out |
|---|---|---|
| **Granular control** | Each layer is its own child item with its own image. Replace one layer's image and the rest of the picture stays. | A layer swapped by hand rarely matches the scene's light and perspective. Regenerate the layer from the same source picture so it fits, and update or clear the flat image. |
| **Scroll and pointer motion** | `Motion`, `Strength` and `Title position` on the placement. The scene pins while the visitor scrolls; near layers grow and leave, the far plate barely moves. | Portrait screens crop a 16:9 picture to its centre; keep the subject in the middle third. |
| **Cheap variants** | A second datasource whose layer rows point at the same media for the unchanged layers and at a new image for one layer. | Every file must share the canvas size and framing, or the layers no longer line up. |
| **Personalization and A/B tests per layer** | Sitecore personalization swaps the component's datasource. Point the variant at a scene from "cheap variants": the audience sees the same setting with one layer changed. | Personalization works on the datasource, not on a single row; the variant is a whole scene item even if only one image differs. |
| **A layer library** | Keep plates and cut-outs as media in one folder per setting. A scene is then an assembly: pick a plate, pick cut-outs, set their depths. | Only layers made for the same canvas and camera fit together. A freely assembled scene has no matching flat picture: leave `Fallback image` empty (it is optional) and give every layer image an alt, because the alts then name the picture. |

How to offer it: start from what changes and what stays. If one part of a picture changes often (season, product, person) and the rest stays, layers pay off. If the whole picture changes every time, a plain image is the better component.

## 2. Extensions that were probed

Each was tried on a live three-layer scene by adding CSS or script in the browser, at 1440x900 and 390x844 (2026-12-13). "Works" means the effect appeared and nothing else broke. Three were built afterwards as optional dropdowns (marked); the rest are not part of the component, so do not promise them as existing behaviour. Ordered from the smallest change to the largest.

| Extension | How it was done | Result | What a real build needs |
|---|---|---|---|
| **Depth-aware effects** | `filter` on the layer's `img`, selected by `data-depth` (blur and dimming on the far plate), plus a fog gradient as a pseudo-element between layers. A focus pull is the same blur multiplied by the progress property. | Works. A fixed filter is cheap. A blur that changes with scroll repaints every frame and was visibly slower; keep it to one layer or step it. | **Built since** as the placement option `Atmosphere` (None, Haze, Focus pull), with the focus pull stepped. |
| **Per-layer framing on small screens** | `object-position` on one layer's `img` inside a portrait media query. | Works, and it matters: a portrait phone shows about a quarter of a 16:9 picture's width, so a layer that lives at the sides (a gate, a frame) is cropped away completely. Moving that layer alone brings it back; the other layers keep their framing. | **Built since** as the row option `Small screens` (Centre, Left, Right). Moving a layer breaks its alignment with the plate, so it suits foreground layers. |
| **Content between layers** | Each layer given its own `z-index` step, and an element placed on a step between two layers. | Works visually: the element sits behind the subject and in front of the plate. A link there is not clickable, because the layers above cover it. | A slot with a depth of its own (fields on the datasource, or a placeholder), and `pointer-events: none` on the layers. Keep the text out of the layers' way or it becomes unreadable. |
| **Reveal on scroll** | `opacity` and the standalone `translate` property on the layer, computed from the progress property with `clamp()`. | Works. The motion script writes `transform` inline, so an added effect must use `translate`, `scale` or `opacity`, never `transform`. A layer that fades in shows as a ghost half-way; short fade windows look better than long ones. | **Built since** as the row option `Entrance` (None, Fade in, Fade out, Slide away). Under reduced motion every layer is fully visible. |
| **Interactive layers** | The layer drawn once to a canvas; a pointer position is mapped through the `object-fit: cover` geometry to an image pixel and its alpha decides hit or miss. A `drop-shadow` filter highlights the layer. | Works: hover and click register on the subject only, not on the transparent part of its layer. The canvas read needs the image from the same origin, which the image optimizer gives. | An optional link field on the layer row, and a real focusable link for keyboard and screen-reader users, because a pixel test has no keyboard equivalent. Touch has no hover. |
| **Per-language layers** | Not tried in the browser; checked on the model. | The layer's `Image` field is shared across languages, so one image serves every language. | A versioned image field. Do not switch `Shared` on a field that holds content: add a second, versioned field (for example `Localized image`) that wins when filled. |
| **Motion clips from the layers** | Not a page feature: the same layer files moved in a rendered clip (see a motion-clip tool) for social posts or talk intros. | Not tried. | Nothing in Sitecore; the layers are the source material. |

Frame times were measured in a headless browser and varied too much between runs to give numbers; judge performance on a real phone before shipping any of these.
