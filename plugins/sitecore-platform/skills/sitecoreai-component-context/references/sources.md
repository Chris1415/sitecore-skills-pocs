# Sources: what to read, how to reach it, what it cannot tell

Use **every source that is available** and gather all you can: each one sees something the others do not. This file is self-contained: nothing here needs another skill, though the ones named "if installed" go deeper. Every live read is **read-only**; this skill never writes to a tenant.

## Step 0: find out what you have

Do this before anything else and write the answer down as the run's **source list** (it goes into the README):

| Source | How to tell it is there |
|---|---|
| Serialized items | a `sitecore.json` whose `modules` globs point at `*.module.json` files; each module's `items.includes[].path` names the Sitecore paths it holds, and the `.yml` files below it start with `ID:`, `Parent:`, `Template:`, `Path:` lines. Search the workspace and sibling folders; ask the operator if you find none. |
| Head-app code | a `src/components/` folder, usually with a generated `.sitecore/component-map.ts` |
| Marketer MCP | tools named like `list_sites`, `get_all_pages_by_site`, `get_components_on_page` among your tools (the prefix depends on the client) |
| Developer MCP | a Sitecore MCP server with tools such as `list_sites` and `list_content_types` (beta: the set changes) |
| Authoring GraphQL | an automation client the operator has configured (client id and secret in the environment, never in chat), plus the tenant's CM host |
| Test pages | a page tree such as `Components Preview` under the site's start item, with one page per component |
| Decision notes, spec, brand voice | files such as `docs/build-decisions.md`, a PRD, a brand kit |

**Before the first live read, ask the operator which tenant, environment and site the live sources are bound to**, and confirm it with one read (the site list must contain the site you are documenting). An MCP URL names no tenant, so a read-back through it proves nothing about the binding.

Nothing available but one source is still a guide: say which sources were missing and mark what only they could show as `(unverified)`.

## How to read each source, and its limits

### Serialized items (the base)

Run `scripts/inventory.mjs --items <dir>[,<dir>] --site <site path>` over every module folder that holds the site, its templates and its renderings. It needs nothing else. **Limits:** only as fresh as the last pull and only what the modules include; field help text is often empty.

### Head-app code

Pass `--app <head app>` to the inventory; then read each component's own files. Gives the fields and params the code reads, empty states (what is really required), variant exports and helpers. **Limits:** nothing about content.

**Without code**, the rendering's stored `ComponentQuery` (in the inventory) is the best substitute: it names the fields the component really receives, row limits (`first: 6`) and fields read from linked items. Required-ness then comes from the query plus what every real datasource fills; a behaviour claim nothing shows stays `(unverified)`.

### Marketer MCP: real content and real pages

| Question | Tool |
|---|---|
| Which sites, and the site's id | `list_sites`, `get_site_information` |
| Every page of the site (also those not serialized) | `get_all_pages_by_site` |
| Components on a page, in order, with datasource and variant | `get_components_on_page` |
| A datasource's real field values and its child rows | `get_content_item_by_path` / `get_content_item_by_id` |
| What may be added to a placeholder | `get_allowed_comps_by_ph` |
| The site's component list (ID, name, datasource options) | `list_components`, `get_component` |
| Every datasource of a component | `search_component_ds` |
| How a page looks | `get_page_screenshot`, `get_page_html`, `get_page_preview_url` |

Tool names were taken from one client on 2026-12-15: match by name, ignore the prefix. **Never call a tool that writes** (`create_*`, `update_*`, `add_*`, `remove_*`, `move_*`, `delete_*`, `set_*`). **Limits:** no template definitions, help text or standard values.

### Developer MCP: schema

List its tools first. Use the ones that list sites, components and content types (templates) and read their fields. Measured on 2026-11-03: `list_sites` worked; `list_content_types` with `pageSize=1` returned 400, so retry without paging arguments before concluding it fails. **Limits:** beta; schema only, no pages or content.

### Authoring GraphQL: everything else

Only when the operator has configured an automation client. Token: `POST https://auth.sitecorecloud.io/oauth/token` with `grant_type=client_credentials`, the client id and secret, and `audience=https://api.sitecorecloud.io` (literal). Endpoint: `POST https://<CM host>/sitecore/api/authoring/graphql/v1` with `Authorization: Bearer <token>`. One query reads any item, templates included:

```graphql
query Item($path: String!, $language: String!) {
  item(where: { path: $path, language: $language }) {
    name
    path
    template { name }
    fields(excludeStandardFields: true, ownFields: false, withLanguageFallback: false) {
      nodes { name value templateField { type } }
    }
    children(first: 100) { nodes { name path template { name } } }
  }
}
```

The three `fields` arguments have no defaults: leave one out and the query fails. Use it for field help text and sources, standard values, insert options (`insertOptions { name }`), the site's `Settings/Site Grouping`, and any page or datasource the other sources missed. Never print the token. If installed, `sitecoreai-auth` and `sitecoreai-graphql-schemas` go deeper.

### Test pages

When the site has a test-page tree (one page per component, every variant placed with full content), read each page with the Marketer MCP or a screenshot: it is the only place every variant is visible. **Without one**, find each variant on real pages (`FieldNames` in the inventory, `get_components_on_page` live); a variant placed nowhere has its look written as `(unverified)`. Do not build test pages: that writes to the tenant and is outside this skill. **Limits:** test pages hold demo content: never a page story, never the Example column.

### Decision notes, spec, brand voice

Read them for intent and tone. **Limits:** they may be stale; code and items win.

## Order and precedence

1. **Snapshot first**: the inventory over serialized items and the head app, when they exist. Fast, complete for what it holds, needs no tenant.
2. **Fill each gap from the narrowest live source**: schema from the Developer MCP or Authoring GraphQL, content and pages from the Marketer MCP, variant looks from test pages.
3. **No serialized items at all**: build the same facts live (sites and pages and their components from the Marketer MCP, components and templates from the Developer MCP or Authoring GraphQL). `inventory.mjs` reads files only, so run `check-guide.mjs` without `--inventory` and say in the README that coverage was checked by hand against the live component list.
4. **When sources disagree**: the live tenant wins for content and placement, code wins for behaviour, the snapshot is the record of what is deployed from source. Write a disagreement down as a gotcha or `(unverified)`; never pick silently.

## Recording it

Name the source of every fact in the reference's `_Source:_` line, live reads included (`Marketer MCP get_components_on_page /Home, 2026-12-15`). A fact no available source could show is `(unverified)`. The README lists the sources used and those that were not available.
