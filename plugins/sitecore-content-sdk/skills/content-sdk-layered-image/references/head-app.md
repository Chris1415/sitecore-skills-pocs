# Layered image: head-app reference

The code behind the rules in `SKILL.md`, as it runs on a Next.js App Router head app (measured 2026-12-14). Import paths, class names and colour variables are that app's: fit them to yours. The 65px offset is that app's sticky header height; use your own, or 0.

| File | Kind | Job |
|---|---|---|
| `layered-image-query.ts` | plain module | maps the ComponentQuery payload, depth from row order, sub-layers, row options |
| `parallax.ts` | plain module | travel maths and the scroll and pointer listeners |
| `layer-stack.tsx` | client component | attaches `parallax.ts` to the stack, cleans up on unmount |
| `ambient.tsx` | client component | the `Ambient` loop and its pause button |
| `LayeredImage.tsx` | server component | the `Default` variant: editing view, or the pinned stage |
| `LayeredImage.Flat.tsx`, `LayeredImage.Layers.tsx` | server components | the `Flat` and `Layers` variants |
| `layered.css` | stylesheet | track, sticky stage, stacking order, options, sub-layer handover, native timelines, editing tiles, variants |

## The image wrapper

`SlotImage` is the app's thin client wrapper around the SDK `NextImage` (client, because one of its props, `mediaUrlPrefix`, is a RegExp, which a Server Component cannot pass). It adds delivery props per named slot. The slots this component uses:

| Slot | Used for | Props |
|---|---|---|
| `layerBase` | first layer (back plate), or the flat image when no layer has one | `sizes="(orientation: portrait) 178vh, 100vw"`, `preload`, `fetchPriority="high"` |
| `layer` | every other layer and sub-layer | same `sizes`, `loading="eager"` |
| `card` | editing tiles and the flat image in editing | `sizes="(max-width: 1023px) 46vw, 240px"`, lazy |
| `flat` | the `Flat` variant | `sizes="(max-width: 1280px) 100vw, 1240px"`, lazy |
| `layerTile` | the `Layers` variant | `sizes="(max-width: 767px) 100vw, 50vw"`, lazy |

Without such a wrapper, pass the same props to `NextImage` directly.

## layered-image-query.ts

The ComponentQuery is in `SKILL.md`. Note the alias `smallscreens`: the script that writes the query lower-cases the field name with its spaces removed. Rows are not sorted: tree order is the depth.

```ts
import type { Field, ImageField, RichTextField } from '@sitecore-content-sdk/nextjs';

/** One layer row as the Integrated GraphQL ComponentQuery aliases it. */
export interface LayerRow {
  image?: { jsonValue?: ImageField };
  /** The query builder lower-cases the alias of "Small screens". */
  smallscreens?: { jsonValue?: Field<string> };
  entrance?: { jsonValue?: Field<string> };
  /** Layers below this one in the tree. The first is what this layer turns into on scroll; the query asks for one. */
  children?: { results?: LayerRow[] };
}
interface LayeredImageFields {
  data?: {
    datasource?: {
      fallbackImage?: { jsonValue?: ImageField };
      title?: { jsonValue?: Field<string> };
      text?: { jsonValue?: RichTextField };
      children?: { results?: LayerRow[] };
    };
  };
}

/** The query's `children(first: 8)`; rows beyond it never arrive. */
export const LAYER_BUDGET = 8;

/** How far a layer travels, 0 (still) to 1 (nearest). */
export const DEPTH = { Far: 0.15, Near: 1 } as const;
/** A layer's depth comes from its place in the list: the first row is the farthest, the last the nearest, the rest evenly between. */
export const depthAt = (index: number, count: number): number =>
  count < 2 ? DEPTH.Far : Math.round((DEPTH.Far + (index / (count - 1)) * (DEPTH.Near - DEPTH.Far)) * 100) / 100;
/** Row options (dropdowns) to the class each one adds; an empty or unknown value adds none. */
const FRAMING: Record<string, string> = { Left: 'layered-layer--left', Right: 'layered-layer--right' };
const ENTRANCE: Record<string, string> = { 'Fade in': 'layered-layer--fade-in', 'Fade out': 'layered-layer--fade-out', 'Slide away': 'layered-layer--slide-away' };
export const layerOptions = (row: LayerRow): string =>
  [FRAMING[String(row.smallscreens?.jsonValue?.value ?? '')], ENTRANCE[String(row.entrance?.jsonValue?.value ?? '')]].filter(Boolean).join(' ');
export const layerHasImage = (row: LayerRow): boolean => !!row.image?.jsonValue?.value?.src;
/** The layer this one turns into on scroll: its first sub-layer, if any. */
export const subLayer = (row: LayerRow): LayerRow | undefined => row.children?.results?.[0];

export function layeredImage(fields: unknown) {
  const ds = (fields as LayeredImageFields | undefined)?.data?.datasource;
  return {
    fallback: ds?.fallbackImage?.jsonValue,
    title: ds?.title?.jsonValue,
    text: ds?.text?.jsonValue,
    // Far to near is the tree order the author sets; rows without a sort order arrive by name.
    rows: (ds?.children?.results ?? []).slice(0, LAYER_BUDGET),
  };
}
```

## parallax.ts

```ts
export type ParallaxTravel = { pointerX: number; pointerY: number; zoom: number; shift: number };
export type Motion = 'both' | 'pointer' | 'scroll' | 'none';

/** Travel at strength 1: pointer in px for the nearest layer; zoom and shift at the end of the pinned scroll. */
const BASE: ParallaxTravel = { pointerX: 28, pointerY: 14, zoom: 0.45, shift: 0.1 };

export const scrolls = (motion: Motion): boolean => motion === 'both' || motion === 'scroll';

export function travelFor(motion: Motion, strength: number): ParallaxTravel {
  const pointer = motion === 'both' || motion === 'pointer' ? strength : 0;
  const scroll = scrolls(motion) ? strength : 0;
  return { pointerX: BASE.pointerX * pointer, pointerY: BASE.pointerY * pointer, zoom: BASE.zoom * scroll, shift: BASE.shift * scroll };
}

/** True where the browser can drive the pinned scroll itself (layered.css, `@supports (animation-timeline: view())`). */
export const nativeScroll = (): boolean => typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline: view()');

const clamp = (n: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, n));
/** How far a layer hangs below its place while the picture enters the viewport, as a share of the stage height. */
const ENTRY = 0.05;

/**
 * Moves each child that carries `data-depth` (0 far, 1 near) with scroll and with the pointer.
 * Scroll: `track` is the tall section the stage is pinned in; progress 0..1 over the pinned distance scales
 * and lowers each layer by its depth, and is published as `--layered-p` on the track for the copy.
 * Transforms are a pure function of scroll and pointer position. Where the browser has scroll timelines the
 * stylesheet does the scroll part and this only adds the pointer. Holds still under reduced motion,
 * gives no pointer motion without a fine pointer, and returns its own cleanup.
 */
export function attachParallax(root: HTMLElement, track: HTMLElement, { pointerX, pointerY, zoom, shift }: ParallaxTravel): () => void {
  const layers = [...root.querySelectorAll<HTMLElement>('[data-depth]')];
  if (!layers.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const usePointer = (pointerX !== 0 || pointerY !== 0) && matchMedia('(pointer: fine)').matches;
  // With native scroll timelines the stylesheet owns scale, translate and --layered-p; this script keeps the pointer only.
  const useScroll = (zoom !== 0 || shift !== 0) && !nativeScroll();
  let px = 0, py = 0, p = 0, entry = 0, stageH = 0, queued = false;

  const draw = () => {
    queued = false;
    for (const el of layers) {
      const d = Number(el.dataset.depth) || 0;
      const y = -py * pointerY * d + (p * shift + entry * ENTRY) * stageH * d;
      el.style.transform = `translate3d(${(-px * pointerX * d).toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(1 + p * zoom * d).toFixed(4)})`;
    }
    if (useScroll) track.style.setProperty('--layered-p', p.toFixed(3));
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  const onPointer = (e: PointerEvent) => {
    const r = root.getBoundingClientRect();
    px = clamp(((e.clientX - r.left) / r.width) * 2 - 1);
    py = clamp(((e.clientY - r.top) / r.height) * 2 - 1);
    ask();
  };
  const onScroll = () => {
    const t = track.getBoundingClientRect();
    stageH = root.getBoundingClientRect().height;
    const pinned = t.height - stageH;
    // The stage pins below the site header, so the pin starts when the track's top reaches that offset.
    const pinTop = parseFloat(getComputedStyle(root.parentElement ?? root).top) || 0;
    p = pinned > 1 ? clamp((pinTop - t.top) / pinned, 0, 1) : 0;
    entry = clamp(t.top / innerHeight, 0, 1);
    ask();
  };

  // On the window: the stack sits behind the copy and the scrim, so it never receives pointer events itself.
  if (usePointer) addEventListener('pointermove', onPointer, { passive: true });
  if (useScroll) { addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll(); }
  return () => {
    removeEventListener('pointermove', onPointer);
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onScroll);
    for (const el of layers) el.style.transform = '';
    track.style.removeProperty('--layered-p');
  };
}
```

## layer-stack.tsx

```tsx
'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { attachParallax, travelFor, type Motion } from './parallax';

type Props = { motion: Motion; strength: number; label?: string; children: ReactNode };

/** The layer stack. Its closest `.layered` section is the scroll track the stage is pinned in. */
export function LayerStack({ motion, strength, label, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const track = ref.current?.closest<HTMLElement>('.layered');
    if (motion === 'none' || !ref.current || !track) return;
    return attachParallax(ref.current, track, travelFor(motion, strength));
  }, [motion, strength]);
  return (
    <div ref={ref} className="layered-stack" role={label ? 'img' : undefined} aria-label={label || undefined}>
      {children}
    </div>
  );
}
```

## ambient.tsx

```tsx
'use client';

import { useState } from 'react';

/** The self-running layer of a scene and its pause button: a loop that starts by itself needs a way to stop it. */
export function Ambient({ kind }: { kind: string }) {
  // `kind` is a whole class name from the component's map, so the class-coverage check can see every class.
  const [paused, setPaused] = useState(false);
  return (
    <>
      <div className={`layered-ambient ${kind}`} data-paused={paused || undefined} aria-hidden="true" />
      <button type="button" className="layered-ambient-toggle" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
        {paused ? 'Play motion' : 'Pause motion'}
      </button>
    </>
  );
}
```

## LayeredImage.tsx

`base` is the rows that have an image; depth is spread over them. `live` is what the stage draws: each base layer, and right after it its sub-layer at the same depth, marked `from` and `to`. If the farthest layer has a sub-layer, both count as far for the title-behind order.

```tsx
import { CSSProperties, JSX } from 'react';
import { RichText, Text } from '@sitecore-content-sdk/nextjs';
import { ComponentWithContextProps } from 'lib/component-props';
import { depthAt, layeredImage, layerHasImage, layerOptions, subLayer } from 'lib/sitecore/layered-image-query';
import { SlotImage } from 'src/ui/primitives/slot-image';
import { LayerStack } from 'src/ui/layered-image/layer-stack';
import { Ambient } from 'src/ui/layered-image/ambient';
import { scrolls, type Motion } from 'src/ui/layered-image/parallax';

const MOTION: Record<string, Motion> = { Both: 'both', Pointer: 'pointer', Scroll: 'scroll', None: 'none' };
const STRENGTH: Record<string, { travel: number; track: string }> = {
  Subtle: { travel: 0.55, track: 'layered--short' },
  Normal: { travel: 1, track: 'layered--normal' },
  Strong: { travel: 1.55, track: 'layered--long' },
};
const ATMOSPHERE: Record<string, string> = { Haze: ' layered--haze', 'Focus pull': ' layered--focus-pull' };
const MOOD: Record<string, string> = { 'Warm dawn': ' layered--mood-dawn', 'Cold moonlight': ' layered--mood-moon', 'Old photograph': ' layered--mood-sepia' };
const AMBIENT: Record<string, string> = { 'Drifting fog': 'layered-ambient--fog', Rain: 'layered-ambient--rain', 'Flickering light': 'layered-ambient--flicker' };
/** Option "Time shift": the colour that washes over the picture while its layers change. */
const WASH: Record<string, string> = { 'Day to night': ' layered--shift-dusk', 'Night to day': ' layered--shift-dawn' };

/** One picture made of depth layers; rows are the datasource's children. */
export const Default = ({ rendering, params, page }: ComponentWithContextProps): JSX.Element => {
  const editing = page.mode.isEditing;
  const { fallback, title, text, rows } = layeredImage(rendering.fields);
  // A layer's depth is its place among the layers with an image. A layer with a sub-layer turns into it on scroll:
  // the sub-layer sits right above it at the same depth and takes over.
  const base = rows.filter(layerHasImage);
  const target = (r: (typeof rows)[number]) => {
    const sub = subLayer(r);
    return sub && layerHasImage(sub) ? sub : undefined;
  };
  const shifts = base.some(target);
  const live = base.flatMap((row, i) => {
    const depth = depthAt(i, base.length);
    const to = target(row);
    return to ? [{ row, depth, role: 'from' }, { row: to, depth, role: 'to' }] : [{ row, depth, role: '' }];
  });
  const wash = shifts ? WASH[params['Time shift']] : undefined;
  const hasFallback = !!fallback?.value?.src;
  if (!editing && live.length === 0 && !hasFallback) return <></>;

  const copy = (editing || title?.value || text?.value) && (
    <div className="layered-copy">
      <Text field={title} tag="h2" />
      <RichText field={text} />
    </div>
  );

  const options = (r: (typeof rows)[number]) =>
    [r.smallscreens?.jsonValue?.value, r.entrance?.jsonValue?.value].filter((v) => v && v !== 'Centre' && v !== 'None').map((v) => ` · ${v}`);
  // Pages: stacked layers cover each other, so only the top one could be clicked. Lay them out side by side.
  if (editing) {
    // The tiles show the parts; this still stack shows what they add up to. Plain images: the fields are edited on the tiles.
    const stacked = base;
    const first = stacked[0]?.image?.jsonValue?.value;
    const ratio = Number(first?.width) > 0 && Number(first?.height) > 0 ? `${first?.width} / ${first?.height}` : '16 / 9';
    return (
      <section className="layered">
        {stacked.length > 0 && (
          <figure className="layered-assembled">
            <div className="layered-assembled-stack" style={{ aspectRatio: ratio }}>
              {stacked.map((row, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={row.image?.jsonValue?.value?.src} alt="" key={i} />
              ))}
            </div>
            <figcaption>Assembled picture · edit the layers below</figcaption>
          </figure>
        )}
        <div className="layered-edit">
          {rows.map((row, i) => {
            const sub = subLayer(row);
            const place = rows.length < 2 ? '' : i === 0 ? ' · farthest' : i === rows.length - 1 ? ' · nearest' : '';
            return (
              <div className="layered-tile-group" key={i}>
                <figure className="layered-tile">
                  <SlotImage field={row.image?.jsonValue} slot="card" />
                  <figcaption>
                    Layer {i + 1}
                    {place}
                    {options(row)}
                  </figcaption>
                </figure>
                {sub && (
                  <figure className="layered-tile layered-tile--sub">
                    <SlotImage field={sub.image?.jsonValue} slot="card" />
                    <figcaption>
                      Layer {i + 1} turns into this on scroll
                      {options(sub)}
                    </figcaption>
                  </figure>
                )}
              </div>
            );
          })}
        </div>
        {/* Not a layer: kept apart from the list so it is not taken for one. */}
        <figure className="layered-edit-flat">
          <SlotImage field={fallback} slot="card" />
          <figcaption>Flat image · optional · the whole picture as one image, not a layer</figcaption>
        </figure>
        {copy}
      </section>
    );
  }

  const motion = MOTION[params.Motion] ?? 'both';
  // "Behind subject": the title sits between the farthest layer and the rest, so the nearer layers pass over it.
  const farCount = live[1]?.role === 'to' ? 2 : 1;
  const titleBehind = params['Title position'] === 'Behind subject' && base.length > 1 && !!title?.value;
  const strength = STRENGTH[params.Strength] ?? STRENGTH.Normal;
  // The flat image is optional. With one, its alt names the picture; without, the layers' own alts do, far to near.
  const flatAlt = typeof fallback?.value?.alt === 'string' ? fallback.value.alt : '';
  const layerAlts = base.map((r) => r.image?.jsonValue?.value?.alt).filter((a): a is string => typeof a === 'string' && a.trim() !== '');
  const alt = flatAlt || layerAlts.join(', ');
  const pinned = live.length > 0 && scrolls(motion);
  const atmosphere = base.length > 1 ? (ATMOSPHERE[params.Atmosphere] ?? '') : '';
  const layerClass = (l: (typeof live)[number], i: number) => ['layered-layer', i < farCount && 'layered-layer--far', layerOptions(l.row), l.role && `layered-layer--${l.role}`].filter(Boolean).join(' ');

  return (
    <section className={(pinned ? `layered layered--track ${strength.track}` : 'layered') + atmosphere + (MOOD[params.Mood] ?? '') + (shifts ? ' layered--shift' : '') + (wash ?? '')}>
      <div className="layered-stage">
        <LayerStack motion={live.length > 0 ? motion : 'none'} strength={strength.travel} label={live.length > 0 ? alt : undefined}>
          {live.length > 0 ? (
            live.map((l, i) => (
              <div className={layerClass(l, i)} data-depth={l.depth} style={{ zIndex: i < farCount ? 1 : 3, '--layered-d': l.depth } as CSSProperties} key={i}>
                <SlotImage field={l.row.image?.jsonValue} slot={i === 0 ? 'layerBase' : 'layer'} />
              </div>
            ))
          ) : (
            <div className="layered-layer">
              <SlotImage field={fallback} slot="layerBase" />
            </div>
          )}
        </LayerStack>
        {wash && <div className="layered-sky" aria-hidden="true" />}
        {AMBIENT[params.Ambient] && live.length > 0 && <Ambient kind={AMBIENT[params.Ambient]} />}
        {titleBehind && (
          <div className="layered-title-back">
            <Text field={title} tag="h2" />
          </div>
        )}
        {titleBehind ? text?.value && <div className="layered-copy"><RichText field={text} /></div> : copy}
      </div>
    </section>
  );
};
```

## LayeredImage.Flat.tsx and LayeredImage.Layers.tsx

Named exports only. The generated component map spreads these files into one entry and the SDK falls back to `default` before `Default`, so a default export here would replace the scene on every placement. A test worth keeping: import the map entry and assert that its `default` is undefined and `Default` is the scene.

```tsx
import { JSX } from 'react';
import { ComponentWithContextProps } from 'lib/component-props';
import { layeredImage } from 'lib/sitecore/layered-image-query';
import { SlotImage } from 'src/ui/primitives/slot-image';

/** Variant: the flat picture alone, as a plain figure. */
export const Flat = ({ rendering, page }: ComponentWithContextProps): JSX.Element => {
  const { fallback } = layeredImage(rendering.fields);
  if (!page.mode.isEditing && !fallback?.value?.src) return <></>;
  return (
    <section className="layered layered-flat">
      <figure className="layered-flat-figure">
        <SlotImage field={fallback} slot="flat" />
      </figure>
    </section>
  );
};
```

```tsx
import { CSSProperties, JSX } from 'react';
import { ComponentWithContextProps } from 'lib/component-props';
import { layeredImage, layerHasImage } from 'lib/sitecore/layered-image-query';
import { SlotImage } from 'src/ui/primitives/slot-image';
import { Default } from './LayeredImage';

/**
 * Variant: the layers taken apart. An exploded stack, far to near, then every layer by itself on a checker
 * ground so its transparent area shows.
 */
export const Layers = (props: ComponentWithContextProps): JSX.Element => {
  // Pages: the default editing view already lays the rows out as tiles that can be clicked.
  if (props.page.mode.isEditing) return <Default {...props} />;
  const layers = layeredImage(props.rendering.fields).rows.filter(layerHasImage);
  if (layers.length === 0) return <></>;
  const first = layers[0].image?.jsonValue?.value;
  const ratio = Number(first?.width) > 0 && Number(first?.height) > 0 ? `${first?.width} / ${first?.height}` : '16 / 9';
  return (
    <section className="layered layered-apart">
      {/* Focusable so a tap or the Tab key puts the stack together, as pointing at it does. */}
      <div className="layered-apart-view" role="img" tabIndex={0} aria-label={`The picture's ${layers.length} layers, spaced apart from far to near`}>
        <div className="layered-apart-stack" style={{ aspectRatio: ratio, '--layered-n': layers.length } as CSSProperties}>
          {layers.map((row, i) => (
            <div className="layered-apart-plane" style={{ '--layered-i': i } as CSSProperties} key={i}>
              <SlotImage field={row.image?.jsonValue} slot="layerTile" />
            </div>
          ))}
        </div>
      </div>
      <ol className="layered-apart-tiles" role="list">
        {layers.map((row, i) => (
          <li key={i}>
            <figure className="layered-apart-tile">
              <SlotImage field={row.image?.jsonValue} slot="layerTile" />
              <figcaption>
                Layer {i + 1}
                {layers.length < 2 ? '' : i === 0 ? ' · farthest' : i === layers.length - 1 ? ' · nearest' : ''}
              </figcaption>
            </figure>
          </li>
        ))}
      </ol>
    </section>
  );
};
```

## layered.css

The app's page-level rules for prose between scenes are left out.

```css
/* Layered image: one picture made of depth layers. The stage is the picture; copy sits over it. */
.layered { position: relative; border-bottom: 1px solid var(--color-rule); }
.layered-stage { position: relative; overflow: hidden; isolation: isolate; height: clamp(280px, 56vh, 620px); display: flex; align-items: flex-end; }
/* Scroll motion: the section is a tall track and the stage stays pinned while the visitor scrolls through it.
   Gated like every other motion here: without the gate the picture is one still frame of normal height. */
@media (prefers-reduced-motion: no-preference) {
  /* 65px is the sticky site header; the picture pins below it, not under it. */
  .layered--track .layered-stage { position: sticky; top: 65px; height: calc(100vh - 65px); height: calc(100svh - 65px); }
  .layered-title-back { transform: translateY(calc(var(--layered-p, 0) * -6rem)); opacity: calc(2.6 - var(--layered-p, 0) * 3); }
  .layered--short { height: 150vh; height: 150svh; }
  .layered--normal { height: 190vh; height: 190svh; }
  .layered--long { height: 240vh; height: 240svh; }
  /* The copy leaves as the visitor moves into the picture; --layered-p is the pinned scroll progress, 0 to 1. */
  /* Row option "Entrance": a layer appears or leaves with the scroll progress. The script owns `transform`, so these use
     opacity and the separate `translate` property. Short windows: a half-faded layer reads as a ghost. */
  .layered--track .layered-layer--fade-in { opacity: clamp(0, calc((var(--layered-p, 0) - .2) / .2), 1); }
  .layered--track .layered-layer--fade-out { opacity: clamp(0, calc((.6 - var(--layered-p, 0)) / .2), 1); }
  .layered--track .layered-layer--slide-away { translate: calc(var(--layered-p, 0) * -22%) 0; opacity: clamp(0, calc((.8 - var(--layered-p, 0)) / .2), 1); }
  /* Option "Focus pull": the far layers start soft and sharpen in three steps, not per frame (a scrolling blur repaints). */
  .layered--focus-pull.layered--track .layered-layer--far img { filter: blur(calc(round(down, (1 - var(--layered-p, 0)) * 3, 1) * 2px)); }
  .layered--track .layered-copy { opacity: calc(1 - var(--layered-p, 0) * 2.2); transform: translateY(calc(var(--layered-p, 0) * -3rem)); }
}
/* Native scroll timelines: where the browser has them, it drives the pinned scene itself and the script only adds the
   pointer. Same numbers as parallax.ts: zoom .45 and shift 10% of the stage for the nearest layer at normal strength,
   and a 5% hang while the picture enters. A layer is 112% of the stage, hence the / 1.12. The script path stays for
   browsers without timelines. --layered-p is registered so the timeline can animate it for everything that reads it. */
@property --layered-p { syntax: "<number>"; inherits: true; initial-value: 0; }
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .layered--short { --layered-s: .55; }
    .layered--normal { --layered-s: 1; }
    .layered--long { --layered-s: 1.55; }
    .layered--track { view-timeline: --layered block; view-timeline-inset: 65px 0px; animation: layered-progress linear both; animation-timeline: --layered; animation-range: contain 0% contain 100%; }
    .layered--track .layered-layer { animation: layered-travel linear both, layered-enter linear both; animation-composition: replace, add; animation-timeline: --layered, --layered; animation-range: contain 0% contain 100%, entry 0% entry 100%; }
    .layered--track .layered-layer--slide-away { animation-name: layered-travel-away, layered-enter; }
  }
}
@keyframes layered-progress { from { --layered-p: 0; } to { --layered-p: 1; } }
@keyframes layered-travel { from { scale: 1; translate: 0 0; } to { scale: calc(1 + .45 * var(--layered-s, 1) * var(--layered-d, 0)); translate: 0 calc(10% / 1.12 * var(--layered-s, 1) * var(--layered-d, 0)); } }
/* "Slide away" also moves the layer sideways; one animation owns translate, so its sideways part lives here too. */
@keyframes layered-travel-away { from { scale: 1; translate: 0 0; } to { scale: calc(1 + .45 * var(--layered-s, 1) * var(--layered-d, 0)); translate: -22% calc(10% / 1.12 * var(--layered-s, 1) * var(--layered-d, 0)); } }
@keyframes layered-enter { from { translate: 0 calc(5% / 1.12 * var(--layered-d, 0)); } to { translate: 0 0; } }
/* Order inside the stage: far layers 1, title behind the subject 2, nearer layers 3, scrim 4, copy 5.
   The stack has no z-index of its own, so its layers and the title share the stage's stacking context. */
.layered-stack { position: absolute; inset: 0; }
/* 6% overscan on every side hides a layer's cut edges while it moves. */
.layered-layer { position: absolute; inset: -6%; will-change: transform; }
.layered-layer img { display: block; width: 100%; height: 100%; object-fit: cover; }
/* Option "Mood": one colour wash over the whole picture, blended in. It sits above the layers and under the scrim and the
   copy, so the text keeps its colour. No filter on the stack: that would give it a stacking context and trap the title. */
.layered[class*="layered--mood-"] .layered-stage::after { content: ""; position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.layered--mood-dawn .layered-stage::after { background: linear-gradient(180deg, oklch(0.78 0.12 60), oklch(0.7 0.14 35)); mix-blend-mode: soft-light; opacity: .8; }
.layered--mood-moon .layered-stage::after { background: oklch(0.62 0.13 255); mix-blend-mode: color; opacity: .55; }
.layered--mood-sepia .layered-stage::after { background: oklch(0.55 0.07 70); mix-blend-mode: color; opacity: .85; }
/* Option "Ambient": one loop that runs by itself (fog, rain, a flickering light). It sits with the nearer layers, under the
   scrim and the copy. Off under reduced motion; the button pauses it (a loop over five seconds needs a stop). */
.layered-ambient, .layered-ambient-toggle { display: none; }
@media (prefers-reduced-motion: no-preference) {
  .layered-ambient { display: block; position: absolute; inset: 0; z-index: 3; pointer-events: none; }
  .layered-ambient[data-paused] { animation-play-state: paused; }
  .layered-ambient-toggle { display: block; position: absolute; z-index: 5; right: 1rem; bottom: 1rem; padding: .35rem .7rem; font: inherit; font-size: .8rem; color: var(--color-paper, #fff); background: oklch(0.17 0.014 255 / .7); border: 1px solid currentColor; border-radius: 2px; cursor: pointer; }
  .layered-ambient--fog { inset: 0 -100% 0 0; background: radial-gradient(ellipse 22% 30% at 12% 62%, oklch(0.9 0.01 250 / .5), transparent 70%), radial-gradient(ellipse 28% 24% at 38% 48%, oklch(0.9 0.01 250 / .4), transparent 70%), radial-gradient(ellipse 22% 30% at 62% 62%, oklch(0.9 0.01 250 / .5), transparent 70%), radial-gradient(ellipse 28% 24% at 88% 48%, oklch(0.9 0.01 250 / .4), transparent 70%); filter: blur(24px); animation: layered-fog 48s linear infinite; }
  .layered-ambient--rain { inset: -20% 0 0 -20%; background: repeating-linear-gradient(100deg, transparent 0 14px, oklch(0.95 0.01 250 / .16) 14px 15px, transparent 15px 37px); background-size: 220px 260px; animation: layered-rain .7s linear infinite; }
  .layered-ambient--flicker { background: radial-gradient(ellipse 60% 70% at 50% 45%, oklch(0.85 0.12 70), transparent 75%); mix-blend-mode: soft-light; animation: layered-flicker 7s steps(1, end) infinite; }
}
/* The fog pattern repeats at half the band's width, so a half-width shift loops without a jump. */
@keyframes layered-fog { to { transform: translateX(-50%); } }
@keyframes layered-rain { to { background-position: -46px 260px; } }
/* Under three changes a second, and small ones: a gas flame, not a flash. */
@keyframes layered-flicker { 0% { opacity: .55; } 9% { opacity: .35; } 14% { opacity: .6; } 41% { opacity: .5; } 47% { opacity: .28; } 53% { opacity: .58; } 78% { opacity: .45; } 100% { opacity: .55; } }
/* A layer with a sub-layer turns into it on scroll: the sub-layer sits right above it at the same depth and fades in
   over it, far layers first. Still, unpinned or under reduced motion, the picture holds its leading layers. Option
   "Time shift" adds a colour wash mid-way. */
.layered--shift .layered-layer--to { opacity: 0; }
.layered-sky { display: none; }
@media (prefers-reduced-motion: no-preference) {
  .layered--shift.layered--track .layered-layer { --layered-at: calc(.15 + var(--layered-d, 0) * .3); }
  .layered--shift.layered--track .layered-layer--to { opacity: clamp(0, calc((var(--layered-p, 0) - var(--layered-at)) / .22), 1); }
  .layered--shift.layered--track .layered-layer--from { opacity: clamp(0, calc((var(--layered-at) + .24 - var(--layered-p, 0)) * 40), 1); }
  .layered--shift.layered--track .layered-sky {
    display: block; position: absolute; inset: 0; z-index: 3; pointer-events: none; mix-blend-mode: soft-light;
    opacity: calc(.6 * clamp(0, min((var(--layered-p, 0) - .1) / .2, (.8 - var(--layered-p, 0)) / .25), 1));
  }
  .layered--shift-dusk .layered-sky { background: linear-gradient(180deg, oklch(0.62 0.16 300), oklch(0.74 0.17 45) 55%, oklch(0.6 0.15 25)); }
  .layered--shift-dawn .layered-sky { background: linear-gradient(180deg, oklch(0.84 0.09 80), oklch(0.78 0.12 20) 60%, oklch(0.7 0.1 330)); }
}
/* Option "Haze": the far layers sit back, slightly soft and dim. A fixed filter, so it costs one paint. */
.layered--haze .layered-layer--far img { filter: blur(3px) brightness(.8) saturate(.8); }
/* Row option "Small screens": a portrait screen shows the middle of the picture only; a layer that lives at a side is moved back in. */
@media (orientation: portrait) {
  .layered-layer--left img { object-position: 0% 50%; }
  .layered-layer--right img { object-position: 100% 50%; }
}
.layered-stage::before { content: ""; position: absolute; inset: 0; z-index: 4; pointer-events: none; background: linear-gradient(180deg, oklch(0.17 0.014 255 / .05) 0%, oklch(0.17 0.014 255 / .45) 55%, var(--color-ink) 98%); }
.layered-copy { position: relative; z-index: 5; padding: 2.5rem clamp(1rem, 4vw, 3rem) 2rem; max-width: 44rem; }
.layered-copy h2 { margin: 0 0 .5rem; }
.layered-title-back { position: absolute; z-index: 2; inset: 36% 0 auto; text-align: center; pointer-events: none; }
.layered-title-back h2 { margin: 0; font-size: clamp(2.6rem, 11vw, 10rem); line-height: .95; letter-spacing: .01em; text-transform: uppercase; color: var(--color-paper); }
/* Pages editing: the layers put together as one still picture, above the tiles. Not clickable: the tiles carry the fields. */
.layered-assembled { margin: 0; padding: 1rem clamp(1rem, 4vw, 3rem) 0; }
.layered-assembled-stack { position: relative; max-width: 44rem; overflow: hidden; border: 1px solid var(--color-rule); }
.layered-assembled-stack img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
.layered-assembled figcaption { font-size: .8rem; padding-top: .35rem; }
/* Pages editing: every layer and the flat picture side by side, so each image field can be clicked. */
.layered-edit { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1rem; padding: 1rem clamp(1rem, 4vw, 3rem) 0; }
.layered-edit-flat { margin: 1.25rem clamp(1rem, 4vw, 3rem) 0; padding-top: 1rem; border-top: 1px dashed var(--color-rule); max-width: 260px; box-sizing: content-box; }
.layered-edit-flat figcaption { font-size: .8rem; padding-top: .4rem; color: var(--color-smoke); }
.layered-tile { margin: 0; }
.layered-tile-group { min-width: 0; }
/* A sub-layer sits under the layer it belongs to, set in and marked, so it is not taken for a layer of its own. */
.layered-tile--sub { margin: .6rem 0 0 1rem; padding-left: .6rem; border-left: 2px solid var(--color-rule); }
.layered-tile img { display: block; width: 100%; height: auto; border: 1px solid var(--color-rule); background: repeating-conic-gradient(oklch(0.3 0 0) 0% 25%, oklch(0.24 0 0) 0% 50%) 50% / 16px 16px; }
.layered-tile figcaption { font-size: .8rem; padding-top: .35rem; }

/* Variants Flat and Layers: the picture taken apart, for explaining it. */
.layered-flat, .layered-apart { border-bottom: 0; }
.layered-flat-figure { width: var(--wrap, min(1240px, 100% - 2.5rem)); margin: 0 auto; }
.layered-flat-figure img { display: block; width: 100%; height: auto; border: 1px solid var(--color-rule); }
.layered-apart-view { width: var(--wrap, min(1240px, 100% - 2.5rem)); margin: 0 auto; container-type: inline-size; }
.layered-apart-stack { position: relative; width: 50cqw; margin: 8cqw auto 12cqw; transform: perspective(170cqw) rotateY(40deg) rotateX(-8deg); transform-style: preserve-3d; }
.layered-apart-plane {
  position: absolute; inset: 0; outline: 1px solid oklch(1 0 0 / .28); background: oklch(1 0 0 / .03);
  transform: translateZ(calc((var(--layered-i) - (var(--layered-n) - 1) / 2) * min(17cqw, 68cqw / max(1, var(--layered-n) - 1))));
}
.layered-apart-plane img { display: block; width: 100%; height: 100%; object-fit: cover; }
@media (prefers-reduced-motion: no-preference) {
  .layered-apart-stack, .layered-apart-plane { transition: transform 700ms var(--ease-out); }
}
/* Pointing at, tapping or tabbing to the stack puts it back together: the same planes, no gap, seen from the front. */
.layered-apart-view:is(:hover, :focus) .layered-apart-stack { transform: perspective(170cqw) rotateY(0deg) rotateX(0deg); }
.layered-apart-view:is(:hover, :focus) .layered-apart-plane { transform: translateZ(0); }
.layered-apart-tiles { list-style: none; width: var(--wrap, min(1240px, 100% - 2.5rem)); margin: 0 auto; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 1.25rem; }
.layered-apart-tile { margin: 0; }
.layered-apart-tile img { display: block; width: 100%; height: auto; border: 1px solid var(--color-rule); background: repeating-conic-gradient(oklch(0.3 0 0) 0% 25%, oklch(0.24 0 0) 0% 50%) 50% / 16px 16px; }
.layered-apart-tile figcaption { font-size: .85rem; padding-top: .45rem; color: var(--color-smoke); }
```

Notes on the stylesheet:

- **Native scroll timelines.** Where `animation-timeline: view()` is supported, a view timeline on the track animates `--layered-p` and each layer's `scale` and `translate`; `parallax.ts` then writes only the pointer offset through `transform`, so the two add up. Each layer carries its depth as `--layered-d`. Give the keyframes an explicit `from`: without it the animation starts from the current value, and a script writing the same property mixes in (measured: a quadratic curve instead of a straight one). One animation owns `translate`, so "Slide away" has its own travel keyframes. Measured in Chromium at desktop and phone size against the script: progress, scale, the entry hang, a fade-out entrance and the copy fade matched. **Not confirmed in Firefox or Safari.**
- **Sub-layer handover.** A `to` layer starts at opacity 0. Pinned with motion allowed, it fades in from `p = .15 + depth × .3` over `.22`, and its `from` layer drops to 0 once the `to` layer is whole, so far layers change first. The handover owns `opacity`, so an `Entrance` class on either of the two loses. Still, unpinned or under reduced motion, `to` layers stay hidden and the picture holds its leading layers.
- **`Time shift`.** One `.layered-sky` element with a `soft-light` gradient (dusk or dawn), peaking mid-way through the scroll. It exists only when the scene has a sub-layer and the option names a wash.

## Tests worth having

- The mapper keeps the order Edge returns and never more than the budget; a `Depth` value a row still carries is ignored.
- Depths spread evenly from the first row (0.15) to the last (1); a row without an image is skipped and the rest spread over the full range.
- Sub-layers: each is drawn right after its layer at the same depth, both marked; only the first is read; one without an image is skipped; a layer without an image is dropped with its sub-layer; a sub-layer gets its own row options; the wash appears only when `Time shift` names one.
- Editing mode: the assembled still picture (layers with an image, far to near), one tile per row including empty ones, sub-layer tiles under their layer, the flat image apart below the list; no moving stack, no track class.
- Variants: `Flat` shows the flat image alone and nothing without one; `Layers` shows each layer in the stack and as a tile with its place, and the default editing view in Pages; the map entry's `default` is undefined.
- `Title position = Behind subject` with two or more layers renders the title between the layers; with one layer it does not.
- The row options, `Atmosphere`, `Mood` and `Ambient` become classes; the defaults and unknown values add none.
- Motion `None` or `Pointer`: no track class, so the section keeps its normal height.
- `attachParallax`: a scroll sets a transform on the near layer and `--layered-p` on the track; under reduced motion it sets nothing; with native timelines it leaves the scroll alone and keeps the pointer. jsdom has no `matchMedia` and answers true to every `CSS.supports` question: stub both.
- A stylesheet test that the sticky rule sits inside the `no-preference` gate.
- Read the test runner's own exit code. A result read through a pipe hides a failing suite.
- One fixture captured from the real preview layout, so the payload shape is not invented.
