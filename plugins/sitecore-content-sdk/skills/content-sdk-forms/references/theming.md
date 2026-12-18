# Theming SitecoreAI Forms: builder style or a base theme in code

A form can get its look in two places. Pick one owner per property before anyone styles a form. Status marks as in `SKILL.md`.

## The two ways

| | Marketer-driven: the Forms builder | Developer-driven: a base theme in the head app |
|---|---|---|
| Who | Whoever builds the form, in the UI: the Style options, or a saved style from the Styles builder | A developer, once, in the head app's CSS |
| Reach | One form at a time. A copied form arrives without its style **[source: docs]**; editing a saved style does not update the forms that use it **[source: docs]** | Every form placed on the site, also the ones built later |
| Light and dark | One fixed look. It cannot follow a theme switch in the head app | Uses the site's theme tokens, so it follows the switch **[confirmed 2026-12-18, real form]** |
| Fonts | The builder's font list | The site's own fonts |
| Change | No deploy | A release |
| Risk | None beyond the form | Depends on Sitecore's class names, which can change without notice |

**Recommended for a site with a design system:** a base theme in code that owns colours, fonts, field shape, check boxes, button and messages. From then on a marketer builds any form with the builder defaults and it looks right. The builder keeps what the theme leaves alone (layout, columns, spacing between rows, text content).

**Choose the builder style alone** when the site has no theme switch, no strict design system, or forms are rare and each may look different.

Tell the people who build forms which way the site uses. With a base theme in place, a colour or font picked in the builder does not show for the properties the theme sets: the theme's rules are more specific (below).

## Why a base theme wins without `!important`

The form's markup arrives with its own `<style>` elements, inserted into the page after the head app's CSS **[confirmed 2026-12-18, real form]**. Measured on a real form **[confirmed 2026-12-18, real form]**:

- Per-item rules carry a generated class per field and go up to specificity 0,2,1, for example `.text_input<id> label .form-field-label` or `.button<id> .submit-button`. Text items use `.text-desktop.text<id>` (0,2,0).
- `!important` appears only on the error colours (`.form-input-error-message`, `.form-recaptcha-error-message`, `.form-input-error-field input`) and on hiding the check-box marker.
- The success-message text carries an inline `font-family` (Arial) when the builder's text editor formatted it.

Scope every theme rule under `.main-form-wrapper form[data-formid][data-formid]`. That base is 0,3,1 (the attribute repeated on purpose), so each rule beats the builder's per-item rules, and it matches nothing but a SitecoreAI form **[confirmed 2026-12-18, real form]**. Use `!important` only where the form does (error colours) and against the inline font.

If one form must keep its builder look, give its rendering a style class (it becomes the host div's class, `SKILL.md` step 8) and exclude it, for example `:not(.form-builder-look) > .main-form-wrapper form[data-formid][data-formid] …` **[unproven]**.

## The markup to style

Class names read from a real form's markup **[confirmed 2026-12-18, real form]**. Run `scripts/probe-publisher.sh` on yours: a form with other field types adds classes not listed here.

| Part | Selector under the base |
|---|---|
| Outer wrapper (padding around the form) | `.main-form-wrapper:has(form[data-formid])` |
| Text item (title, intro) | `.text-component`, its `h1`/`h2`/`p` |
| A field block | `.component.shared-input-field`, `.component.form-input-wrapper` |
| Label, required star | `.form-field-label`, `.form-field-required` |
| Input box (text, email) | `.shared-input-field .form-input-wrapper-div` (the frame), `.form-input-element` (the input) |
| Focus | `.form-input-wrapper-div:has(.form-input-element:focus)` (the builder puts its focus outline here) |
| Character counter | `.limit-counter` |
| Select | a text input with `role=combobox` in `.single-select-field`, a `.form-select-option-container` list of `.form-select-option` (`.highlighted` on keyboard), the arrow `.mdi-menu-down`. Not a native `<select>` |
| Check box | `.checkbox-field .form-input-element` (`appearance: none`, so draw the box and tick yourself); the tick is an icon-font span `.checkbox-check-marker` |
| Submit | `.button-component .submit-button` (multi-page forms add `.next-button`, `.back-button`) |
| Messages | `.message-popup.success-popup`, `.message-popup.fail-popup` |
| Errors | `.form-input-error-message`, `.form-recaptcha-error-message`, `.form-input-error-field` |

## Build the base theme

1. **Map tokens, not colours.** Use the site's theme variables (text, muted text, surface, line, accent, danger, fonts), so light and dark follow the switch with no extra rules.
2. **Start from the site's own form.** If the site has a coded form, give the SitecoreAI form the same field shape, check box and button; reuse its values.
3. **Draw the check box tick yourself** (accent fill plus a background SVG tick on `:checked`) and hide `.checkbox-check-marker`. Then the tick does not depend on the icon font loading.
4. **Keep focus visible.** Replace the builder's blue outline with your own on `:focus-visible`, on the frame for text fields and on the input for the select and check boxes.
5. **Load it globally**, in the root layout next to the global CSS: the form appears only in the browser, so a stylesheet loaded by the component would arrive late.
6. **Record the decision** in the product's decision log, with the class names you depend on.

A starting skeleton (replace the `--your-*` names with your tokens):

```css
.main-form-wrapper:has(form[data-formid]) { padding: 48px var(--your-gutter); }
.main-form-wrapper form[data-formid][data-formid] { max-width: 760px; font-family: var(--your-font); color: var(--your-text); }
.main-form-wrapper form[data-formid][data-formid] .text-component { color: var(--your-muted); font-family: var(--your-font); }
.main-form-wrapper form[data-formid][data-formid] .text-component :is(h1, h2) { color: var(--your-text); font-family: var(--your-display-font); }
.main-form-wrapper form[data-formid][data-formid] .form-field-label { color: var(--your-text); font-family: var(--your-font); }
.main-form-wrapper form[data-formid][data-formid] .form-field-required { color: var(--your-accent-text); }
.main-form-wrapper form[data-formid][data-formid] .shared-input-field .form-input-wrapper-div,
.main-form-wrapper form[data-formid][data-formid] .single-select-field .form-input-element {
  background: transparent; border: 0; border-bottom: 1px solid var(--your-line); border-radius: 0; }
.main-form-wrapper form[data-formid][data-formid] .form-input-element { color: var(--your-text); font-family: var(--your-font); background: transparent; }
.main-form-wrapper form[data-formid][data-formid] .form-input-wrapper-div:has(.form-input-element:focus) { outline: none; border-bottom-color: var(--your-accent-text); }
.main-form-wrapper form[data-formid][data-formid] .form-select-option-container { background: var(--your-surface); color: var(--your-text); }
.main-form-wrapper form[data-formid][data-formid] .checkbox-field .form-input-element { width: 22px; height: 22px; background: transparent; border: 1px solid var(--your-line); border-radius: 0; }
.main-form-wrapper form[data-formid][data-formid] .checkbox-field .form-input-element:checked { background: var(--your-accent) center / 14px no-repeat url("data:image/svg+xml,…tick…"); }
.main-form-wrapper form[data-formid][data-formid] .checkbox-check-marker { display: none !important; }
.main-form-wrapper form[data-formid][data-formid] .button-component .submit-button { background: var(--your-accent); color: var(--your-on-accent); border-radius: 0; font-family: var(--your-display-font); }
.main-form-wrapper form[data-formid][data-formid] :is(.form-input-error-message, .form-recaptcha-error-message) { color: var(--your-danger) !important; }
.main-form-wrapper form[data-formid][data-formid] .message-popup { background: var(--your-surface); color: var(--your-text); }
.main-form-wrapper form[data-formid][data-formid] .message-popup span { font-family: inherit !important; }
```

## After a successful submit

With the submit action "Success message", the form's script clears the fields and sets `style="display: block"` on the `.success-popup` inside the form; the fields and the button stay on screen **[confirmed 2026-12-18, real form]** (script read; the cleared form with the message under the button seen in the editing host). On a sign-up form that invites a second submit. Two ways out:

- **Builder (marketer):** submit action "Redirect to URL" with a thank-you page **[confirmed 2026-12-18, live site]**. Enter the full live `https://` URL: a value without `http` gets `http://` in front, the URL is fixed per environment (re-set it after "Copy to environment"), and the editor's preview link carries the editing secret into public markup. Leave "Dynamic URL parameters" empty unless the thank-you page needs a value: those field values end up in browser history, server logs and analytics.
- **Base theme (code):** hide everything but the text items once the success message shows. The fail message leaves the form as it is, so the visitor can try again:

```css
.main-form-wrapper form[data-formid][data-formid]:has(.success-popup[style*="block"]) .component:not(.text-component) { display: none; }
```

Rendered with the success message forced on, only the title, the intro and the message remained **[confirmed 2026-12-18, real form markup]**. It keys on the inline style the script writes, so re-check it with the class names. A form where a visitor may submit again (a contact form used twice) should not hide; exclude it with a style class as above.

## Check it

- **Render the real markup with your tokens** before shipping: fetch it with `scripts/probe-publisher.sh`, insert it into a page that loads your global CSS and tokens, screenshot light and dark, and read back computed colours of title, label, input, check box and button. Done this way on a real form, the theme took over every one of them **[confirmed 2026-12-18, real form]**.
- **Open the drop-down and tick each check box** in the screenshot run: those parts only show their themed state when open or checked.
- **Then look at it in the editing host and on preview** after the head app is deployed.
- **Re-check after a Forms release or a builder style change**: a renamed class silently drops your rule for that part, and the builder look returns.
