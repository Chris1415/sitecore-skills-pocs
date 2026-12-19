# Decision: SitecoreAI Forms or a coded form

Make this decision at planning time, with the operator, before any component work. Status marks as in `SKILL.md`.

## Ask these questions first

1. **Who builds and changes the form after go-live?** A marketer without a developer points to SitecoreAI Forms. A developer, or a change that needs a release anyway, points to a coded form.
2. **Where must the data end up, and where may it pass through?** SitecoreAI Forms sends it only to one webhook per form, through Sitecore's endpoint. Anything else (store first, write to two systems, read back later) needs a receiver you build, or a coded form.
3. **Must labels, hints and messages be Sitecore content?** (Sitecore workflow, translation together with the site's items, editing on the page.) SitecoreAI Forms keeps them in the builder, with its own multilingual form versions.
4. **What do consent and the CSP allow?** SitecoreAI Forms loads third-party scripts when it is inserted and needs inline script allowance.
5. **Must the form follow the design system exactly?** SitecoreAI Forms brings its own markup and style elements. A base theme in code gets every form close to the design system (`theming.md`), but the markup, the custom drop-down and the focus order stay Sitecore's.
6. **Does the form need app logic** (prefill from a session, a live lookup, steps that depend on your data)?

If questions 1 and 2 favour SitecoreAI Forms and none of 3 to 6 is a hard requirement, choose SitecoreAI Forms. One hard "yes" in 3 to 6 usually means a coded form.

## SitecoreAI Forms: possibilities

| Possibility | Status |
|---|---|
| Built, styled and activated in a UI builder (Design, Forms), from scratch or from a template | source: docs |
| Field items: Button, Email, Phone, Short text, Long text, Select, Multi select, Date, Number, Radio button, Checkbox, Checkbox group, T&C checkbox, reCAPTCHA, File upload (read from an editor screenshot; the list may be incomplete) | source: docs |
| Validation in the form: required, regex (Email, Short text), phone format, character limits, option counts, file size, count and type; custom messages for Required, Email and Phone only | source: docs |
| Up to ten pages per form | source: docs |
| Submit action: none, redirect to a URL, or a success message; a separate fail message | source: docs |
| Webhook with OAuth2 client credentials, Basic, API key, or no authentication (discouraged); custom headers; a "Test webhook" button | source: docs |
| A form change goes to live pages without a head-app deploy: the HTML is fetched in the browser on each view | confirmed 2026-12-17, mock HTML (fetch path); "no page publish needed" is unproven |
| Form logic (Logic tab): conditions such as contains, is equal, is empty; actions hide or show a field, make it required or optional, skip to a page, hide a page; several rule sets | source: docs |
| Hidden fields with prefill values are sent to the webhook without user input; option fields send their custom values | source: docs |
| Multilingual form versions, picked by the page language the SDK sends | source: docs and code (authoring and fallback unproven) |
| Built-in analytics: `form:engage` events VIEWED, INTERACTED and SUBMITTED, forwarded by the SDK as FORM events | confirmed 2026-12-18, real form (events); SDK forwarding confirmed 2026-12-17, mock HTML |
| "Copy to environment" copies webhook, logic and submit action to another environment | source: docs |
| Versions (save and restore), comments, templates and saved items or layouts shared across environments | source: docs |
| An activated form can be limited to some sites ("Forms available on"); default is all sites | source: docs |
| No form component to code: the SDK ships `Form` and registers it. The head app still needs the consent wrapper and the CSP entries (`security-and-privacy.md`) | confirmed 2026-12-18, local; the wrapper confirmed 2026-12-19, end-to-end |

## SitecoreAI Forms: limits

| Limit | Consequence | Status |
|---|---|---|
| No documented management API | An agent cannot create, edit, activate, list or copy a form. A person does it | inference: no Forms API in the documented API list |
| Data goes only to the webhook; it is not stored in SitecoreAI | No submission list to read back. If the webhook is down, the data is lost to you (failure handling is unproven) | source: docs |
| Fields, labels and messages live in the builder | Our inference: they are not Sitecore items, so no Sitecore workflow, not translated with the site's items, not in serialization or git. The docs say nothing about where forms are stored. Languages are the form's own versions (next rows) | inference (docs silent) |
| Fixed markup with its own `<style>` block and class names | Head-app CSS must target markup it does not own; a style change in the builder can override yours | confirmed 2026-12-18, real form |
| Third-party scripts load on insertion (reCAPTCHA, a polyfill CDN, a phone-input library, an icon font) | Needs a consent gate and a wide CSP | confirmed 2026-12-18, real form |
| Needs inline script allowance in the CSP (or nonce with `'strict-dynamic'`) | A strict CSP without either blocks the form | confirmed 2026-12-17, mock HTML; real markup has one inline script |
| Any origin can submit; the signature is a fixed public value | The webhook receiver must validate everything | confirmed 2026-12-18, real form |
| The webhook's answer body goes back to the browser | The receiver must never answer with private data | confirmed 2026-12-18, real form |
| An untouched form submits unless fields are required | Empty submissions | confirmed 2026-12-18, real form |
| Webhook must be public HTTPS (no localhost, no private IP) | Local development needs a public tunnel or a test receiver (the tunnel is our inference) | source: docs |
| Uploaded files are deleted immediately after a successful webhook delivery; otherwise within 24 hours of upload if the form was submitted, or within an hour of upload if not. The field docs add: files "expire 24 hours after upload, regardless of the form submission time" | The receiver must fetch each file before it answers success | source: docs |
| File upload limits: 1 to 10 MB per file (default 5), 1 to 10 files, accepted types; "Include metadata" adds file name and type and changes the payload | The receiver must handle the shape you configure | source: docs |
| Once the SXA Form rendering is in the front-end code, new BYOC forms cannot be added (existing ones keep rendering), and there is no migration path from BYOC forms to SitecoreAI Forms | A site with BYOC forms has to rebuild them by hand | source: docs |
| reCAPTCHA only on the last page | Multi-page forms are checked at the end | source: docs |
| "Copy to environment" is manual and partial: no style, comments or versions; the copy is inactive | Every environment needs a person's steps; the form id in the target is read there (whether it differs is unproven) | source: docs |
| Languages | The docs and the SDK code say the publisher returns the matching multilingual form version for the page language (`?language=`, from content 2.3.0). How an author creates a version and what a page language without a version returns are not settled: the test form had one language, and every value returned the same body | versions: source: docs and code; authoring and fallback: unproven |
| Preview in the editing host, draft and archived forms | Not measured | unproven |

## Coded form: possibilities and limits

| | Coded form |
|---|---|
| Who changes it | A developer, through a release. Authors change only the texts you model as fields |
| Data | Your route handler or server action decides: store, forward, validate server-side, read back |
| Texts | Sitecore fields on a datasource (languages, workflow, editable on the page) |
| Look and accessibility | Your design system, your review |
| Privacy | No third-party call unless you add one (a captcha is yours to choose) |
| Analytics | No automatic FORM event. Send your own through the consent-gated helper of `content-sdk-tracking-consent` |
| Cost | Build, test and maintain the component, the endpoint, spam protection and the editing-safe behaviour |

## Hand-over when the answer is "coded form"

1. `content-sdk-feature-planner`: turn the form into a blueprint (component, datasource fields for every label and message, settings).
2. `content-sdk-app-router-component-scaffold`: create the component. Never name it `Form` (`content-sdk-component-naming-traps`).
3. `content-sdk-app-router-route-handler-vs-server-action`: choose the submit endpoint.
4. `content-sdk-field-usage-image-link-text`: render labels and messages from fields.
5. `content-sdk-app-router-editing-safe-rendering`: make the form inert in Pages editing.
6. `content-sdk-create-component`: create the rendering and its datasource template in Sitecore.
7. `content-sdk-tracking-consent` and `content-sdk-analytics-events`: send a submit event, if wanted, through the consent gate.

## Mixed setups

- A SitecoreAI form whose webhook is your own route handler is still a SitecoreAI form: every limit above applies, and the handler must validate as described in `security-and-privacy.md`.
- Keeping both on one site is fine. Name the coded component anything but `Form`.
