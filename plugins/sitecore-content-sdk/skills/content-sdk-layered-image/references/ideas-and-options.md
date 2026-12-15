# Layered image: ideas, options and guard rails

Research from public sources and the Sitecore documentation, 2026-12-13: five angles (web technique, industry use, layer production, accessibility and performance, Sitecore configuration), each checked once by a second reader who opened the sources. Refuted claims are dropped.

How to read it:

- **Everything here is an example to think from, not a rule and not a feature list.** Use it to propose what fits a brief; invent beyond it when the brief asks for more.
- **Nothing in this file is built** unless `SKILL.md` says so. Every Sitecore field design is a proposal that was not tried on a tenant. "Unsourced idea" marks a proposal with no source behind it.
- A known set of values is always a dropdown, so every option below is one.
- What was tried in a browser, and what was built from it, is in `use-cases.md`.

## 1. Use cases

These are examples to spark ideas, not a closed list and not rules.

### Selling and configuring
- **Option groups (2D configurator).** Example: a sofa scene where the visitor picks one fabric, one pillow and one leg style. Each option is one same-canvas layer, and only the chosen one per group shows. Wayfair built custom upholstery this way (one transparent image per option, over 200 fabrics, later composited server-side). Threekit's example is 360 flat renders against 23 layers. ConvertCalculator's is 1,296 against 24. Suits a fixed angle and surface-level options.
- **Tint layer.** Example: one neutral cut-out of a wall or backdrop, recoloured in the browser from a managed colour list. Good for flat colours and backdrops. Weak for metallic or premium product finishes. The industry examples are the researchers' extrapolation; only generic tinting is sourced.
- **Shop the look.** Example: a room scene where the lamp and the chair cut-outs each carry a link, a name and a short note, and the same tagged scene is reused on campaign and product pages. MR MARVIS tagged 924 images and reports average order value up 9.7% (vendor-reported, flat images with authored coordinates). Using the cut-out itself as the product is an unsourced idea.
- **Before/after.** Example: empty room against furnished room, or day against dusk, where only the changed layers differ and a slider wipes between the two states. The range-input pattern is sourced (Cloud Four). That only the changed layers load twice is an unsourced idea.

### Time, season and campaign
- **Mood layers.** Example: one small multiply layer turns a noon scene to dusk, and a screen layer adds light rays or snow that drift at their own depth. Unsourced idea; only the CSS behaviour is sourced.
- **Scheduled layers.** Example: the sky layer has a summer and a winter version with publishing availability. Sitecore's docs name this seasonal case for pages and items.
- **Visitor-local day/night.** Example: both a day and a night layer render, and a small script shows one by the visitor's local hour. Unsourced idea. No evidence of a weather- or time-swapped website hero was found; weather precedents are from advertising only.
- **Launch teaser.** Example: a line-up scene where each layer stays hidden or a silhouette until its reveal date. Precedents exist for the teaser idea (Faraday Future, Rimac, Tesla Roadster), none as per-layer unlock.

### Telling and explaining
- **Chapters.** Example: one pinned building scene where captions scroll past and lights come on layer by layer. NRK builds exactly this with stacked picture layers on a scroll timeline, authored from their CMS, and measured about 0.16 ms per task against 1 ms for the script version.
- **Explode and peel-away.** Example: the layers of a shoe spread apart on scroll with a label each, or roof, floor and foundation peel away front to back. Research backing is a desktop exploded-view tool; web evidence is thin. Needs artwork made for it.
- **Layer as a window.** Example: a product video plays only inside the phone screen of the scene, or a moving sky shows through a window cut-out. Unsourced idea; CSS masking is sourced.

### Placement and reach
- **Passing scene.** Example: a mid-page section opener whose layers move while it crosses the viewport, with no pin, so several scenes fit on one page.
- **Assemble once.** Example: a card or split teaser where the layers settle into place once when it enters view.
- **Tilt on phones.** Example: the scene responds to tilting the phone the way it responds to the pointer on a desktop. img-auto-parallax ships tilt as its touch default.
- **Depth-map mode.** Example: an existing team portrait gets continuous depth from one photo plus a grey depth image, with no cut-outs. A separate, large mode.
- **Teaser grows into hero.** Example: a listing card shows the flat image, which grows into the layered hero on navigation. Idea only; needs a probe in the App Router.
- **Variant switch.** Example: a visitor toggles the season and only the changed layer cross-fades while the plate stays.
- **Share image.** Example: a scene assembled from library layers gets a server-composed flat image for social previews, print and no-JS.

### Production and library
- **Scene kit.** Example: an "alpine 16:9" kit fixes canvas, horizon, camera and light, so any far plate, mid subject and near frame from that kit combine. Unsourced synthesis; Adobe Dynamic Media templates are the precedent for slots.
- **Layer an existing photo.** Example: an approved campaign photo is decomposed into layers by an open model, and one layer is split again later when a page needs it (Qwen-Image-Layered, Apache 2.0).
- **A swapped layer that belongs.** Example: a studio product shot is relit for the scene and gets its own contact-shadow layer at the ground depth. The shadow layer is an unsourced idea.
- **Author-supplied cut-outs.** Example: a product photo is cut out with an open model (BiRefNet, MIT) and enters the library after a curator's edge check.
- **Suggested depth.** Example: a depth estimate of the flat source proposes the row order (far to near) and flags an inverted one. Unsourced idea.
- **Starter scenes.** Example: a branch template creates four pre-named rows, far to near, so the author only drops images in.
- **Locked plate, swappable subject.** Example: a regional team may change only the near layer; depth and blend stay read-only for authors.

### Marketing operations
- **Per-audience tuning.** Example: the same layers with Motion calmed for one audience, because custom parameters can differ per page variant.
- **A/B tests.** Example: Motion Both against None, or title in front against behind. Goals are page views, form submissions, bounce rate and exit rate.
- **Per-language layers.** Example: only the layer that contains text differs per language, and language fallback carries the rest.

## 2. Options worth making configurable

Documented limits that shape the table:
- Pages supports only Checkbox, Single-line Text, Multi-line Text, Droplink, Integer, Number, Droplist and Image as rendering parameter fields. Anything that picks items or links must be a datasource or row field.
- Every custom parameter appears under "Advanced Styling" in one list. More than about six becomes hard to scan (researcher's judgement).
- Every parameter value arrives as a string. The component needs parse-and-default for each.
- Droplist, Checkbox, Droplink and Multilist are edited in the right-hand pane, not on the canvas.

"Placement parameter" means a rendering parameter.

| Option | Where it lives | Field type | Example values | Effort | Note |
|---|---|---|---|---|---|
| Scene | Placement parameter | Droplist | Pinned, Passing, Assemble once | Small to medium | Could be headless variants instead (Default, Inline, Poster) if markup differs. Decide one. |
| Motion (extend) | Placement parameter (existing) | Droplist | add "Pointer and tilt" | Medium | iOS needs a permission prompt from a user gesture. Button label from the Dictionary with a literal default. |
| Still frame | Placement parameter | Droplist | Start, Middle, End | Small | Used for reduced motion, Motion = None and the Pages preview. |
| Reduced motion | Placement parameter | Droplist | Still, Fades only | Small | Animated blur is not exempt (WCAG erratum). |
| Motion control | Placement parameter | Droplist | Hidden, Show stop button | Small | Label from the Dictionary. A site-wide setting is an alternative (unsourced idea). |
| Scroll length | Placement parameter | Droplist | Short, Normal, Long | Small | Unsourced idea. Splits travel from pin length; a model change on a live component. |
| Text backing | Placement parameter | Droplist | None, Gradient, Solid plate, Shadow | Small | Editor contrast check is extra, medium, unproven. |
| Text tone | Placement parameter | Droplist | Light, Dark | Small | |
| Loading | Placement parameter | Droplist | Auto, Above the fold, Below the fold | Small | Measure before changing the default. |
| Still version | Placement parameter | Droplist | Flat image when available, Always layers | Medium | Mechanism needs a probe. |
| Compare | Placement parameter or Motion value | Droplist | None, Slider, Wipe left to right, Wipe bottom to top | Small to medium | No pin while comparing. |
| Option chooser | Placement parameter | Droplist | None, Swatches, Buttons | Medium | Non-selected options must load lazily. |
| Hotspot style | Placement parameter | Droplist | None, Markers, Markers and list | Medium to large | Needs real focusable controls. |
| Scroll behaviour | Placement parameter | Droplist | Parallax, Explode, Peel away | Medium | With "Explode direction": Vertical, Horizontal, Towards viewer. |
| Before reveal | Placement parameter | Droplist | Hidden, Silhouette, Blurred | Medium | With "Show countdown": No, To next reveal. |
| Chapter transition | Placement parameter | Droplist | Fade, Slide in by depth, Cut | Large | |
| Page transition | Placement parameter | Droplist | None, Grow from teaser | Medium | Needs an App Router probe first. |
| Picture description | Datasource field | Single-Line Text, versioned | free text | Small | One alt for the whole scene. |
| Picture role | Datasource field | Droplist | Informative, Decorative | Small | |
| Social image | Datasource field | Droplist | Compose from layers, Use flat image, None | Medium | With "Social crop focus": Centre, Left, Right. |
| Depth map | Datasource field | Image | grey image, white is near | Large | Rows win when present. No mode dropdown. |
| Before label, After label | Datasource field | Single-Line Text, versioned | "Before", "After" | Small | Translatable. |
| Library layers | Datasource field | Multilist or Treelist | picks from a library folder | Medium | Cannot be a parameter. See section 3. |
| Scene kit | Datasource field | Droplink | "Alpine 16:9" | Medium | |
| Variants | Datasource field | Multilist | sibling scenes | Medium | For the variant switch. |
| Chapter | Child item type | Heading, Rich Text, General Link | | Large | Second insert option next to Layer. |
| Blend | Layer row field | Droplist | Normal, Darken (multiply), Lighten (screen), Contrast (overlay), Soft light | Small to build | Treat as a probe: untested against transforms, the pin and "title behind subject". |
| Show on | Layer row field | Droplist | All screens, Large screens only | Small | Skipped file must not download. |
| Show when | Layer row field | Droplist | Always, Daytime, Night, Spring, Summer, Autumn, Winter | Small | Client-side; doubles bytes unless lazy. |
| Shown in | Layer row field | Droplist | Both, Before, After | Small | |
| Option group | Layer row field | Droplink to a shared list | Paint, Wheels, Environment | Medium | Empty means always shown. With Option label (text), Swatch (image or colour link), Default in group (Checkbox). |
| Tint | Layer row field | Droplink to a Colours list | brand colours | Small | Untested. Never free-typed hex. |
| Link | Layer row field | General Link | product page | Medium to large | Canvas-editable. A row with a link becomes a hotspot. |
| Label, Detail, Description | Layer row field | Single-Line / Multi-Line Text, versioned | name, short note | Small | One labelling model for hotspots and explode. Do not copy prices. |
| Marker position | Layer row field | Droplist | Centre, Top, Bottom, Left, Right | Small | Instead of free X/Y. |
| Highlight | Layer row field | Droplist | None, Outline, Glow | Small | Hover and focus state. |
| Role | Layer row field | Droplist | Picture, Window | Medium | With optional "Fill image" or "Video". |
| Reveal on | Layer row field | Datetime | empty = always | Medium | Stored in UTC. With optional "Teaser image". |
| Appears from / Leaves after chapter | Layer row field | Droplist | Always, 1-8 | Large | |
| Library layer | Layer row field | Droplink | one shared layer | Medium | Row carries its own image or the link. Editor must see which wins. |
| Field scope | Layer template | setting | Image versioned; row dropdowns Shared | Small | Inference. A Shared field bypasses workflow. |
| Parameter defaults | Standard Values | n/a | Strength subtle, Title in front | Small | Later changes reach untouched items. |
| Starter scene | Branch template | n/a | four rows, far to near | Small | Later branch changes do not reach created items. |
| Manage items | Parent template inheritance | base templates | `_HorizonDatasourceGrouping`, `_PublishingGroupingTemplate` | Small | Documented. Parent only. Also fixes child-only publishing. |
| Frame and tint presets | Site Styles | Style items | vignette, rounded frame | Small | Site-scoped; every new site needs the items. |
| Seasonal or timed swap | No new field | Publishing availability or Personalize | summer, winter | Small | Scheduling does not publish by itself. |

Smallest, lowest-risk candidates for a first backend pass: Picture description, Picture role, Still frame, Reduced motion, Show on, the two Manage-items base templates, Standard Values, field scopes, a starter-scene branch. Blend is small to build but should be probed first.

## 3. Layer library model

**Child rows (today).** Each scene owns its layers. Simple, registration is safe, a single layer is replaced in place. Reuse means copying.

**Option A: Multilist or Treelist "Library layers" on the datasource.**
- Authors pick shared Layer items from a site Data folder. Edited in the Content tab, not on the canvas.
- A layer's place in the field is its depth, as with child rows.
- Payload is a direct array of resolved items. An empty field may arrive as `{}`. Treat `{}` and `[]` as empty.
- Unverified: whether picked items carry Image and the row options at the default serialization depth.

**Option B: a thin "Layer reference" row.**
- A child row holds a Droplink to the library layer; its place among the rows is its depth.
- Keeps per-scene depth and the existing row model. One row type or two is a design choice.
- A row with both an own Image and a link has two sources for one value. Show which wins. A rendering must not ignore a filled field.

**Scene kit (optional, unsourced synthesis).**
- A kit item fixes Aspect, Horizon, Light direction (dropdowns) and a production brief.
- Library layers link to a kit. The scene links to a kit so the picker can be narrowed.
- A query Source for that narrowing is untested in Pages. A folder per kit as root Source is the safe default.
- Library layer fields worth having: Plane (Far/Mid/Near, which sets where it sorts in a scene), Source type, Cut-out source, "Adds to the picture", Derived from, Variant of.

**Governance with stock Sitecore.**
- Image field Source as a plain folder path makes that folder the root. A leading tilde only sets the start folder. Not tested in the Pages media picker.
- The site Media item has a Site folder and a Shared folder (collection-wide), plus Additional Children.
- Field Write is set on the template field item, so it applies to every item of that template. A per-row "Locked" checkbox can only be a hint.
- Administrators bypass field security. Test as a real author.
- Put the approval workflow on the Library layer item, not on the media file.

**Trade-offs against child rows.**
- Change once, update everywhere is the feature and the risk.
- Publishing: Edge only tracks list and link references as dependencies when `ExperienceEdge.ComputeContentDependencies` is on. It is off by default and Sitecore advises against changing it. Under snapshot publishing a changed library layer may not regenerate the pages that use it. Edge runtime publishing does not need those republishes. Check the mode first.
- Source and Datasource Location must be site-scoped.
- Personalization and tests work on the component and its datasource. A single layer cannot be personalized; a second scene reusing the same media or library layers is the route.

## 4. Guard rails (should be automatic)

### Accessibility
- One text alternative for the whole scene. Every layer image gets an empty alt. Check what the SDK image component emits; the media alt probably passes through today (not tested).
- Label order: scene description, then flat image alt, then joined layer alts as last resort.
- Keep headings, links and between-layer content outside the `role="img"` element. Its descendants become presentational.
- Exclude blend, shadow and mood layers from any joined alt.
- Every motion input reads one shared "motion allowed" helper: scroll, pointer, tilt, view transitions, play-once, wipes, shader.
- Reduced mode may keep opacity fades. It must not keep animated blur.
- Any motion that starts by itself and runs over five seconds needs a pause control (WCAG 2.2.2, Level A). Scrolling into view counts as automatic.
- WCAG 2.3.3 (AAA) names parallax. Treat the on-page stop control as an option, not a duty.
- Interactive layers: one real link or button per layer as a sibling of the stack, with an authored name, a 24 by 24 CSS px target and a two-colour focus ring. The alpha hit-test is a pointer refinement only.
- Text on the picture: offer authored backings. A contrast warning in the editor is an unsourced idea to probe.
- Apple's layered-image guidance transfers as hints: two to five layers, opaque background, text in the foreground, a safe zone around near layers, subtle motion, always preview.

### Performance
- Verify the LCP element per scene with the image-measure gate. Chromium may exclude a full-viewport plate, so "the back plate is the LCP image" is not safe to assume.
- Nothing above the fold starts at opacity 0. Start at 0.1 or use a keyframe visible on first render.
- `fetchpriority="high"` on exactly one image, the measured LCP element. Whether low priority on visible cut-outs helps is not shown by any source.
- Move layers with transform and opacity only. Track height comes from server-rendered CSS, never from script after hydration.
- Apply `will-change` only while the scene is near the viewport.
- Each full-screen layer costs GPU memory. Estimate: about 12 MB per layer on a 1170x2532 phone screen. Merge or skip layers on phones.
- Native scroll timelines: confirmed in all engines per InfoQ and caniuse (Firefox 159, about 90% global). Keep the script path behind `@supports`. The "Passing" mode is the safe part. Pinned on native CSS was probed since (2026-12-13) and matched the script in Chromium; rule 3 in `SKILL.md` now allows it behind `@supports`. Firefox and Safari are not confirmed.
- Formats: `['image/avif','image/webp']` is order-sensitive. From Next.js 16 only allow-listed qualities are served. Check against the installed package. The plate stays opaque.
- `sizes` should describe the drawn width including the zoom (inference).
- Compare each layer's intrinsic size with the plate's and warn in editing mode on a mismatch. Tell authors not to crop layers in the modern media picker.
- Cut-outs: resize in premultiplied space and check each over a dark and a light plate for a fringe (own reasoning, to be measured).

### SEO and sharing
- `opengraph-image` files cannot live in a catch-all segment, which is the Content SDK route. Use a route handler plus `generateMetadata`.
- `generateMetadata` must find the scene in the page's layout data; a component cannot set metadata.
- "Page field wins over the component image" is the app's own rule to write, not Next.js behaviour.
- The compose handler accepts media from the tenant's own host only. Output JPEG or PNG as the safe choice.
- `og:image:alt` comes from the scene description.
- Record AI provenance on the Sitecore item, since re-encoding drops the file manifest. Use the IPTC code and its current label ("Edited using Generative AI") rather than a home-made term.

### Publishing and print
- Render the flat fallback, or the layers that arrived, when rows are missing on live. A partial publish is the realistic failure.
- For a new scene, publish the datasource with subitems, then the page (unsourced advice).
- A media embargo on one layer leaves a hole on live while preview looks complete.
- A true launch embargo means not publishing the media before the date. A CSS silhouette on the real file is cosmetic.
- Print: one still frame of normal height, transforms off, dark text below the picture. The described breakage is untested; check with print preview.

## 5. Open questions / unverified

Sitecore, each worth one probe:
- Does a Pages "publish page" on a new scene carry the layer rows and their media?
- Do "Duplicate original" and "Copy original component" copy the layer child rows?
- Does the Content tab show a selected layer row's dropdowns, or only the parent's fields?
- Does "create new content item" in Pages use a branch template?
- Does a query Source on a Droplink work in Pages?
- Does a root Source restrict the Pages media picker?
- What does a Droplink deliver as a parameter value?
- Do picked library items carry Image and the row options at the default serialization depth?
- How does a cropped or focal-pointed modern Media Library asset arrive in layout data?
- Does WebP or AVIF transparency survive Edge resize parameters and the Next optimizer?
- Which publishing mode does the environment use?

Technique:
- Which element is the LCP in a pinned full-height stack?
- Cost of blend modes on low-end phones, and their effect on "title behind subject".
- Can an App Router client navigation be wrapped in a view transition in the installed versions?
- Are lazy images inside a `display:none` branch really not fetched, and does the plate preload still fire?
- Does a mask-position wipe repaint acceptably on phones?
- Is the pinned scene within native scroll-timeline scope without a script? Yes in Chromium (probed 2026-12-13); Firefox and Safari open.
- Does print break as expected?
- Is the canvas contrast check reliable?

Evidence gaps:
- No source shows a cut-out layer as a product hotspot, a per-layer timed unlock, or a scroll-driven explode of 2D layers on a website.
- Uplift figures for hotspots are vendor-reported. The Adobe "60%" figure was wrong and is dropped.
- The Firewatch detail describes a CSS remake and was not read directly.
- The relighting article's date, the Dynamic Yield page, LayerD, the CVPR 2024 shadow paper and arXiv 2401.03407 were not read.
- "Android Chrome needs no motion prompt" was not checked. The WebKit permission bug could not be reproduced by a WebKit engineer.
- Container queries in all engines, `clip-path` and range-input support are from general knowledge.
- EU AI Act Article 50 timing comes from secondary commentary. It is a legal question.
- The 640 or 1024 resolution of Qwen-Image-Layered is below the 2K layers in use; the upscale hybrid is untested.
- Only Depth Anything V2 Small is commercially usable.

Decisions for the owner:
- Scene as a parameter or as headless variants.
- Library by Multilist or by reference rows.
- Whether "Both" motion silently includes tilt.
- How many parameters are acceptable in the one Advanced Styling list.
- Does the native scroll-timeline path behave the same in Firefox and Safari?

## 6. Sources

Read and supporting, unless marked.

Web technique
- https://infoq.com/news/2026/12/firefox-159-scroll-animations
- https://caniuse.com/wf-scroll-driven-animations
- https://developer.chrome.com/blog/scroll-animation-performance-case-study
- https://webkit.org/blog/17101/a-guide-to-scroll-driven-animations-with-just-css/
- https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count
- https://developer.chrome.com/blog/nrk-casestudy
- https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_scroll-driven_animations
- https://developer.mozilla.org/en-US/docs/Web/CSS/mix-blend-mode
- https://web.dev/learn/css/blend-modes (not fetched)
- https://www.w3.org/tr/compositing-1/ (not fetched)
- https://cloudinary.com/guides/image-effects/css-tint-image
- https://developer.mozilla.org/docs/Web/CSS/mask-image
- https://web.dev/articles/css-masking (not fetched)
- https://web-platform-dx.github.io/web-features-explorer/features/masks
- https://caniuse.com/mdn-css_properties_mask-mode_luminance
- https://www2.webkit.org/show_bug.cgi?id=282530
- https://tympanus.net/codrops/2019/02/20/how-to-create-a-fake-3d-image-effect-with-webgl/
- https://tympanus.net/codrops/discover/img-auto-parallax/
- https://flavioow.github.io/threejs-depth-portrait/docs/en/guide/creating-the-parallax-effect.html
- https://tympanus.net/codrops?p=119000 (date unconfirmed)
- https://shi-yan.github.io/webgpuunleashed/2D_Techniques/implementing_fake_3d.html (not fetched)
- https://developer.mozilla.org/en-US/docs/Web/API/Device_orientation_events/Detecting_device_orientation
- https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static
- https://bugs.webkit.org/show_bug.cgi?id=269706 (reported trap, not reproduced)
- https://web.dev/blog/same-document-view-transitions-are-now-baseline-newly-available
- https://developer.chrome.com/blog/view-transitions-in-2025
- https://caniuse.com/cross-document-view-transitions
- https://developer.chrome.com/blog/scroll-triggered-animations
- https://developer.chrome.com/release-notes/146
- https://caniuse.com/wf-scroll-triggered-animations
- https://developer.chrome.com/blog/css-scroll-state-queries
- https://caniuse.com/wf-container-scroll-state-queries

Performance and delivery
- https://web.dev/articles/lcp
- https://www.debugbear.com/blog/opacity-animation-poor-lcp
- https://shopify.dev/docs/storefronts/themes/best-practices/performance/dont-hide-lcp-image-behind-animations
- https://web.dev/articles/fetch-priority
- https://dev.to/ouvarov/the-will-change-tax-how-a-600-kb-transform-hint-cost-me-5-mb-n26 (single developer post)
- https://nextjs.org/docs/app/api-reference/components/image
- https://web.dev/articles/optimize-cls
- https://web.dev/learn/images/avif
- https://smashingmagazine.com/2021/09/modern-image-formats-avif-webp/
- https://vercel.com/academy/optimize-your-vercel-account/image-optimization
- https://web.dev/articles/serve-responsive-images
- https://developer.mozilla.org/en-US/docs/Web/HTML/Responsive_images
- https://github.com/lovell/sharp/issues/3658 (weak support for the fringe claim)
- https://trac.ffmpeg.org/ticket/9872 (snippets only)

Accessibility
- https://www.w3.org/WAI/tutorials/images/groups/
- https://www.w3.org/WAI/tutorials/images/decision-tree/
- https://www.w3.org/WAI/WCAG21/Techniques/general/G196
- https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/img_role
- https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
- https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
- https://www.w3.org/WAI/WCAG22/Techniques/css/C39
- https://web.dev/articles/prefers-reduced-motion
- https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-data
- https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- https://www.nngroup.com/articles/text-over-images/
- https://smashingmagazine.com/2023/08/designing-accessible-text-over-images-part1
- https://docs.acquia.com/web-governance/text-top-image-gradient-or-backdrop-filter-should-have-minimum-contrast
- https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- https://developer.mozilla.org/en-US/docs/Learn/HTML/Howto/Add_a_hit_map_on_top_of_an_image (analogy)
- https://webaim.org/discussion/mail_message?id=35839
- https://wordpress.org/plugins/tabspot/?output_format=md
- https://cloudfour.com/thinks/building-an-accessible-image-comparison-web-component/
- https://developer.apple.com/design/human-interface-guidelines/images
- https://developer.apple.com/library/archive/documentation/General/Conceptual/AppleTV_PG/CreatingParallaxArtwork.html
- https://developer.mozilla.org/docs/Web/CSS/color-adjust
- https://www.smashingmagazine.com/2013/03/tips-and-tricks-for-print-style-sheets/

SEO and sharing
- https://nextjs.org/docs/app/api-reference/file-conventions/metadata/opengraph-image
- https://sharp.pixelplumbing.com/api-composite/
- https://www.ctrl.blog/entry/webp-ogp.html
- https://support.wix.com/en/article/wix-editor-recommended-ogimage-size (secondary)

Industry use cases
- https://www.aboutwayfair.com/tech-innovation/custom-upholstery-a-zillion-possibilities-for-all-things-couch
- https://community.threekit.com/learn/faq/what-is-layered-rendering
- https://www.convertcalculator.com/product/layered-images
- https://dev.to/podifai/we-reverse-engineered-12-product-configurators-heres-whats-actually-under-the-hood-12ld (supports only "fixed angle, surface options")
- https://www.sanity.io/customers/mr-marvis
- https://blog.adobe.com/en/publish/2015/10/06/shoppable-media-the-next-frontier (anecdotal)
- https://bambuser.com/article/shoppable-images-conversion-ceiling-8d6ba
- https://stylitics.com/resources/blog/shop-the-look-for-ecommerce/ (vendor marketing)
- https://shorthand.com/the-craft/an-introduction-to-scrollytelling
- https://shorthand.com/the-craft/scrollytelling-examples/
- https://source.opennews.org/articles/how-we-made-snow-fall/
- https://nightingaledvs.com/the-past-present-and-future-of-scrollytelling/
- https://grail.cs.washington.edu/projects/exview/pubs/wilmotli04exview.pdf
- https://www.maglr.com/blog/best-scrollytelling-examples (weak evidence)
- https://electrek.co/2016/12/13/faraday-future-interactive-unveiling-electric-car/
- https://www.motor1.com/news/729912/rimac-new-hypercar-teaser/
- https://www.thedrum.com/news/2019/11/18/ford-unveils-mustang-mach-e-with-idris-elba-and-influencers (403, search results only)
- https://evwire.com/p/tesla-roadster-launch-teaser-secret-message-explained (no content returned)
- https://www.innovid.com/resources/case-studies/creative-showcase-dyson
- https://getintent.com/en/cases/weather-triggers-sales-increase
- https://support.dynamicyield.com/hc/en-us/articles/360033352294 (403, unverified)
- https://boxbrownie.com/day-to-dusk
- https://www.photoup.net/learn/mastering-day-to-dusk-conversion (not fetched)
- https://www.npmjs.com/package/img-comparison-slider (403)
- https://medium.com/@samdbeckham/css-parallax-effect-b6ce9d71c0bb (403)
- https://medium.com/@hamstu/recreating-the-firewatch-parallax-effect-213694d42f4e (403)

AI and production
- https://experienceleague.adobe.com/en/docs/experience-manager-learn/dynamic-media-classic-tutorial/basic-templates
- https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/dynamic-media-templates
- https://experienceleague.adobe.com/en/docs/dynamic-media-classic/using/template-basics/creating-template-parameters
- https://www.orangelogic.com/dam-blog/digital-asset-management-taxonomy (says to separate taxonomy from naming)
- https://www.fotoware.com/blog/taxonomies-controlled-vocabulary-in-dam
- https://acquia.com/blog/file-naming-conventions
- https://github.com/lllyasviel/sd-forge-layerdiffuse
- https://arxiv.org/abs/2402.17113
- https://github.com/lllyasviel/IC-Light
- https://research.adobe.com/news/the-research-behind-harmonize
- https://blog.adobe.com/en/publish/2025/07/29/powerful-new-photoshop-innovations-creators-creative-pros
- https://openaccess.thecvf.com/content/CVPR2024/papers/Liu_Shadow_Generation_for_Composite_Image_Using_Diffusion_Model_CVPR_2024_paper.pdf (403)
- https://arxiv.org/abs/2412.11972v1
- https://arxiv.org/abs/2512.15603
- https://github.com/QwenLM/Qwen-Image-Layered
- https://huggingface.co/Qwen/Qwen-Image-Layered
- https://openaccess.thecvf.com/content/CVPR2026/html/Yin_Qwen-Image-Layered_Towards_Inherent_Editability_via_Layer_Decomposition_CVPR_2026_paper.html (403)
- https://github.com/DepthAnything/Depth-Anything-V2
- https://arxiv.org/abs/2406.09414
- https://arxiv.org/abs/2004.04727v2
- https://github.com/vt-vl-lab/3d-photo-inpainting (official repo, named by the verifier)
- https://huggingface.co/ZhengPeng7/BiRefNet
- https://huggingface.co/ZhengPeng7/BiRefNet_HR-matting
- https://arxiv.org/html/2401.03407v1 (not fetched)
- https://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia
- https://iptc.org/news/new-digital-source-type-term-added-to-support-inpainting-outpainting-in-generative-ai/
- https://www.ssl.com/article/eu-ai-act-article-50/ (vendor guide)
- https://cloudinary.com/blog/eu-ai-act-generated-images (vendor guide)

Sitecore
- https://doc.sitecore.com/sai/en/users/sitecoreai/build-pages/adding-components-to-a-page/configure-a-component.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/introduction-to-framework-agnostic-sitecore-development/content-rendering/field-types-in-rendering-data.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/sitecoreai-for-developers/content-editor-items/components/walkthrough--building-a-simple-custom-component.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/sitecoreai-for-developers/pages-configuration/add-the-manage-items-section-to-pages-for-a-custom-component.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/build-pages/creating-webpages/edit-a-page.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/introduction-to-framework-agnostic-sitecore-development/visual-editing/field-types-in-editing-mode.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/personalize-and-test/personalize/edit-a-page-variant.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/personalize-and-test/component-personalization/decision-tables/decision-table-outputs.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/personalize-and-test/a-b-n-testing/get-started-with-a-b-n-testing/create-an-a-b-n-test.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/personalize-and-test/a-b-n-testing/get-started-with-a-b-n-testing/configure-a-b-n-test-settings.html
- https://developers.sitecore.com/learn/accelerate/sitecoreai/optimization/user-experience-optimization/testing-experiences
- https://doc.sitecore.com/sai/en/users/sitecoreai/personalize-and-test/personalize/specifying-variables-for-conditions.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/personalize-and-test/personalize/creating-an-audience.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/build-pages/publishing-pages-and-referenced-items/schedule-publishing-availability-of-a-page.html
- https://support.sitecore.com/kb?id=kb_article_view&sysparm_article=KB1003446
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/data-templates/data-template-fields/the-template-field-template.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/working-with-languages/language-fallback/language-fallback-and-publishing.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/working-with-languages/language-fallback.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/build-pages/creating-webpages/edit-a-page-s-content.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/build-pages/working-with-the-page-builder/editing-in-the-page-builder.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/experience-edge/publishing-to-experience-edge/dependencies-and-publishing.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/experience-edge/publishing-to-experience-edge/publishing-configuration.html
- https://developers.sitecore.com/learn/accelerate/sitecoreai/optimization/publishing-optimization
- https://doc.sitecore.com/xp/en/developers/105/sitecore-experience-manager/the-simple-field-types.html (XP docs)
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/data-templates/branch-templates.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/sitecoreai-for-developers/content-editor-items/components/create-a-variant-for-a-component.html
- https://developers.sitecore.com/learn/accelerate/sitecoreai/pre-development/developer-considerations/component-design-best-practices
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/sitecoreai-for-developers/content-editor-items/sites/add-a-style-for-a-rendering.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/build-pages/adding-content-to-a-page/add-an-image-to-a-page.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/sitecoreai-dam/upload-assets.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/sitecore-connect-for-content-hub/configuring-sitecore-connect-for-content-hub/configure-the-image-tag-attribute-mapping-in-sitecore.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/sitecore-connect-for-content-hub/using-sitecore-connect-for-content-hub/troubleshooting-scch.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/build-pages/publishing-pages-and-referenced-items/publish-a-page.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/manage-content/content-editor/publishing/publish-an-item-to-your-website.html
- https://doc.sitecore.com/sai/en/users/sitecoreai/publish-content-in-sitecoreai.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/data-templates/data-template-fields/configure-a-field.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/sitecoreai-for-developers/content-editor-items/sites/configure-the-media-library-for-an-sxa-site.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/user-security/the-access-rights.html
- https://doc.sitecore.com/sai/en/developers/sitecoreai/content-modeling-and-presentation/workflow/workflow-reference/workflow-and-security-features.html
- https://doc.sitecore.com/xmc/en/developers/xm-cloud/controlling-the-list-of-items-in-a-selection-field.html
- https://ghanendras.blogspot.com/2026/05/mastering-field-level-security-in.html (community blog)
