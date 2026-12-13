# Layered image: head-app reference

The code behind the rules in `SKILL.md`, as it ran on a Next.js App Router head app (measured 2026-12-12). Paths and the three colour variables are examples: fit them to the app. The 65px offset is that app's sticky header height; use your own, or 0.

Five files:

| File | Kind | Job |
|---|---|---|
| `layered-image-query.ts` | plain module | maps the ComponentQuery payload, depth steps to factors, sorts rows far to near |
| `parallax.ts` | plain module | travel maths and the scroll and pointer listeners |
| `layer-stack.tsx` | client component | attaches `parallax.ts` to the stack, cleans up on unmount |
| `LayeredImage.tsx` | server component | the rendering: assembled preview and editing tiles, or the pinned stage |
| `layered.css` | stylesheet | track, sticky stage, stacking order, editing tiles |

If the app's image component needs props a Server Component cannot pass (a function or a RegExp loader), wrap it in a small client component and use that instead of `NextImage` below.

## layered-image-query.ts

```ts
import type { Field, ImageField, RichTextField } from '@sitecore-content-sdk/nextjs';

/** One layer row as the Integrated GraphQL ComponentQuery aliases it. */
export interface LayerRow {
  image?: { jsonValue?: ImageField };
  depth?: { jsonValue?: Field<string> };
  smallScreens?: { jsonValue?: Field<string> };
  entrance?: { jsonValue?: Field<string> };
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

/** The dropdown's steps: 1 is the farthest layer, 8 the nearest. */
export const DEPTH_STEPS = 8;
/** How far a layer travels, 0 (still) to 1 (nearest). The words are the first model's values and still resolve. */
export const DEPTH = { Far: 0.15, Mid: 0.55, Near: 1 } as const;
export type DepthName = keyof typeof DEPTH;

export const layerDepth = (row: LayerRow): number => {
  const value = String(row.depth?.jsonValue?.value ?? '').trim();
  const step = Number(value);
  if (value && Number.isInteger(step) && step >= 1 && step <= DEPTH_STEPS) {
    return Math.round((DEPTH.Far + ((step - 1) / (DEPTH_STEPS - 1)) * (DEPTH.Near - DEPTH.Far)) * 100) / 100;
  }
  return DEPTH[value as DepthName] ?? DEPTH.Mid;
};
/** Row options (dropdowns) to the class each one adds; an empty or unknown value adds none. */
const FRAMING: Record<string, string> = { Left: 'layered-layer--left', Right: 'layered-layer--right' };
const ENTRANCE: Record<string, string> = { 'Fade in': 'layered-layer--fade-in', 'Fade out': 'layered-layer--fade-out', 'Slide away': 'layered-layer--slide-away' };
export const layerOptions = (row: LayerRow): string =>
  [FRAMING[String(row.smallScreens?.jsonValue?.value ?? '')], ENTRANCE[String(row.entrance?.jsonValue?.value ?? '')]].filter(Boolean).join(' ');
export const layerHasImage = (row: LayerRow): boolean => !!row.image?.jsonValue?.value?.src;

export function layeredImage(fields: unknown) {
  const ds = (fields as LayeredImageFields | undefined)?.data?.datasource;
  return {
    fallback: ds?.fallbackImage?.jsonValue,
    title: ds?.title?.jsonValue,
    text: ds?.text?.jsonValue,
    // Far to near, tree order within one depth: rows without a sort order arrive by name, not as authored.
    rows: (ds?.children?.results ?? []).slice(0, LAYER_BUDGET).sort((a, b) => layerDepth(a) - layerDepth(b)),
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

const clamp = (n: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, n));
/** How far a layer hangs below its place while the picture enters the viewport, as a share of the stage height. */
const ENTRY = 0.05;

/**
 * Moves each child that carries `data-depth` (0 far, 1 near) with scroll and with the pointer.
 * Scroll: `track` is the tall section the stage is pinned in; progress 0..1 over the pinned distance scales
 * and lowers each layer by its depth, and is published as `--layered-p` on the track for the copy.
 * Transforms are a pure function of scroll and pointer position. Holds still under reduced motion,
 * gives no pointer motion without a fine pointer, and returns its own cleanup.
 */
export function attachParallax(root: HTMLElement, track: HTMLElement, { pointerX, pointerY, zoom, shift }: ParallaxTravel): () => void {
  const layers = [...root.querySelectorAll<HTMLElement>('[data-depth]')];
  if (!layers.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const usePointer = (pointerX !== 0 || pointerY !== 0) && matchMedia('(pointer: fine)').matches;
  const useScroll = zoom !== 0 || shift !== 0;
  let px = 0, py = 0, p = 0, entry = 0, stageH = 0, queued = false;

  const draw = () => {
    queued = false;
    for (const el of layers) {
      const d = Number(el.dataset.depth) || 0;
      const y = -py * pointerY * d + (p * shift + entry * ENTRY) * stageH * d;
      el.style.transform = `translate3d(${(-px * pointerX * d).toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(1 + p * zoom * d).toFixed(4)})`;
    }
    track.style.setProperty('--layered-p', p.toFixed(3));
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

## LayeredImage.tsx

```tsx
import { JSX } from 'react';
import { NextImage, RichText, Text } from '@sitecore-content-sdk/nextjs';
import { ComponentWithContextProps } from 'lib/component-props';
import { DEPTH, layeredImage, layerDepth, layerHasImage, layerOptions } from 'lib/sitecore/layered-image-query';
import { LayerStack } from 'src/ui/layered-image/layer-stack';
import { scrolls, type Motion } from 'src/ui/layered-image/parallax';

/** A 16:9 canvas cropped by object-fit: cover is wider than a portrait viewport. */
const SIZES = '(orientation: portrait) 178vh, 100vw';

const MOTION: Record<string, Motion> = { Both: 'both', Pointer: 'pointer', Scroll: 'scroll', None: 'none' };
const ATMOSPHERE: Record<string, string> = { Haze: ' layered--haze', 'Focus pull': ' layered--focus-pull' };
const STRENGTH: Record<string, { travel: number; track: string }> = {
  Subtle: { travel: 0.55, track: 'layered--short' },
  Normal: { travel: 1, track: 'layered--normal' },
  Strong: { travel: 1.55, track: 'layered--long' },
};

/** One picture made of depth layers; rows are the datasource's children. */
export const Default = ({ rendering, params, page }: ComponentWithContextProps): JSX.Element => {
  const editing = page.mode.isEditing;
  const { fallback, title, text, rows } = layeredImage(rendering.fields);
  const layers = rows.filter((r) => editing || layerHasImage(r));
  const hasFallback = !!fallback?.value?.src;
  if (!editing && layers.length === 0 && !hasFallback) return <></>;

  const copy = (editing || title?.value || text?.value) && (
    <div className="layered-copy">
      <Text field={title} tag="h2" />
      <RichText field={text} />
    </div>
  );

  // Pages: stacked layers cover each other, so only the top one could be clicked. Lay them out side by side.
  if (editing) {
    // The tiles show the parts; this still stack shows what they add up to. Plain images: the fields are edited on the tiles.
    const stacked = layers.filter(layerHasImage);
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
          {layers.map((row, i) => (
            <figure className="layered-tile" key={i}>
              <NextImage field={row.image?.jsonValue} sizes="240px" />
              <figcaption>
                Layer {i + 1} · depth {row.depth?.jsonValue?.value}
              </figcaption>
            </figure>
          ))}
          <figure className="layered-tile">
            <NextImage field={fallback} sizes="240px" />
            <figcaption>Flat image · optional</figcaption>
          </figure>
        </div>
        {copy}
      </section>
    );
  }

  const motion = MOTION[params.Motion] ?? 'both';
  // "Behind subject": the title sits between the far layers and the rest, so the nearer layers pass over it.
  const farCount = Math.max(1, layers.filter((r) => layerDepth(r) <= DEPTH.Far).length);
  const titleBehind = params['Title position'] === 'Behind subject' && layers.length > 1 && !!title?.value;
  const strength = STRENGTH[params.Strength] ?? STRENGTH.Normal;
  // The flat image is optional. With one, its alt names the picture; without, the layers' own alts do, far to near.
  const flatAlt = typeof fallback?.value?.alt === 'string' ? fallback.value.alt : '';
  const layerAlts = layers.map((r) => r.image?.jsonValue?.value?.alt).filter((a): a is string => typeof a === 'string' && a.trim() !== '');
  const alt = flatAlt || layerAlts.join(', ');
  const pinned = layers.length > 0 && scrolls(motion);
  const atmosphere = layers.length > 1 ? (ATMOSPHERE[params.Atmosphere] ?? '') : '';
  const layerClass = (row: (typeof layers)[number], i: number) => ['layered-layer', i < farCount && 'layered-layer--far', layerOptions(row)].filter(Boolean).join(' ');

  return (
    <section className={(pinned ? `layered layered--track ${strength.track}` : 'layered') + atmosphere}>
      <div className="layered-stage">
        <LayerStack motion={layers.length > 0 ? motion : 'none'} strength={strength.travel} label={layers.length > 0 ? alt : undefined}>
          {layers.length > 0 ? (
            layers.map((row, i) => (
              <div className={layerClass(row, i)} data-depth={layerDepth(row)} style={{ zIndex: i < farCount ? 1 : 3 }} key={i}>
                <NextImage field={row.image?.jsonValue} sizes={SIZES} {...(i === 0 ? { preload: true, fetchPriority: 'high' } : { loading: 'eager' })} />
              </div>
            ))
          ) : (
            <div className="layered-layer">
              <NextImage field={fallback} sizes={SIZES} preload fetchPriority="high" />
            </div>
          )}
        </LayerStack>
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

## layered.css

```css
/* Layered image: one picture made of depth layers. The stage is the picture; copy sits over it. */
.layered { position: relative; border-bottom: 1px solid var(--rule, #3a3f4a); }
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
  /* Row option "Entrance". The script owns `transform`, so these use opacity and the separate `translate` property.
     Short windows: a half-faded layer reads as a ghost. */
  .layered--track .layered-layer--fade-in { opacity: clamp(0, calc((var(--layered-p, 0) - .2) / .2), 1); }
  .layered--track .layered-layer--fade-out { opacity: clamp(0, calc((.6 - var(--layered-p, 0)) / .2), 1); }
  .layered--track .layered-layer--slide-away { translate: calc(var(--layered-p, 0) * -22%) 0; opacity: clamp(0, calc((.8 - var(--layered-p, 0)) / .2), 1); }
  /* Option "Focus pull": the far layers sharpen in three steps, not per frame (a scrolling blur repaints). */
  .layered--focus-pull.layered--track .layered-layer--far img { filter: blur(calc(round(down, (1 - var(--layered-p, 0)) * 3, 1) * 2px)); }
  .layered--track .layered-copy { opacity: calc(1 - var(--layered-p, 0) * 2.2); transform: translateY(calc(var(--layered-p, 0) * -3rem)); }
}
/* Order inside the stage: far layers 1, title behind the subject 2, nearer layers 3, scrim 4, copy 5.
   The stack has no z-index of its own, so its layers and the title share the stage's stacking context. */
.layered-stack { position: absolute; inset: 0; }
/* 6% overscan on every side hides a layer's cut edges while it moves. */
.layered-layer { position: absolute; inset: -6%; will-change: transform; }
.layered-layer img { display: block; width: 100%; height: 100%; object-fit: cover; }
/* Option "Haze": the far layers sit back, slightly soft and dim. A fixed filter, so it costs one paint. */
.layered--haze .layered-layer--far img { filter: blur(3px) brightness(.8) saturate(.8); }
/* Row option "Small screens": a portrait screen keeps the middle of the picture; a layer at a side is moved back in. */
@media (orientation: portrait) {
  .layered-layer--left img { object-position: 0% 50%; }
  .layered-layer--right img { object-position: 100% 50%; }
}
.layered-stage::before { content: ""; position: absolute; inset: 0; z-index: 4; pointer-events: none; background: linear-gradient(180deg, oklch(0.17 0.014 255 / .05) 0%, oklch(0.17 0.014 255 / .45) 55%, var(--ink, #14171c) 98%); }
.layered-copy { position: relative; z-index: 5; padding: 2.5rem clamp(1rem, 4vw, 3rem) 2rem; max-width: 44rem; }
.layered-copy h2 { margin: 0 0 .5rem; }
.layered-title-back { position: absolute; z-index: 2; inset: 36% 0 auto; text-align: center; pointer-events: none; }
.layered-title-back h2 { margin: 0; font-size: clamp(2.6rem, 11vw, 10rem); line-height: .95; letter-spacing: .01em; text-transform: uppercase; color: var(--paper, #f3efe6); }
/* Pages editing: the layers put together as one still picture, above the tiles. Not clickable: the tiles carry the fields. */
.layered-assembled { margin: 0; padding: 1rem clamp(1rem, 4vw, 3rem) 0; }
.layered-assembled-stack { position: relative; max-width: 44rem; overflow: hidden; border: 1px solid var(--rule, #3a3f4a); }
.layered-assembled-stack img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
.layered-assembled figcaption { font-size: .8rem; padding-top: .35rem; }
/* Pages editing: every layer and the flat picture side by side, so each image field can be clicked. */
.layered-edit { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1rem; padding: 1rem clamp(1rem, 4vw, 3rem) 0; }
.layered-tile { margin: 0; }
.layered-tile img { display: block; width: 100%; height: auto; border: 1px solid var(--rule, #3a3f4a); background: repeating-conic-gradient(oklch(0.3 0 0) 0% 25%, oklch(0.24 0 0) 0% 50%) 50% / 16px 16px; }
.layered-tile figcaption { font-size: .8rem; padding-top: .35rem; }
```

## Mood and Ambient

Two placement dropdowns, both read as plain words from `params`. Unknown or missing values add nothing.

```tsx
const MOOD: Record<string, string> = { 'Warm dawn': ' layered--mood-dawn', 'Cold moonlight': ' layered--mood-moon', 'Old photograph': ' layered--mood-sepia' };
// Whole class names in the map, so a check that every class used in code exists in the stylesheet can see them.
const AMBIENT: Record<string, string> = { 'Drifting fog': 'layered-ambient--fog', Rain: 'layered-ambient--rain', 'Flickering light': 'layered-ambient--flicker' };
// on the section: className={... + (MOOD[params.Mood] ?? '')}
// inside the stage, after the stack: {AMBIENT[params.Ambient] && layers.length > 0 && <Ambient kind={AMBIENT[params.Ambient]} />}
```

```tsx
'use client';
import { useState } from 'react';

/** The self-running layer of a scene and its pause button: a loop that starts by itself needs a way to stop it. */
export function Ambient({ kind }: { kind: string }) {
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

```css
/* Mood: one wash above the layers, under the scrim and the copy. */
.layered[class*="layered--mood-"] .layered-stage::after { content: ""; position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.layered--mood-dawn .layered-stage::after { background: linear-gradient(180deg, oklch(0.78 0.12 60), oklch(0.7 0.14 35)); mix-blend-mode: soft-light; opacity: .8; }
.layered--mood-moon .layered-stage::after { background: oklch(0.62 0.13 255); mix-blend-mode: color; opacity: .55; }
.layered--mood-sepia .layered-stage::after { background: oklch(0.55 0.07 70); mix-blend-mode: color; opacity: .85; }
/* Ambient: hidden unless motion is allowed. */
.layered-ambient, .layered-ambient-toggle { display: none; }
@media (prefers-reduced-motion: no-preference) {
  .layered-ambient { display: block; position: absolute; inset: 0; z-index: 3; pointer-events: none; }
  .layered-ambient[data-paused] { animation-play-state: paused; }
  .layered-ambient-toggle { display: block; position: absolute; z-index: 5; right: 1rem; bottom: 1rem; }
  /* The fog pattern repeats at half the band's width, so a half-width shift loops without a jump. */
  .layered-ambient--fog { inset: 0 -100% 0 0; background: radial-gradient(ellipse 22% 30% at 12% 62%, oklch(0.9 0.01 250 / .5), transparent 70%), radial-gradient(ellipse 28% 24% at 38% 48%, oklch(0.9 0.01 250 / .4), transparent 70%), radial-gradient(ellipse 22% 30% at 62% 62%, oklch(0.9 0.01 250 / .5), transparent 70%), radial-gradient(ellipse 28% 24% at 88% 48%, oklch(0.9 0.01 250 / .4), transparent 70%); filter: blur(24px); animation: layered-fog 48s linear infinite; }
  .layered-ambient--rain { inset: -20% 0 0 -20%; background: repeating-linear-gradient(100deg, transparent 0 14px, oklch(0.95 0.01 250 / .16) 14px 15px, transparent 15px 37px); background-size: 220px 260px; animation: layered-rain .7s linear infinite; }
  .layered-ambient--flicker { background: radial-gradient(ellipse 60% 70% at 50% 45%, oklch(0.85 0.12 70), transparent 75%); mix-blend-mode: soft-light; animation: layered-flicker 7s steps(1, end) infinite; }
}
@keyframes layered-fog { to { transform: translateX(-50%); } }
@keyframes layered-rain { to { background-position: -46px 260px; } }
@keyframes layered-flicker { 0% { opacity: .55; } 9% { opacity: .35; } 14% { opacity: .6; } 41% { opacity: .5; } 47% { opacity: .28; } 53% { opacity: .58; } 78% { opacity: .45; } 100% { opacity: .55; } }
```

## Native scroll timelines

Where the browser has view timelines, the stylesheet drives the pinned scroll and the script only adds the pointer. Same numbers as `parallax.ts`. Each layer carries its depth as a style value: `style={{ '--layered-d': layerDepth(row) }}`.

```css
/* Registered, so the timeline can animate it for everything that reads it (entrances, focus pull, copy). */
@property --layered-p { syntax: "<number>"; inherits: true; initial-value: 0; }
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .layered--short { --layered-s: .55; }
    .layered--normal { --layered-s: 1; }
    .layered--long { --layered-s: 1.55; }
    /* `contain` on a subject taller than the viewport is exactly the pinned distance; the inset is the sticky header. */
    .layered--track { view-timeline: --layered block; view-timeline-inset: 65px 0px; animation: layered-progress linear both; animation-timeline: --layered; animation-range: contain 0% contain 100%; }
    .layered--track .layered-layer { animation: layered-travel linear both, layered-enter linear both; animation-composition: replace, add; animation-timeline: --layered, --layered; animation-range: contain 0% contain 100%, entry 0% entry 100%; }
  }
}
@keyframes layered-progress { from { --layered-p: 0; } to { --layered-p: 1; } }
/* A layer is 112% of the stage (6% overscan each side), hence the / 1.12. */
@keyframes layered-travel { from { scale: 1; translate: 0 0; } to { scale: calc(1 + .45 * var(--layered-s, 1) * var(--layered-d, 0)); translate: 0 calc(10% / 1.12 * var(--layered-s, 1) * var(--layered-d, 0)); } }
@keyframes layered-enter { from { translate: 0 calc(5% / 1.12 * var(--layered-d, 0)); } to { translate: 0 0; } }
```

```ts
export const nativeScroll = (): boolean => typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline: view()');
// in attachParallax: const useScroll = (zoom !== 0 || shift !== 0) && !nativeScroll();  and write --layered-p only when useScroll.
```

- The CSS uses `scale` and `translate`, the script `transform`, so the pointer offset and the scroll travel add up without either overwriting the other.
- **Give the keyframes an explicit `from`.** Without it the animation starts from the element's current value, and if a script also writes that property the two mix (measured: a quadratic curve instead of a straight one).
- One animation owns `translate`. An effect that also moves the layer, such as a sideways slide-away, needs its own keyframes that carry both parts.
- Measured in Chromium at desktop and phone size with the script made to stand down: progress, scale, the entry hang, a fade-out entrance and the copy fade all matched. **Not confirmed in Firefox or Safari**, and no frame times were taken: check both before relying on it.

## Tests worth having

- The mapper returns rows far to near whatever order the payload has, and never more than the budget.
- Editing mode: one tile per row plus the flat image, the assembled still picture above them (only rows that have an image, far to near), no moving stack, no track class.
- `Title position = Behind subject` with two or more layers renders the title element between the layers; with one layer it does not.
- The row options and `Atmosphere` become classes; the defaults, an unknown value and a single layer add none.
- Motion `None` or `Pointer`: no track class, so the section keeps its normal height.
- `attachParallax`: a scroll sets a transform on the near layer and `--layered-p` on the track; under reduced motion it sets nothing. jsdom has no `matchMedia`: stub it.
- A stylesheet test that the sticky rule sits inside the `no-preference` gate.
- With the native path: jsdom answers true to every `CSS.supports` question, so stub it false for the script tests and true for one test that proves the script then leaves the scroll alone.
- Read the test runner's own exit code. A result read through a pipe hides a failing suite.
- One fixture captured from the real preview layout, so the payload shape is not invented.
