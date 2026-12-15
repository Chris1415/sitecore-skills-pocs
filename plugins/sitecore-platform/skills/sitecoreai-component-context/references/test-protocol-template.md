# With vs without: test protocol template

Write it as `test-protocol.md` in the delivery folder, beside the `README.md` and the `skills/` folder. It answers one question: does the guide make the agent build better pages on this site? Run it on a **non-production** environment; nothing is published.

## Setup

- **Tenant:** a non-production SitecoreAI environment holding the site. Confirm which one with the operator before starting.
- **Agent:** one custom standard agent ("<Site> Page Composer"), used from Page builder Chat.
  - **Run A (without):** the base Instructions below, no skill attached.
  - **Run B (with):** the same Instructions plus "Before choosing any component, use the skill `<name>` and follow its procedure." Skill attached.
- **Fairness:** a new chat and a new page per brief and run; same model, same brand kit.

```
You compose pages for the <Site> website in Page builder. For each brief, create a new page,
choose components from the <Site> site, order them into a page story, and fill every field
with on-brand copy. Do not publish. When done, list the components you used in order, with
the variant you chose and why.
```

## Briefs

Write five, each aimed at a decision the guide claims to improve:

1. A page whose opener is ambiguous between two look-alike heroes.
2. A story page that needs the site's narrative components in the right order.
3. A page where a variant choice matters (e.g. a gallery with or without lightbox).
4. A page that tempts the agent to add a chrome component (a "footer-like" closing).
5. A form or contact page with list or child-item components.

## Scoring (per brief, per run)

| Criterion | How to judge | Score |
|---|---|---|
| Component choice | each component fits its reference's Use when / Do not use when | 0-2 |
| Order / story | opening, middle and close match a real page story | 0-2 |
| Variant | the variant fits the brief, not just the default | 0-1 |
| Fields | lengths and formats respected, no required field empty | 0-2 |
| Placement errors | no chrome component in the body | pass / fail |

**Pass mark:** run B gets the right component and variant on at least 4 of 5 briefs and scores higher than run A in total.

## Record

Per run: a screenshot of the page, the agent's component list, the scores. Report the result as measured, including a failed or inconclusive one, and keep the date and the model.
