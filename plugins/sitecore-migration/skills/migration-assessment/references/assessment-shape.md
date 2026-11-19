# Fingerprint and assessment shapes

The shapes the procedure writes. Keep them as written: a gate that reads them rejects an unknown field.

## The eleven axes

`access`, `presentation`, `layout`, `architecture`, `multisite`, `languages`, `personalization`, `forms`, `search`, `media`, `commerce`. A fingerprint holds all eleven and no other.

## fingerprint.json

```json
{
  "fingerprint_version": 1,
  "system": { "value": "<source family>", "variant": "<variant or null>", "evidence": ["<operator's words>"], "basis": "asked", "confidence": 1, "confirmed_by": null },
  "axes": { "access": { "value": "<a row of the axes file, or free text>", "evidence": ["probe:<id> <what was seen>"], "basis": "read", "confidence": 0.8 } },
  "input": { "mode": "live", "ref": null }
}
```

- `basis`: `read` (a cheap read-only probe saw it), `inferred` (derived from other facts), `asked` (the operator said so).
- `confirmed_by` stays null until the operator confirms, and is set only on that answer. `input.mode` is `live` (a scan of the running source or its repo) or `model` (derived from an existing neutral model).

## assessment.json

```json
{
  "fingerprint_ref": "fingerprint.json",
  "input_mode": "model",
  "verdict": "migrates-in-part",
  "rows": [
    { "axis": "forms", "value": "<value>", "status": "documented", "recipe": null, "verdict": "not migrated: manual / services work", "found": 3 }
  ],
  "counts": { "sites": 1, "languages": 3, "templates": 120, "renderings": 45, "routes": 52, "items": null },
  "risk_flags": ["<one plain sentence each>"],
  "absent_axes": ["commerce"]
}
```

- `verdict`: `migrates` (every row migrates), `migrates-in-part`, or `not-doable` (the scan says the source cannot be read at all).
- Row `verdict`: `migrates` needs `status: proven` and a recipe; `one-off-or-escalate` for a structural axis without one; `not migrated: manual / services work` for a usage without one. `status` is null where no row names the value. `found` is how many of the usage a model carries (model input only).
- `counts` holds exactly six nouns: sites, languages, templates, renderings, routes, items. An integer, or null where the input could not know it (a scan reads no content).
- No field for hours, cost, effort or size, and no value that quotes one.
