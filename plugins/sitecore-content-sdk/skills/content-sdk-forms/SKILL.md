---
name: content-sdk-forms
description: "SitecoreAI Forms in a Content SDK App Router app: Forms or coded form, builder work order, placing Form and FormId, consent, CSP, events, submit safety. Use when a page needs a form or a form misbehaves. Not coding a form component."
license: Apache-2.0
compatibility: "@sitecore-content-sdk/nextjs 2.5.2, react 2.5.1, content 2.4.1 (local probes 2026-12-17, re-run 2026-12-18), Next.js 16 App Router; real-form probes on a SitecoreAI environment 2026-12-18; end-to-end test on one demo site 2026-12-19. Version floors: context id header from content 2.4.0, page language from content 2.3.0. Scripts: Node 18+, bash and curl; browser probes need Playwright."
metadata:
  author: Christian Hahn
  version: "0.3.0"
  verified_against: "@sitecore-content-sdk/nextjs@2.5.2, @sitecore-content-sdk/react@2.5.1, @sitecore-content-sdk/content@2.4.1"
  verified_on: "2026-12-19"
  verified: "2026-12-18 against the versions above; 19 local probes (13 with mock form HTML), 9 probes on one real form, a second real form placed, styled and submitted to a receiver of our own, 4 read checks on the environment; end-to-end test 2026-12-19 on one demo site, one path (a newsletter form on a content page with a thank-you page, consent gate and live submit)"
---

# Content SDK: SitecoreAI Forms

**A person builds and changes the form in the Forms builder. The head app only places the stock `Form` rendering with a `FormId`, and the browser loads finished HTML from Sitecore.** No documented API creates or edits a form, so an agent plans, places, gates and checks, and hands the builder part to a person.

Status marks:

- **[confirmed 2026-12-19, end-to-end]**: seen while building a real feature from this skill on a demo site, verified on the published site.
- **[confirmed 2026-12-18, real form]**: a probe on a real form in a SitecoreAI environment.
- **[confirmed 2026-12-17, local]**: a probe on the installed packages (versions in the frontmatter).
- **[confirmed 2026-12-17, mock HTML]**: a local browser probe with the real SDK `Form` and a hand-made form HTML. It proves the SDK side only, never Sitecore's markup.
- **[source: code]** read from the installed packages, not run. **[source: docs]** Sitecore documentation only.
- **[unproven]** not yet probed. Do not state it as fact.

## When to use

- A page needs a contact, lead, signup or feedback form, and someone must decide how to build it.
- A marketer wants to build or change forms without a developer.
- A `Form` rendering is on a page and the form is empty, unstyled, not tracked, blocked by a CSP, or loads before consent.
- Writing the work order for the person who builds the form.

## When NOT to use

- Building a coded form component. Use `content-sdk-feature-planner`, then `content-sdk-app-router-component-scaffold` and `content-sdk-app-router-route-handler-vs-server-action`.
- The consent banner itself. Use `content-sdk-tracking-consent`.
- Custom analytics events. Use `content-sdk-analytics-events`.
- The older Sitecore Forms of XM/XP (`@sitecore-jss/sitecore-jss-forms`). Our reading: the SitecoreAI docs describe only SitecoreAI Forms ("formerly SXA Forms") and never this package; they do not state the older product's status.

## Rule zero: agents cannot create or change a SitecoreAI form

The SitecoreAI developer API list names no API for Forms. Creating, editing, activating, copying and listing forms is documented only as UI work (inference from the absence of a Forms API in the documented API list, not proof that none exists). The Marketer MCP has no Forms tool either **[confirmed 2026-12-17]**. So:

- Never plan a tranche in which an agent "creates the form". Plan a work order for a person and wait for the form id.
- Never promise that a form is versioned in git, reviewed in a pull request, or moved by serialization. Form definitions live in the Forms builder.

## 1. Decide: SitecoreAI Forms or a coded form

Decide at planning time. The short version:

| Choose SitecoreAI Forms when | Choose a coded form when |
|---|---|
| Marketers must build and change forms without a deploy | The form needs app logic: live lookups, conditional steps from your data, prefill from a session, multi-system writes |
| A webhook is an acceptable destination | Data must be stored or read back in your own system first, or must not leave your stack through a third party |
| The builder's fields, validation and multi-page flow are enough | Labels and messages must be Sitecore content (Sitecore workflow, translated with the site's items, edited on the page) |
| The look can come from the builder, or from a base theme in code that keys on Sitecore's class names | The form must match the design system exactly and pass your own accessibility review |
| Third-party scripts on load are acceptable behind a consent gate | No third-party call may happen, or a strict CSP without `'unsafe-inline'` is mandatory |

Open `references/decision.md` for the full list of possibilities and limits of each, the questions to ask the operator, and the hand-over to the coded-form skills.

## 2. The person's part: the Forms builder work order

Give the person `references/builder-work-order.md` filled in. The points that cause most rework:

- **Mark every field that must be filled as required.** An untouched form submits: a click on Submit sent an empty submission to the webhook and showed the success message **[confirmed 2026-12-18, real form]**.
- **The webhook must be public HTTPS** (TLS 1.2 or 1.3, port 443 or 8443, valid certificate; no localhost, no private IP), with authentication set **[source: docs]**.
- **Only an activated form can be placed** in Page builder **[source: docs]**.
- **Add reCAPTCHA if bots matter.** Without it there is no bot gate on submit **[confirmed 2026-12-18, real form]**.
- **Send back the form id exactly as Settings shows it, including the region suffix** (for example `-euw`). Without the suffix the id is unknown (404) **[confirmed 2026-12-18, real form]**.
- **"Copy to environment" is manual**, and the copy is inactive and has no style **[source: docs]**.

## 3. Build everything around the form

1. **Check the binding and the rendering.** The stock rendering is named `Form`, in the `Forms` group of a site's components, with no datasource **[confirmed 2026-12-17]**. A second, lower-case `form` (group `Headless Services`) also exists; never use it: the head app has no component for `form` and shows the "missing React implementation" box **[confirmed 2026-12-17, local]**.
2. **Place it, then set `FormId`.** The Marketer MCP places `Form` (`add_component_on_page`) but cannot set `FormId` and does not show it **[confirmed 2026-12-18]**. It does not return the rendering uid either: read the page's components afterwards to get it **[confirmed 2026-12-19, end-to-end]**. Set it with Authoring GraphQL on the page's `__Final Renderings`: read first, change only the `FormId` key in that rendering's `s:par`, write back. Steps and the query: `references/placement.md`.
3. **Probe the form before you wire anything:** `scripts/probe-publisher.sh` (read-only). It checks the status codes below and lists the hosts and class names the form HTML names.
4. **Leave the component to the SDK.** The generated component map registers the built-in `Form` by itself **[confirmed 2026-12-18, local]**. Never add `src/components/Form.tsx`: the generated map then imports two `Form` bindings and does not compile **[confirmed 2026-12-18, local]**. For props, use `ComponentProps<typeof Form>`; `FormProps` is not exported **[confirmed 2026-12-18, local]**.
5. **Set the public context id.** `Form` uses only `NEXT_PUBLIC_SITECORE_EDGE_CONTEXT_ID` (`api.edge.clientContextId`). Without it nothing loads, there is no error box, and the console shows one `[MV-006]` warning **[confirmed 2026-12-17, local]**. The docs ask for a separate public context id with only the needed scopes **[source: docs]**; which scopes the form needs is **[unproven]**.
6. **Gate the form behind consent.** The form's scripts call third-party hosts as soon as the HTML is inserted, before any interaction and whether or not a matching field exists **[confirmed 2026-12-18, real form]**. Swap the `Form` entry in the provider's component map for a consent-gated wrapper, and **hold** `form:engage` until the Events SDK has started, then send it: the real form fires `VIEWED` before `Form` listens and before a consent-gated init finishes, and a dropped view never comes back **[confirmed 2026-12-18, live site]**. Gate on a category your app's consent model really has (the one that covers third-party scripts) and record which; let editing, preview and Design Library render the form ungated; render an empty placeholder until hydrated, then the notice or the form; the notice needs a way to reopen the consent banner and a little styling of its own. Before consent the live page made no request to any of the form's hosts; after consent it did **[confirmed 2026-12-19, end-to-end]**. Code and reasons: `references/security-and-privacy.md`.
7. **Allow the form in the CSP.** Host list and directives: `references/security-and-privacy.md`.
8. **Decide who owns the look: the builder or a base theme in code.** A builder style is per form and one fixed look; a base theme in the head app (one global stylesheet under `.main-form-wrapper form[data-formid][data-formid]`, mapped to the site's tokens) styles every form, follows light and dark, and outranks the builder's rules **[confirmed 2026-12-18, real form]**. With a design system, ship the base theme, then marketers build any form with the defaults. Recipe, markup map, hiding the form after success: `references/theming.md`.
9. **Check on preview and live.** Publish the page as usual: an unpublished page is a 404 on live **[confirmed 2026-12-18]**. The form shows and submits in the editing host (Page builder) **[confirmed 2026-12-18, real form]**, but form events are not sent there, so Forms analytics counts only the published site with consent **[confirmed 2026-12-18]**. The dashboard shows today's events within minutes **[confirmed 2026-12-18, live site]**. Expect views, interactions and submissions; 0 views next to interactions means the view was lost (traps). Test webhook changes on an unpublished page in Page builder. From a build session without a context id you cannot fetch the preview layout: check placement in Page builder or ask the operator.
10. **Before you publish, check the pages around the form.** A thank-you page is a child of the form page, hidden from navigation, and the success redirect points at its full live URL **[confirmed 2026-12-19, end-to-end]**; make it noindex and keep it out of the sitemap. Check what the form page and the thank-you page do to the header and footer (a new top-level page can overflow the header; a hidden child can still show a dropdown), set footer links in every language, and make the Privacy page name the form's third parties. Steps: `references/placement.md` § 4.

## What the browser does

| Step | Fact | Status |
|---|---|---|
| Server render | Only an empty `<div class="{styles}" id="{RenderingIdentifier}" lang="{locale}">`. No form markup in server or cached HTML | confirmed 2026-12-17, local |
| Load | Browser `GET https://edge-platform.sitecorecloud.io/v1/forms/publisher/{FormId}?language={locale}`, context id in the `x-sitecore-contextid` header, CORS preflight first | confirmed 2026-12-17, mock HTML; endpoint confirmed 2026-12-18, real form |
| Markup | One wrapper with three `<style>` elements, the `<form>`, one inline `<script>`, no inline event handlers. The public context id is written into the submit URL | confirmed 2026-12-18, real form |
| Insert | `innerHTML`, no sanitising, every `<script>` re-created so it runs | confirmed 2026-12-17, mock HTML |
| Submit | The form's own script posts JSON straight to `edge-platform.sitecorecloud.io/v1/forms/data/{FormId}`. The head app is not in the path | confirmed 2026-12-18, real form |
| Answer | `{"isSuccessful":true,"responseContent":"<the webhook's answer body>"}`, then the success message and a `SUBMITTED` event | confirmed 2026-12-18, real form |
| Webhook | Sitecore posts flat JSON by field Name (check boxes as booleans, hidden prefills, `domain`, the reCAPTCHA token) with `x-formid`, `x-formname`, the configured auth and the visitor's user agent and referer. No body signature | confirmed 2026-12-18, real form |
| Webhook fails | Error, refusal or no answer: one call, no retry, the visitor sees the fail message with the fields still filled. A slow answer makes the visitor wait. Details: `references/security-and-privacy.md` § 4 | confirmed 2026-12-18, real form |
| Redirect | Submit action "Redirect to URL": after a successful submit the script sets `window.top.location.href` to the URL. A value without `http` gets `http://` put in front; selected field values are added as URL parameters | confirmed 2026-12-18, real form (script read, live redirect) |
| Storage | Submitted data is not stored in SitecoreAI; it goes to the webhook. Uploaded files are kept for a short time only | source: docs |

## Where the docs differ from what we measured

The main Forms page still asks for "JSS 21.6.0 or later" and, for webhook issues, says to set `SITECORE_EDGE_CONTEXT_ID` in the front end. `Form` uses only the public id (step 5). The docs call `FormId` a GUID; the real id carries a region suffix. The analytics dashboard names the event INTERACTION; the real form dispatched `INTERACTED` **[confirmed 2026-12-18, real form]**. Details: `references/evidence.md`.

## Status codes for diagnosis

| Answer from the publisher | Means |
|---|---|
| 200 `text/html` | The form loads. If the page still shows nothing, look at the head app (context id, consent gate, CSP) |
| 404 `"detail": "No sitecore context"` | Wrong or missing context id, not a missing form |
| 404 `"Could not find Form Entity"` | Unknown form id, or the id without its region suffix |

All three **[confirmed 2026-12-18, real form]**. A visitor sees an empty block for any load failure; only Pages editing shows "There was a problem loading this section" **[confirmed 2026-12-17, mock HTML]**. Turn on `localStorage.debug = 'content-sdk:form'` in the browser to see the fetch and the failure; the server `DEBUG` setting does not cover it **[confirmed 2026-12-17, mock HTML]**. Draft, inactive and archived forms: **[unproven]**.

## Decisions for our setup

| Decision | Why |
|---|---|
| Decide Forms vs coded in planning, with the operator | The two paths have different owners, data flows and privacy duties |
| The builder part is a work order for a person | No documented API; an agent cannot do it |
| Set `FormId` through Authoring GraphQL, changing only that key | The MCP drops it without an error and cannot show it |
| Gate the whole `Form` behind consent | Third-party calls happen on insertion, not on interaction |
| Treat the webhook as a public endpoint | Any origin can submit, and the signature is a fixed public value |
| The webhook answers with a fixed, minimal body | Its answer body is passed back to the browser |

## Traps

| Trap | What happens | Do instead |
|---|---|---|
| A local `src/components/Form.tsx` | Generated map does not compile | Use the built-in; put wrappers outside `src/components/` |
| Only `SITECORE_EDGE_CONTEXT_ID` set | Form stays empty, one console warning | Set the public `NEXT_PUBLIC_SITECORE_EDGE_CONTEXT_ID` |
| Form id copied without `-euw` (or other suffix) | 404 "Could not find Form Entity" | Copy the whole id from Settings |
| No required fields | Empty submissions reach the webhook | Mark fields required in the builder |
| Events not initialised (`next dev`, preview, no consent) | Every `form:engage` becomes an uncaught promise rejection `[IE-002]` **[confirmed 2026-12-17, mock HTML]** | Add the hold in `references/security-and-privacy.md` |
| No event hold, or a hold that lets `VIEWED` through once the SDK runs | Dashboard shows 0 form views, but interactions and submissions **[confirmed 2026-12-18, live site]** | Always hold `VIEWED`, hold the rest until init, send one task after init; never drop |
| A hidden thank-you page under the form page | Edge `hasChildren` ignores the SXA NavigationFilter: the form page keeps a dropdown chevron that opens an empty menu **[confirmed 2026-12-19, end-to-end]** | Count only visible children in the nav code (`references/placement.md` § 4) |
| Consent read only in the browser | The consent notice flashes before hydration for visitors who already agreed **[confirmed 2026-12-19, end-to-end]** | Render an empty placeholder until hydrated |
| Redirect URL from the editor or preview, or a relative path | The preview link carries the editing secret into public markup; a value without `http` becomes `http://…` | One full `https://` live URL per environment, no field values in it (they land in logs and analytics) |
| Locale switch without a remount | Host `lang` changes, form text stays in the old language **[confirmed 2026-12-17, mock HTML]** | Key the form by locale and `FormId` **[unproven]** |
| Automated analytics test with the headless UA | No form events at all: the headless UA counts as a bot **[confirmed 2026-12-17, mock HTML]** | Set a desktop user agent |
| Expecting form changes to need a deploy | They do not: the HTML is fetched in the browser on each view, also with Cache Components **[confirmed 2026-12-17, mock HTML]** | Whether a pushed change shows without a page publish is **[unproven]** |

## Still unproven

Languages (the docs and the SDK code say `?language=` returns the matching multilingual form version; the docs are silent on how an author creates a version and on the fallback for a missing language, and the one-language test form returned the same body for every value), the form on the preview deployment, what a page shows for a draft or inactive form (docs silent), archived forms, Sitecore's exact webhook timeout and a retry later than 4 minutes, which domains reCAPTCHA needs (the keys are Sitecore's: the builder has no key setting), file upload, a form change without a page publish, the scopes a public context id needs, and cookies set by the form's third-party hosts (docs silent; that no call happens before consent is confirmed). Details and the probe for each: `references/evidence.md`.

## Checking it again

After an SDK upgrade, on a scratch scaffold: `node scripts/probe-exports.mjs <app>`, `node scripts/probe-component-map.mjs <app>`, `node scripts/probe-name-clash.mjs <app>`. Against a real form (read-only): `scripts/probe-publisher.sh`, then `node scripts/probe-form-render.mjs <form.body>`. `scripts/probe-submit.mjs` sends a real submission and refuses to run without `--i-have-the-operators-go`. If a probe fails, the matching rule above is suspect until it is fixed.

## Available files

| File | Open it when |
|---|---|
| `references/decision.md` | Planning: SitecoreAI Forms or a coded form, and the hand-over |
| `references/builder-work-order.md` | Writing the work order for the person in the Forms builder |
| `references/placement.md` | Placing `Form` on a page and setting `FormId` |
| `references/head-app.md` | Wiring, env, events, styling, languages, caching, version floors |
| `references/security-and-privacy.md` | Consent gate, event hold, CSP, submit and webhook safety |
| `references/evidence.md` | Which probe proved what, and what is still open |
| `scripts/probe-publisher.sh` | Read a form and its status codes, list hosts and class names |
| `scripts/probe-form-render.mjs` | Render a saved form body, record events and third-party calls |
| `scripts/probe-submit.mjs` | Real submission (needs the operator's go) |
| `scripts/probe-exports.mjs`, `scripts/probe-component-map.mjs`, `scripts/probe-name-clash.mjs` | Re-check the package contract after an upgrade |
