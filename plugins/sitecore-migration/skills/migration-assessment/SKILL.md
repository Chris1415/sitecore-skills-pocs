---
name: migration-assessment
description: "Honest, read-only migration assessment of an existing site: fingerprint the source (ask, detect, confirm), report what has a proven path and what is manual work, no estimates. Use when sizing or scoping a migration. Not the migration itself."
license: Apache-2.0
compatibility: "Any agent that can read files and ask the operator questions. Node 18+ only for the optional aids that ship in a clone export; without them the same assessment is written by hand."
metadata:
  author: Christian Hahn
  version: "0.1.0"
---

# Migration assessment

An assessment answers one question before anyone commits to a migration: what does this source carry, which of it has a proven path to SitecoreAI, and which of it is manual or services work. It is guidance, not determinism: you drive, scripts and probes only give evidence. It reads, it never writes, and it states no estimate.

Sitecore is the first source family (`references/axes-sitecore.md`), not the only one. Another family brings its own axes file; the procedure below does not change.

## Use it when

A services team, customer or partner wants to size or scope a migration, or to decide whether one is doable, from a repo, a running instance, install packages or an existing neutral model. Not when the migration itself is the task, and not for a health check of a site that already runs on SitecoreAI.

## The gates (imperatives, never skipped)

1. **Read-only.** No write to the source, no call to a target environment, no login that mutates. A probe that needs a login POST is not a cheap probe: its answer comes from the operator (`asked`), not from you.
2. **Ask, detect, confirm, and only then read.** No deep or targeted read starts before the operator has confirmed the fingerprint. The confirmation is the stop.
3. **Every claim carries evidence.** A value nothing supports is a guess: ask, or leave it out and say so.
4. **No hours, cost, effort or size.** Not as a range, not as "small" or "large", not in a flag. The tools hold no such fact, so none appears.
5. **No recipe, no "migrates".** A row migrates only where a proven recipe covers the value. Anything else is named for what it is.
6. **A source you have no knowledge of ends the run** with an escalation naming the system. Never pick the nearest known one.

## Procedure

1. **Ask.** The system first, then its variant (product line and version, or how the presentation layer is delivered), in one question. The confirmed system picks the axes file.
2. **Detect.** For each of the eleven axes run only cheap, read-only probes (file patterns in a repo, markers in paths, counts) and note what each saw. Write one claim per axis: `value`, `evidence` (`probe:<id> <what was seen>`, or the operator's words), `basis` and `confidence` from 0 to 1.
   - `read`: a probe saw it. `inferred`: derived from other facts (a name, a model). `asked`: the operator said so.
3. **Gate the fingerprint.** All eleven axes present, evidence on every claim, no `read` evidence from a probe that needs a login.
4. **Confirm.** Show one table (axis, value, evidence, confidence), system and variant first. Apply every correction as `asked` and re-gate; loop per axis until the operator confirms. Record who and when. This is the stop.
5. **Select.** For each confirmed value find its row in the axes file and take its status:
   - `proven`: a migration ran this path.
   - `documented`: the vendor documents a path and none was run.
   - `open`: neither.

   A value the axes file does not know is `one-off-or-escalate`: a minor difference is a one-off script, a major one is escalated.
6. **Assess.** Per row choose the verdict:
   - `migrates`: status `proven` and a recipe covers it.
   - `one-off-or-escalate`: a structural axis (access, presentation, layout, architecture, multisite, languages, media) with no proven recipe.
   - `not migrated: manual / services work`: a usage (personalization, forms, search, commerce, a content test, a headless rendering host) with no proven recipe. List every one of them; this is the section the reader needs most.
7. **Report** (`assessment.md`, plus `assessment.json` where a machine reads it; shape in `references/assessment-shape.md`): the verdict (`migrates`, `migrates-in-part`, `not-doable`), the rows with their status, six counts, risk flags, and the axes found absent. A count the input could not know is "not read", never a guess. Say what the detection cannot see: a form, search or commerce usage found by the name of a rendering is missed if it is named otherwise.
8. **Stop.** Tell the operator what is listed as manual work. An assessment closes the run; no extraction, no recreate, no write follows from it.

## Aids

Scripts are aids, the gates above are imperatives. A clone export of the migration flow ships them under `.agent/packs/platform/content-sdk/migrate/scripts/`: `fingerprint.mjs --validate <fingerprint.json>` (step 3), `select-recipes.mjs` (step 5), `assess.mjs` (steps 6 and 7) and `assess.mjs --validate <assessment.json>`, which rejects an effort field at any depth and must exit 0. They need the rest of that export (its source pack and schemas), so they are not bundled here. Without them, write the same files by hand against `references/assessment-shape.md` and check the gates yourself.

## References

- `references/axes-sitecore.md`: the eleven axes of a Sitecore source with every known value and its status. Generated from the source pack's variation map; do not edit it.
- `references/assessment-shape.md`: the fingerprint and assessment shapes, the evidence bases and the verdicts.
