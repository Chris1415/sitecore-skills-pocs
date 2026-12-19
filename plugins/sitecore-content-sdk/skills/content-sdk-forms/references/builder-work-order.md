# Work order: build a form in the SitecoreAI Forms builder

Copy the template below, fill in the brackets, and give it to the person who builds the form. An agent cannot do these steps: no documented API exists for them. Status marks as in `SKILL.md`. Most steps are **[source: docs]**: the Sitecore user documentation for SitecoreAI Forms, read on 2026-12-17 and 2026-12-18. Re-read the page in the product if a screen looks different.

## Template

```
Form: <name>               Environment: <environment>        Sites: <site names, or "all">
Purpose: <one line>        Webhook owner: <team or person>    Needed by: <date>

1. Open Forms
   - Navigation menu: Design > Forms. You need the Advanced User or Admin role.
   - "Create form": start from scratch or from a template.

2. Fields (in this order)
   | Field type | Label | Key / name | Required | Validation |
   |---|---|---|---|---|
   | <Email> | <Email address> | <email> | yes | email pattern |
   | ... | | | | |
   - Mark every field that must be filled as REQUIRED. An untouched form
     submits otherwise, and empty submissions reach the webhook.
   - Set each field's Name (in the field settings). The Name must be unique
     on the form and is the key in the webhook payload. Use simple names
     without spaces or special characters, so the receiver can map them.
   - Hidden fields with a prefill value: <name = value>. They are sent with
     every submission without user input.
   - File upload (if any): max size per file <1-10 MB, default 5>, max files
     <1-10>, accepted types <...>. "Include metadata" adds file name and type
     and changes the payload: tell the receiver team.
   - Logic (Logic tab, if any): <condition -> hide/show field, make
     required/optional, skip to page, hide page>.

3. Spam protection
   - Add a reCAPTCHA field: <yes / no>. It can only sit on the LAST page.
     "Invisible reCAPTCHA" avoids the puzzle. Without it there is no bot check.

4. Submit behaviour (Settings > Choose submit action)
   - <Success message: "..."> or <Redirect to: https://...> or <None>.
     Redirect: the full live https URL of a published page, never a preview link;
     no field values as URL parameters unless the page needs them.
   - Fail message: "<...>".

5. Webhook (Settings > submission webhook)
   - URL: <https://...>  must be public HTTPS, TLS 1.2 or 1.3, port 443 or 8443,
     valid certificate. No localhost, no private IP, no plain HTTP.
   - Authentication: <OAuth2 client credentials / Basic / API key>.
     "No authentication" is discouraged. Secrets go into the builder,
     never into this work order or a chat.
   - Press "Test webhook". The test payload carries "test": true.
     Send the receiver team the payload shown there.

6. Style
   - Options tab, or a style from the Styles builder. A style edited later is
     NOT applied to forms that use it: re-apply it on each form.
   - If the site ships a base theme for forms (theming.md), leave colours,
     fonts, field frames and the button on the defaults: the theme sets them.

7. Where it is available
   - Settings > "Forms available on": <sites>. Saving with no site selected
     means all sites.

8. Activate
   - Activation needs the webhook AND an action button on every page.
   - Activate the form. Only an activated form can be placed on a page.
   - An activated form can never be deleted, only archived; an archived form
     stays live on pages that use it.

9. Send back
   - The Form ID exactly as Settings shows it, INCLUDING the suffix after the
     last dash (for example "-euw"). The docs call it a GUID; the suffix is
     part of it all the same. Copy it with the copy button.
   - A screenshot of the "Test webhook" result (no secrets on it).

10. Other environments (only if asked)
   - Use "Copy to environment". It copies webhook, logic and submit action,
     NOT the style, comments or versions. The copy is INACTIVE:
     re-apply the style and activate it in the target environment, check the
     webhook URL there, and send back the Form ID shown in the target.
```

## Why each step is there

| Step | Reason | Status |
|---|---|---|
| Role Advanced User or Admin | Others cannot create or edit forms | source: docs |
| Required fields | A click on Submit on an untouched test form sent an empty submission and showed "submitted successfully" | confirmed 2026-12-18, real form |
| Field Name | The Name is the payload key and must be unique (docs). The docs name key mismatches as a usual cause of a "negative response from the webhook". On the wire each field arrives as `<type>_<short id>` | source: docs; key shape confirmed 2026-12-18, real form |
| reCAPTCHA | The submit endpoint accepts posts from any origin; reCAPTCHA scripts loaded on a form without the field, but no challenge ran. With the field set to invisible, a headless browser got a picture challenge and nothing was sent. The builder has no key setting: the keys are Sitecore's | confirmed 2026-12-18, real form |
| Payload | Flat JSON by field Name; check boxes are booleans; hidden prefills and `domain` included; API key in `x-api-key`; `x-formid` and `x-formname` headers | confirmed 2026-12-18, real form |
| reCAPTCHA on the last page | The builder shows an error otherwise | source: docs |
| Webhook rules | Documented requirements; a URL outside them is not supported | source: docs |
| Test webhook, `"test": true` | Lets the receiver tell tests from real data | source: docs |
| Style re-apply | Editing a style does not update the forms that use it | source: docs |
| Action button on every page | Required for activation | source: docs |
| Activate | Draft (webhook or design missing), Inactive (ready), Active. Only active forms are offered in Page builder | source: docs |
| Form ID with suffix | The publisher answers 404 "Could not find Form Entity" for the id without its region suffix | confirmed 2026-12-18, real form |
| Copy to environment | Copies only part of the form, and the copy is inactive | source: docs |

## Changing a live form later

- "Edit form" on the form's Preview tab, then "Push changes". The docs say changes reach live instances automatically **[source: docs]**. That this needs no page publish and no head-app deploy is **[unproven]**; check a changed label on live after a push.
- No change log or review step exists outside the builder that we know of. Agree with the operator who may push changes.

## Not covered (unproven)

- How to give a form a second language. The SitecoreAI docs are silent on authoring language versions and on the fallback for a missing language.
- Webhook retries and timeouts (docs silent).
- Whose reCAPTCHA keys are used, where they are set, and which domains must be registered (docs silent).
- The webhook payload with file uploads and "Include metadata". (Failure behaviour is measured: `security-and-privacy.md` § 4.)
- Limits beyond file upload and ten pages (fields per form, submissions per minute).
