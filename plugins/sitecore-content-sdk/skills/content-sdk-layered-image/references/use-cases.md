# Layered image: use cases

What the component is good for, and what each use needs. Section 1 works with the model as the skill describes it. Section 2 lists extensions that were tried in the browser, with which of them were built. Read all of it as examples to think from, not as the full list of what a layered image may do.

## 1. Works with the model as it is

| Use case | How | Watch out |
|---|---|---|
| **Granular control** | Each layer is its own child item with its own image. Replace one layer's image and the rest of the picture stays. | A layer swapped by hand rarely matches the scene's light and perspective. Regenerate the layer from the same source picture so it fits, and update or clear the flat image. |
| **Scroll and pointer motion** | `Motion`, `Strength` and `Title position` on the placement. The scene pins while the visitor scrolls; near layers grow and leave, the far plate barely moves. | Portrait screens crop a 16:9 picture to its centre; keep the subject in the middle third. |
| **A from-to change on scroll** | A sub-layer under a layer row: the layer turns into it on the pinned scroll, far layers first. Day to night, weather, season, before and after. `Time shift` adds a dusk or dawn wash mid-way. | Each sub-layer must share its layer's canvas and outline, or the handover shows double edges. Only the first sub-layer of a row is read. Under reduced motion the visitor sees the leading layers only, so they must tell the story alone. |
| **Explaining the picture** | The `Flat` and `Layers` variants of the same datasource: the original picture, then its layers apart, for an article. | Placement options do nothing on these two. |
| **Cheap variants** | A second datasource whose layer rows point at the same media for the unchanged layers and at a new image for one layer. | Every file must share the canvas size and framing, or the layers no longer line up. |
| **Personalization and A/B tests per layer** | Sitecore personalization swaps the component's datasource. Point the variant at a scene from "cheap variants": the audience sees the same setting with one layer changed. | Personalization works on the datasource, not on a single row; the variant is a whole scene item even if only one image differs. |
| **A layer library** | Keep plates and cut-outs as media in one folder per setting. A scene is then an assembly: pick a plate, pick cut-outs, put the rows in order far to near. | Only layers made for the same canvas and camera fit together. A freely assembled scene has no matching flat picture: leave `Fallback image` empty (it is optional) and give every layer image an alt, because the alts then name the picture. |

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

| **Colour mood** | One pseudo-element over the layers with a flat colour or gradient and `mix-blend-mode`. | Works: three moods read as clearly different pictures and the title and copy keep their colour. | **Built since** as the placement option `Mood`. |
| **Self-running loops** | One extra element per scene with a keyframe loop: a blurred gradient band that drifts (fog), a striped background that moves (rain), a warm glow whose opacity steps (flicker). | Works in the browser. Fog is hard to see on a scene that is already foggy. | **Built since** as the placement option `Ambient`, with a pause button and off under reduced motion. It has no position in the picture: a lamp that flickers in place would need an authored point. |
| **Scroll motion without a script** | A view timeline on the tall track (`animation-range: contain`), animating the progress property and each layer's `scale` and `translate`. | Works for the pinned scene: progress and layer transforms matched the script at every position tried, desktop and phone size. Chromium only. | **Built since** as a path behind `@supports`, the script as fallback. Pointer motion stays a script. |

Frame times were measured in a headless browser and varied too much between runs to give numbers; judge performance on a real phone before shipping any of these.

## 3. Worked examples

Built on one demo site (2026-12-13) with the model as it is. They show how far a few files go, not a required set-up.

### A layer library

One media folder per setting. Here: a lane by night, the same lane by day, a man, a gate, a woman with an umbrella, a constable, a cat. Every file shares one canvas (2720x1530) and was drawn against the same plate, so any cut-out sits correctly on it.

- Five scenes came from those files with no new upload: one figure alone, two figures at different depths, the first scene with one row added, and two daylight scenes.
- **Changing a scene slightly is one more row** (the cat added to an existing scene), not a new picture.
- Make a new cut-out against the plate it will stand on: give the image tool the plate as reference and ask for the same canvas, ground and light, the rest transparent. A cut-out from elsewhere rarely fits.
- A library scene has no matching flat picture. Leave the flat image empty and give every layer file an alt; the alts joined far to near name the picture.

### Day against night

The same scene at another time of day is either a second datasource whose rows point at daylight versions of the same files, or, inside one scene, a sub-layer under each layer that changes (verified 2026-12-14 in Chromium on a deployed site, desktop size, with a day-to-night scene and a weather scene).

- **Redraw the plate over the original**, keeping the canvas, so every edge stays in place. Check by laying one at half opacity over the other: no double edges.
- **Swapping the plate alone is not enough.** Night cut-outs over a day plate keep their night light and read as too dark. Relight each cut-out too: compose it over the new plate, give that picture to the image tool and ask for only that layer back, same position and size, relit.
- With sub-layers, a layer that does not change (a wall, a gate) needs no sub-layer: it stays while the others turn.
- A visitor-local switch (day scene by day, night scene by night) is then a personalization or a small script choosing between two datasources; not built here.

### A personalized scene

A campaign visitor sees the constable in the lane instead of the man; nothing else differs.

1. Build the variant scene as its own datasource beside the original: the unchanged rows point at the same media, one row at the other cut-out.
2. Create the page variant with its audience (here a UTM campaign value) and **swap** the component to the same rendering with that datasource. Swap, not copy: copy duplicates the datasource but the layer rows are its children, so check they came along before trusting it.
3. The variant carries **its own rendering parameters**. They start from defaults, so set the motion options again for the variant or it looks different for a reason nobody intended.
4. Publish the page and the variant datasource with its rows.
5. Verify with and without the audience input, and with and without consent: a head app that gates personalization on consent shows the default scene to everyone who has not agreed.

How to set up audiences and variants: the `sitecoreai-personalization` skill.

### A five-layer scene

A dock at dawn: river, ship, quay, figure, a chain in front.

- `Entrance = Fade in` on the ship lets it come out of the fog as the visitor scrolls: an entrance reads best when the picture gives a reason for it.
- `Atmosphere = Haze` and `Title position = Behind subject` combine without extra work.
- **Check `Small screens` on a phone, per scene.** A first guess of `Right` for three layers pushed the figure out of view; `Centre` was correct. The subject's place in the picture decides, not the layer's kind.
- Five layers came to about 0.9 MB of WebP at the source width.
