# Guide skill body template

The generated guide's `SKILL.md`. For Agentic Studio it has **no frontmatter** (the body is uploaded as text) and the H1 is the skill's name. For a Claude skill, add `name` and `description` frontmatter and run the checker with `--target claude`.

Keep it short: the procedure and the index stay here, everything about one component lives in its reference.

````markdown
# <Site> Components

Use this skill whenever you create or extend a page on the **<Site>** site: choosing components, ordering them, and filling their fields. It tells you what each component is for, when not to use it, what its fields want and what it looks like, which you cannot learn from the component list alone.
<this paragraph is also pasted into the skill editor's required Description field: keep it to what the skill does and when to use it>

## When to use

- A brief asks for a new <Site> page, a new section, or a rework of a page's structure.
- You are about to add a component and must pick between similar ones.
- You fill a component's fields and need the length, tone or image guidance.

Do not use it for other sites.

## Procedure

1. **Read the brief and name the page story:** what the page opens with, what it proves in the middle, how it closes. Open `references/_site-structure.md` and start from the closest real page story.
2. **Shortlist components by job** from the index. For every candidate open its reference and check **Use when** and **Do not use when**; if a reference names a better alternative, switch.
3. **Check placement before adding.** Only add components to the page body. Never add <chrome components> to a page: they come from the partial designs. Confirm the component is allowed in the target placeholder with the allowed-components tool; if not, pick an allowed alternative and say so.
4. **Pick the variant** from the reference's Variants table, for a reason from the brief.
5. **Fill every field following its guidance:** length and format, the brand voice from the brand kit, images that fit the stated ratio. Leave no required field empty; for list components add the number of rows the reference recommends.
6. **Check the result against each reference's Gotchas.**
7. **Report:** components in order, the variant of each and one line on why, and anything you could not do.

## Output

- A page (not published) built from <Site> components in a deliberate order.
- A short list: component → variant → reason.

## Quality checks

- Every component used appears in the index below.
- No chrome component was added to the body.
- Each component's job matches its **Use when**, and nothing under **Do not use when** applies.
- No required field is empty, and no text exceeds its stated length.
- The page has a clear opening, middle and close.

## Component index

Open the reference file for any component before using it.

| Reference | Component | Job | Variants |
|---|---|---|---|
| `references/_site-structure.md` | Site structure | Page template, designs, placeholders and real page stories. Read first. | - |
| `references/<component>.md` | <Display Name> | <one line: the job> | <None / A, B> |

_Generated on <YYYY-MM-DD> from the head app code, the serialized items and <live sources read>, by AI. Each reference lists the files and live reads it was learned from. Review status: <not yet reviewed by a human | reviewed by <role> on <date>>._
````

## Index rules

- One row per reference file, the site structure first, then body components in the order a page usually uses them (openers, middle, closers), chrome last with "never add to a page" in the Job column.
- The Job column is the shortlist: write it so two look-alike components read differently.
- The checker fails a reference that is not in the index: the agent only opens what the index names.
