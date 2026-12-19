# Consent, CSP, submit and webhook safety

Status marks as in `SKILL.md`.

## 1. What happens before any interaction

When `Form` inserts the HTML, the form's own scripts start loading third-party resources at once. On a real form with only an email field and a checkbox, measured between about 20 and 100 ms after insertion and before any click or scroll (a follow-up reCAPTCHA file from `www.gstatic.com` a little later) **[confirmed 2026-12-18, real form]**:

| Host | What | When |
|---|---|---|
| `www.google.com`, `www.gstatic.com` | reCAPTCHA `api.js` | on load, also on a form without a reCAPTCHA field |
| `cdnjs.cloudflare.com` | a polyfill | on load |
| `cdn.jsdelivr.net` | phone-input script and stylesheet, an icon font | on load, also without a phone field |
| a forms assets host on `sitecorecloud.io` | images placed in the form | on load |
| `edge-platform.sitecorecloud.io` | the publisher (loads the form HTML) | on load, from the SDK `Form` |
| `edge-platform.sitecorecloud.io` | submit, file transfer | on submit or upload |
| `fonts.gstatic.com` | a font, seen on a live page after consent; which script asks for it was not traced | on load **[confirmed 2026-12-19, end-to-end]** |
| `ipapi.co`, `api.ipinfo.io` | country lookup by IP, named in the code for phone fields | NOT called on a form without a phone field; with one: **[unproven]** |

Each of these calls sends the visitor's IP address to a third party. Whether any of them sets cookies was not measured **[unproven]**. The SDK `Form` has no consent check of its own **[source: code]**.

**Rule: do not insert the form before consent.** On a published demo page with the wrapper below, a browser made no request to any of these hosts before consent; after the visitor accepted, the page called `www.google.com`, `www.gstatic.com`, `cdnjs.cloudflare.com`, `cdn.jsdelivr.net`, `fonts.gstatic.com` and the Forms platform host **[confirmed 2026-12-19, end-to-end]**.

**Pick the category from your app's consent model.** Which category covers these calls is the privacy owner's decision, and it must be one the app already has. Do not add a category for the form. Good candidates: the one that already covers third-party scripts, and one whose withdrawal reloads the page (inserted scripts cannot be unloaded). On the demo site that was `analytics`: it had no `functional` category, and the form's own events need analytics consent anyway. Record the choice and the reason in the product's decision log. The code below names the category in one place.

**Name the third parties on the privacy page** before the form goes live: the hosts above, and the webhook's receiver.

## 2. The consent wrapper and the event hold

The **event hold** is needed in every app. The real form's script sends `VIEWED` while `Form` is still inserting the markup: `Form` adds its listener 1 ms later, on every one of five live loads **[confirmed 2026-12-18, live site]**. So `VIEWED` reaches no listener even when the Events SDK is already running, and a consent-gated or deferred init (seconds later) loses it as well. On a live site with consent, the Forms dashboard then showed interactions and a submission but 0 views **[confirmed 2026-12-18, live site]**. The hold keeps `VIEWED` always, and the other events until init, then sends them one task after init, when `Form` listens. Unit-tested in a real head app (live order, hold, order, pass-through when ready, nothing without consent) **[confirmed 2026-12-18, unit tests]**; live, the hold sent one `FORM VIEWED` on every load: consent given on the page and five reloads with consent stored, six of six **[confirmed 2026-12-18, live site]**.

The **consent wrapper** below ran on a published demo page: no third-party request before consent, the form and its requests after **[confirmed 2026-12-19, end-to-end]**. Four things were added in that test, each now in the code: authors see the form in editing, preview and Design Library; an empty placeholder until hydration (the consent cookie is read in the browser, so the notice otherwise flashes for visitors who already agreed); a button that reopens the consent banner; and styling for the notice. Not tested: `next dev`, a locale switch in place (section 5).

What they rely on:

- `Form` is resolved from the client map that `src/Providers.tsx` passes to `SitecoreProvider` **[source: code]**; removing it from that map changed what rendered **[confirmed 2026-12-17, mock HTML]**. So replacing that one entry swaps the component without touching the generated files.
- `Form` listens for `form:engage` on its host div, in the bubbling phase **[source: code]**. A capturing listener on an element around it runs first and can stop the event (standard DOM order).
- Without `initContentSdk`, each forwarded event is an uncaught rejection `[IE-002]` **[confirmed 2026-12-17, mock HTML]**, and the event is gone: `initContentSdk` does not replay it.

The files live outside `src/components/`, because every file there becomes a rendering, and a file named `Form` breaks the generated map.

```ts
// src/lib/forms/events-ready.ts
let ready = false;
let resolveReady: () => void = () => {};
const readyPromise = new Promise<void>((r) => { resolveReady = r; });
/** Call right after initContentSdk(...) resolves in the consent-gated Bootstrap. */
export const markEventsReady = () => { ready = true; resolveReady(); };
export const eventsReady = () => ready;
export const whenEventsReady = () => readyPromise;
```

```ts
// src/lib/forms/form-event-hold.ts
import { eventsReady, whenEventsReady } from './events-ready';

/** Holds form:engage until init has finished, then sends each held event again, in order. */
export function installFormEventHold(root: EventTarget): () => void {
  const replays = new WeakSet<Event>();
  let held: { target: EventTarget; detail: unknown }[] = [];
  let active = true;
  const onEngage = (e: Event) => {
    if (replays.has(e) || !e.target) return;
    const name = (e as CustomEvent).detail?.name;
    // VIEWED fires before Form listens, so it is always held; the visitor's events pass once ready,
    // unless something is still held (nothing may overtake a waiting VIEWED).
    if (eventsReady() && name !== 'VIEWED' && held.length === 0) return;
    e.stopPropagation(); // capture phase: before the SDK listener on the host div
    held.push({ target: e.target, detail: (e as CustomEvent).detail });
    if (held.length === 1) whenEventsReady().then(() => setTimeout(flush, 0)); // one task later: Form has subscribed
  };
  const flush = () => {
    if (!active) return;
    const queue = held; held = [];
    for (const { target, detail } of queue) {
      if (target instanceof Node && !target.isConnected) continue;
      const replay = new CustomEvent('form:engage', { bubbles: true, detail });
      replays.add(replay);
      target.dispatchEvent(replay);
    }
  };
  root.addEventListener('form:engage', onEngage, true);
  return () => { active = false; held = []; root.removeEventListener('form:engage', onEngage, true); };
}
```

```tsx
// src/lib/forms/ConsentGatedForm.tsx
'use client';
import { useEffect, useRef, useSyncExternalStore, type ComponentProps } from 'react';
import { Form, useSitecore } from '@sitecore-content-sdk/nextjs';
import { useAllows, openConsentSettings } from 'src/lib/consent/consent-store';
import { installFormEventHold } from './form-event-hold';

type FormProps = ComponentProps<typeof Form>;
const noop = () => () => {};
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

export default function ConsentGatedForm(props: FormProps) {
  const { page } = useSitecore();
  const hydrated = useHydrated();
  const allowed = useAllows('analytics'); // a category your consent model HAS; record which and why
  const holdRef = useRef<HTMLDivElement>(null);
  const styles = props.params.styles?.trimEnd();
  const authoring = page.mode.isEditing || page.mode.isPreview || page.mode.isDesignLibrary;

  // Hold form:engage until the Events SDK is ready (dev, preview, no consent, init still running).
  useEffect(() => {
    const el = holdRef.current;
    return el ? installFormEventHold(el) : undefined;
  }, [allowed, authoring]);

  if (!authoring && !hydrated) {
    // Consent is unknown until hydration: an empty host, like the SDK Form's own server render.
    return <div className={styles} data-form-gate="pending" />;
  }
  if (!authoring && !allowed) {
    return (
      <div className={styles} data-form-gate="consent">
        {/* Texts from the Sitecore Dictionary in a real app, with a literal default. */}
        <p className="form-gate-note">This form loads services from other providers. Allow them to see the form.</p>
        <button type="button" className="form-gate-action" onClick={openConsentSettings}>Privacy settings</button>
      </div>
    );
  }
  return (
    <div ref={holdRef}>
      <Form key={`${page.locale}:${props.params.FormId}`} {...props} />
    </div>
  );
}
```

```tsx
// src/Providers.tsx: replace only the Form entry of the generated client map
import components from '.sitecore/component-map.client';
import ConsentGatedForm from 'src/lib/forms/ConsentGatedForm';

const componentMap = new Map(components).set('Form', ConsentGatedForm);
// …and pass componentMap={componentMap} to SitecoreProvider instead of components.
```

Notes:

- `useAllows` and `openConsentSettings` come from the consent store of `content-sdk-tracking-consent`. Call `markEventsReady()` in that skill's Bootstrap, right after `initContentSdk(...)`.
- **Check that the notice can reopen the banner.** An app with its own consent store may have no `openConsentSettings`. The demo app added one: the function dispatches a window event (`window.dispatchEvent(new Event('<app>:consent-open'))`) and the banner listens for it and opens its category choice. The banner should ignore it in editing and preview, where it is not interactive.
- **Style the notice.** The form's base theme does not reach it (no `form[data-formid]` yet). Keep it small: the same width and padding as the form, muted text, the site's button style, and a `min-height` on `[data-form-gate="pending"]` so the page does not jump when the form or notice arrives.
- In editing, preview and Design Library the form renders without the gate, so authors see it. `Form` sends no events in editing **[confirmed 2026-12-17, mock HTML]**, but the third-party calls still happen in the editor.
- A `VIEWED` that fires before init has finished is held and sent after init. Never just drop it: dropping was this skill's first advice and loses every view. Without consent, or in `next dev` and preview, init never runs and nothing is sent.
- Without the consent wrapper (the form allowed for everyone), install the hold once on `document` from a small client component next to Bootstrap: same function, `installFormEventHold(document)`.
- On a change from granted to denied, reload the page, as `content-sdk-tracking-consent` prescribes: inserted scripts cannot be unloaded.
- The extra wrapper `div` sits outside the host div; `params.styles` still lands on the host.

## 3. Content Security Policy

Neither scaffold template sets a CSP **[source: code]**. If you add one, the form needs:

| Directive | Allow | Status |
|---|---|---|
| `connect-src` | `https://edge-platform.sitecorecloud.io` (publisher, submit, events); `https://ipapi.co https://api.ipinfo.io` only if a form has a phone field | load: confirmed 2026-12-17, mock HTML (a missing entry stops the load); hosts: confirmed 2026-12-18, real form |
| `script-src` | inline scripts: `'nonce-…' 'strict-dynamic'` or `'unsafe-inline'`; with `'unsafe-inline'` also `https://www.google.com https://www.gstatic.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com`. A nonce WITHOUT `'strict-dynamic'` blocks the form's script | confirmed 2026-12-18 at load, independent review (real form); mock HTML run 2026-12-17 agrees |
| `style-src` | `'unsafe-inline'` (the form's `<style>` elements are inserted by `innerHTML`, so a nonce cannot be applied) and `https://cdn.jsdelivr.net` | confirmed 2026-12-18 at load, independent review (real form) |
| `font-src` | `https://cdn.jsdelivr.net` | confirmed 2026-12-18 at load, independent review (real form) |
| `img-src` | the forms assets host that `scripts/probe-publisher.sh` lists (`forms-assets-*.sitecorecloud.io`) | confirmed 2026-12-18 at load, independent review (real form) |
| `frame-src` | `https://www.google.com` when a reCAPTCHA challenge shows | unproven (no challenge ran) |

"At load" means: the real form rendered under each of the two policies (nonce with `'strict-dynamic'`, or `'unsafe-inline'` with the host list) with no CSP violation, `VIEWED` fired and reCAPTCHA loaded. A submit under either policy was not tested **[unproven]**.

Inline event handlers in the markup would need `'unsafe-inline'` even with `'strict-dynamic'` **[confirmed 2026-12-17, mock HTML]**; the real markup had none **[confirmed 2026-12-18, real form]**. Take the host list from `scripts/probe-publisher.sh` for each form: it can differ per form and field type.

## 4. Submit facts and the webhook receiver

What the real system did **[confirmed 2026-12-18, real form]**:

- The browser posts `application/json` `{"Data":"<json string>"}` straight to `https://edge-platform.sitecorecloud.io/v1/forms/data/<form id>?sitecoreContextId=<public id>`. Inside `Data`: one key per field (`<type>_<short id>`), a `signature_<form id>` value taken from the public markup, and `domain` (the page host). The head app is not in the path, so it cannot validate or enrich the data.
- The answer is `{"isSuccessful":true,"responseContent":"<the webhook's own answer body>"}`. **The webhook's answer body reaches the visitor's browser.**
- A submission from a foreign origin (a blank test page holding the markup) was accepted; `access-control-allow-origin: *`. The signature is a fixed value printed in the markup, so it proves nothing about the sender. Without a reCAPTCHA field there is no bot gate.
- The public context id is written into the form HTML. It is public by design; a cached copy of the HTML carries it.

What the webhook receives, measured with a receiver of our own on a real submission **[confirmed 2026-12-18, real form]**:

- One `POST`, `content-type: application/json`, `accept: application/json`.
- Authentication as configured: with API key auth the key arrived in an `x-api-key` header. No header signs the body, so the configured authentication is the only proof that the call comes from Sitecore.
- Sitecore headers: `x-formid` (with region suffix), `x-formname` (the form's name in the builder, not its title), `x-invocation-id`, `traceparent`/`tracestate`.
- Visitor data in headers: `user-agent` is the visitor's browser, `referer` the origin of the page the form sat on. Treat both as personal data in logs.
- Body: flat JSON, one key per field Name (the builder's Name, not the default `<type>_<short id>` once renamed). Text arrives as strings, check boxes as booleans, a select as the option value, a hidden field with its prefill. Plus `g-recaptcha-response` (the visitor's token, about 2.6 KB, when the form has reCAPTCHA) and `domain` (the page host). The `signature_…` value is not passed on.

When the webhook fails, measured with the receiver answering on purpose **[confirmed 2026-12-18, real form]**:

| Webhook answer | Calls | Visitor sees |
|---|---|---|
| 500 at once | 1, no retry within 4 minutes | the fail message; fields stay filled, a second click resends |
| 200 after 25 s | 1 | waits 25 to 30 s with no other feedback, then the success message |
| no answer for 120 s | 1, no retry within 4 minutes | after a long wait, the fail message |
| 400 with its own message body | 1 | the builder's fail message; the receiver's text is not shown |

So: **there is no retry and no queue.** A submission the receiver does not accept is lost unless the visitor clicks again. Answer fast (accept, store, answer 200, then do slow work), keep the receiver highly available, and write a fail message that asks the visitor to try again. Sitecore's exact timeout lies between 25 and 120 seconds **[unproven]**.

A submission that fails reCAPTCHA never reaches the webhook; the form shows "reCAPTCHA validation failed" **[confirmed 2026-12-18, real form]**. Repeated test submissions from one browser can trip it; reload and wait before the next test.

Not measured **[unproven]**: the `"test": true` flag from "Test webhook", a retry later than 4 minutes, file uploads, "Include metadata".

**What a webhook receiver must do** (building one is not covered by this skill): require the authentication configured in the builder (OAuth2, Basic or API key) so only Sitecore can call it; treat every field and `domain` as untrusted input from anyone on the internet; validate type, length and format of every field and reject the rest; expect empty, duplicate and bot submissions and rate-limit; keep the reCAPTCHA token out of storage and logs (the secret to verify it is Sitecore's, not yours **[confirmed 2026-12-18]**: the builder has no key setting); recognise `"test": true` payloads from the builder's "Test webhook" **[source: docs]**; fetch each uploaded file before answering success, because the docs say files are deleted immediately after a successful webhook delivery (otherwise within 24 hours of upload if the form was submitted, within an hour of upload if not) **[source: docs]**; and answer with a short fixed body that carries no data from your systems, because that body is shown to the browser.

**A spreadsheet as the store** (a demo or a small site) worked as: Sitecore → your own receiver (checks the key, answers) → a Google Apps Script web app that appends one row per entry **[confirmed 2026-12-18, real form]**. Point Sitecore at the receiver, not at the script: the script cannot read the auth header, and it answers a POST with a redirect. In the script, store values that start with `=`, `+`, `-` or `@` as text, or a visitor can plant a working formula. On a Google Workspace account the web app must be deployed with access "Anyone"; a domain-only deployment answers 401 to the receiver. Answer Sitecore with an error when the row was not written, so the visitor sees the fail message instead of losing the entry silently.

## 5. Probing the wrapper and the hold

1. Scratch scaffold, `next build && next start`, desktop user agent, the consent assets installed.
2. No consent: the page must make no request to any host in section 1, and show the notice. Done on a published page 2026-12-19.
3. Consent granted, Bootstrap initialised: one FORM `VIEWED` POST after the init, no page error, and a form view on the Forms dashboard. The requests after consent: done 2026-12-19; the POST: confirmed for the hold, 2026-12-18.
4. `next dev` or draft mode: the form works, no uncaught `[IE-002]`, no FORM POST.
5. Switch the locale in place: the form text follows.

Steps 4 and 5 are still open: until they have run, say so in any plan or review that relies on them.
