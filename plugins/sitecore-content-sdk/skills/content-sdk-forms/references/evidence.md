# Evidence: which probe proved what

The learning record behind this skill holds a research dossier (95 claims, each with its source) and 35 planned probes (P01 to P35). The probe ids below refer to those. This file lists what was run, on what, and with which result. The scripts in `scripts/` are adapted from the learning record's probes: targets come from arguments or environment variables, and each has `--help` and documented exit codes.

**Versions.** Local probes: `@sitecore-content-sdk/nextjs` 2.5.2, react 2.5.1, content 2.4.1, core 2.1.5, events 2.1.2, analytics-core 2.1.2, Next.js 16.5.3, apps made with `create-content-sdk-app` 2.4.3 (`nextjs-app-router`, and `nextjs-app-router-cache-components` for P19). P02 and P03 also ran on older package sets (content 2.4.0, 2.3.0, 2.2.2; nextjs 2.4.0).

**Mock HTML.** P07 to P19 ran the real SDK `Form` in a real scaffolded app, but against a local mock of the Forms publisher whose form HTML was hand-made. They prove what the SDK does with a form, never what Sitecore's form markup does. The real-markup questions were answered by P20 to P28 on 2026-12-18.

## Local, package contract

| Probe | Result | Script |
|---|---|---|
| P01 exports | `Form` from nextjs is react's `Form`; `FormProps` not exported from either; no callback prop; `content.form` = three internal functions; no `./form` subpath | `scripts/probe-exports.mjs` (re-run 2026-12-18: PASS) |
| P02 config | Public id becomes `clientContextId`, server id never; bare hostname in the public host name gets no scheme; under `next build --webpack` the public host does not reach the browser | kept in the learning record |
| P03 `loadForm` | Header from content 2.4.0 (query before), language from 2.3.0, id encoding and invalid-id check from 2.4.1; any non-200 rejects | kept in the learning record |
| P04 maps | Generator adds `Form` to both maps; `.sitecore/` generated and gitignored; scaffold ships no `Form` file | `scripts/probe-component-map.mjs` (re-run 2026-12-18: PASS) |
| P05 name clash | A local `Form.tsx` makes the generated map import `Form` twice; it does not compile | `scripts/probe-name-clash.mjs` (re-run 2026-12-18: PASS) |
| P06 map template | `componentMap.mapTemplate` in the CLI config is ignored; a custom generator runs templates, which then must add `Form` | kept in the learning record |

## Local browser, mock HTML (2026-12-17)

All kept in the learning record (they need its harness: a probe route, a mock server and a modified provider).

| Probe | Result |
|---|---|
| P07 | Server HTML is only the empty host div; lower-case `form` and a client map without `Form` give the missing-component box; no `api` on the provider: nothing fetched |
| P08 | One GET per view, header `x-sitecore-contextid`, `?language=<locale>`, no-cache headers, CORS preflight; nothing through the head app |
| P09 | No public id: no fetch, one `[MV-006]` warning, no error box, also in editing and with the container env names |
| P10 | `innerHTML` without sanitising; scripts re-created; CSP outcomes per directive (nonce + `'strict-dynamic'` runs inline and external scripts, not inline handlers) |
| P11 | Load failure: visitor sees nothing; editing shows the error box; browser debug namespace `content-sdk:form` |
| P12 | No refetch on `FormId` or locale change; locale change leaves the old language; state kept across re-renders; no retry after a failure |
| P13 | `form:engage` forwarded as FORM, data in `ext`, `INTERACTED` forwarded, native `submit` not listened to, non-bubbling events ignored |
| P14 | Without init, without the events plugin, or without consent: one uncaught `[IE-002]`/`[IE-004]` per event; the form keeps working |
| P15 | A failing events endpoint is swallowed |
| P16 | No events in editing or for bots; the headless Chrome UA counts as a bot |
| P17 | Listener added again when `rendering.uid` or the editing flag changes in place |
| P18 | Template Bootstrap: no init on `next dev`, in draft mode, or without the public id |
| P19 | Cache Components: cached page holds the empty div; browser fetches per view |

## Real environment

| Probe | Date | Result | Script |
|---|---|---|---|
| T1, T2 | 2026-12-17 | `Form` offered in group `Forms`, no datasource, no fields | Marketer MCP, by hand |
| T3 | 2026-12-17 | A lower-case `form` in `Headless Services`, template not readable | Marketer MCP, by hand |
| T4 | 2026-12-17 | A demo site solved its lead form as a coded component | Marketer MCP, by hand |
| P20 | 2026-12-18 | Publisher: 200 HTML with three `<style>` elements, the form, one inline script; submit URL and context id in the markup; host list | `scripts/probe-publisher.sh` |
| P21 | 2026-12-18 | Unknown id or id without suffix: 404 "Could not find Form Entity"; wrong or no context id: 404 "No sitecore context" | `scripts/probe-publisher.sh` |
| P22 | 2026-12-18 | `?language=` gave the same body for every value on a one-language form: not settled | `scripts/probe-publisher.sh` |
| P27 | 2026-12-18 | Context id as query parameter still accepted; CORS allow-origin `*` | `scripts/probe-publisher.sh` |
| P25 | 2026-12-18 | Third-party calls on insertion; VIEWED on insertion, not on scroll; INTERACTED once; detail keys `name`, `formId`, `domain` | `scripts/probe-form-render.mjs` |
| P30 | 2026-12-18 | MCP places `Form`, cannot set or show `FormId`; Authoring GraphQL on `__Final Renderings` sets it | Marketer MCP and Authoring GraphQL, by hand |
| P23 | 2026-12-18 | Preview layout: `componentName: "Form"`, `dataSource: ""`, `params { FormId, GridParameters, FieldNames }` | by hand (layout query) |
| P35 | 2026-12-18 | Unpublished page with the form: 404 on live | by hand |
| P28 | 2026-12-18 | Submit body and answer shape; webhook answer passed to the browser; foreign origin accepted; untouched form submits | `scripts/probe-submit.mjs` (WRITES) |
| CSP review | 2026-12-18 | Independent review: the real form rendered under both prescribed CSPs (nonce + `'strict-dynamic'`; `'unsafe-inline'` + host list) with no violation at load, `VIEWED` fired, reCAPTCHA loaded; a nonce without `'strict-dynamic'` blocked the form's script. Not tested: submit under a CSP, a reCAPTCHA challenge (`frame-src`) | by hand, outside this skill's scripts |
| Re-run | 2026-12-18 | `probe-publisher.sh` (all checks PASS, 3 `<style>` elements, 1 `<script>`) and `probe-form-render.mjs` (PASS; third-party calls about 20 to 30 ms after insertion in this run) on the real form, read-only, masked output | `scripts/probe-publisher.sh`, `scripts/probe-form-render.mjs` |
| Theme | 2026-12-18 | A base theme under `.main-form-wrapper form[data-formid][data-formid]` rendered on the real markup with a site's tokens, light and dark: title, labels, inputs, check box, button take the theme's colours; seen again in the editing host after deploy. Builder per-item rules measured up to 0,2,1. Success: the script clears the fields and shows `.success-popup` with an inline `display: block`; hiding the fields on that state tested with the message forced on | `theming.md` |
| Webhook | 2026-12-18 | One real submission from the editing host to a throwaway receiver: method, headers, auth header, body shape and types recorded (values not kept) | receiver of our own |
| Webhook fails | 2026-12-18 | Four submissions with the receiver answering 500, slowly (25 s), not at all (120 s) and 400 with a body: calls counted, retries watched for 4 minutes, the visitor's screen recorded. One submission stopped by reCAPTCHA made no call. Form events in the editing host are not sent | receiver of our own |
| Redirect | 2026-12-18 | Submit action "Redirect to URL" with a published thank-you page: one live submission landed on it; the script's redirect code read (`window.top`, `http://` prefix, field values as parameters, a `summary-page` lookup not followed up) | live site, by hand |
| Analytics live | 2026-12-18 | Published page, consent given: the Forms dashboard showed 2 interactions, 1 submission, 0 views within minutes. Browser trace: `VIEWED` dispatched at 248 ms, Events SDK started seconds later, no FORM `VIEWED` POST; `INTERACTED` sent. Hold-and-replay fix: live `FORM VIEWED` POST when consent was given on the page; with consent stored, `VIEWED` fired 1 ms before `Form` added its listener on five of five loads and was still lost, so the hold now always delays `VIEWED` one task. After that: one `FORM VIEWED` POST on six of six loads (consent given on the page, then five reloads with consent stored). The dashboard then showed 3 views for 7 `FORM VIEWED` POSTs from automated test loads (the docs say it counts every `VIEWED` event); why 4 were not counted is open | live site, browser trace |

## End-to-end test (2026-12-18 and 2026-12-19)

The loop's end-to-end test: an ordinary request ("put the newsletter sign-up form on a real page") built on a demo site from this skill alone, then checked on the published site. One path: a newsletter form on a content page, a thank-you page, the consent wrapper, the event hold, a base theme, a live submission.

| Finding | Result | Changed in this skill |
|---|---|---|
| Rendering uid | `add_component_on_page` does not return it; read the page's components afterwards | `placement.md` § 3 |
| Consent category | The app had no `functional` category; the form was gated on `analytics`, which already covered third-party scripts | `security-and-privacy.md` § 1 |
| Authoring modes | Gating only on editing hid the form in preview and Design Library | wrapper code, § 2 |
| Reopening the banner | The app had no `openConsentSettings`; it added a window event the banner listens for | § 2 notes |
| Hydration | The notice flashed before hydration for visitors who had agreed; fixed with an empty placeholder | wrapper code, `SKILL.md` traps |
| Notice styling | Not covered before; the notice needs its own small style | § 2 notes |
| Preview layout | Not fetchable from a build session without a context id | `placement.md` § 3 |
| Thank-you page and nav | Hidden child page still set Edge `hasChildren`: an empty dropdown until the nav counted only visible children. A new top-level page overflowed the header at laptop width and turned the site's nav end-to-end tests red | `placement.md` § 4 |
| Footer link | A multilist set per language: set in each language version | `placement.md` § 4 |
| Consent, live | Playwright on the published page: no request to any form host before consent; after accepting, `www.google.com`, `www.gstatic.com`, `cdnjs.cloudflare.com`, `cdn.jsdelivr.net`, `fonts.gstatic.com` and the Forms platform host | `security-and-privacy.md` § 1 |
| Redirect | Set in the builder to the thank-you page's live URL; a live sign-up landed on it end to end | `placement.md` § 4 |

## Official documentation

Official documentation checked through the vendor's documentation search on 2026-12-18: 36 docs statements, 30 confirmed, 3 differing (corrected), 3 not stated by the docs (re-marked).

- Corrected: file retention counts from upload, not from submit; Page builder has a second path (component toolbar, "Sitecore Forms" pane).
- Re-marked as our reading or inference: the older XM/XP Forms not being part of SitecoreAI; no Forms API (absence in the documented API list); form fields not being Sitecore items.
- Docs behind or differing from measurement: "JSS 21.6.0 or later" and `SITECORE_EDGE_CONTEXT_ID` on the main Forms page (the SDK uses only the public id); the dashboard event name INTERACTION (the real form dispatched `INTERACTED`); `FormId` called a GUID (the real id carries a region suffix).
- Docs silent: authoring of language versions and the missing-language fallback, webhook retries and timeouts, whose reCAPTCHA keys are used, what a page shows for a draft or inactive form, consent and cookies.

## Still open

| Question | Probe that would settle it |
|---|---|
| How an author creates a language version (versions exist per docs and code); what a missing language returns | P22 on a form with two languages |
| Does the form show in the editing host and on preview | P26 (a person in Page builder, or a local head app on preview) |
| Status codes for draft, inactive and archived forms; the preview context id | P21 with such forms |
| What the webhook receives; answers to a failing or slow webhook | P28 with access to the receiver, and a test receiver that fails |
| File upload: payload, "Include metadata", expiry | P32 |
| A pushed form change without a page publish | P31 |
| Scopes a public context id needs | P34 |
| Field, validation, page and style rules of the builder | P33 (all `[source: docs]` today) |
| reCAPTCHA keys, domains, challenge behaviour | partly seen 2026-12-18: the builder has no key setting; invisible reCAPTCHA showed a picture challenge to a headless browser and nothing was sent |
| The consent wrapper in `next dev` and on a locale switch | section 5 of `security-and-privacy.md`, steps 4 and 5 |
| The preview layout check from a session without a context id | needs a context id, or a person in Page builder |
| Why the dashboard counted 3 of 7 `FORM VIEWED` POSTs (deduplication, bot filtering or delay) | count POSTs from separate real browsers and compare a day later |
| What the `summary-page` element of the form script does | read the script and build a form with a summary page |
| Submit under a CSP; a reCAPTCHA challenge under a CSP | P28 with a CSP on the page |
| Cookies set by the third-party hosts | not planned yet (that no call happens before consent is confirmed 2026-12-19) |
