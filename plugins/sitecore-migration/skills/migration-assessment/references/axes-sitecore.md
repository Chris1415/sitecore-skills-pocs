# Sitecore source: the eleven axes

Generated from the source pack's variation map; do not edit by hand. Each row is one value an axis can take, with its status:

- **proven**: a migration ran this path.
- **documented**: Sitecore documents a path and no migration has run it.
- **open**: neither. A usage (personalization, forms, search, commerce) without a proven row is reported as manual / services work.

Access rungs in the labels: 0 = a repo or install packages, no running instance; 1 = the public URL only; 2 = a live read of the backend; 3 = backend plus code.

Total: 94 rows (28 proven, 29 documented, 37 open).

## Access and storage (`access`)

| Value | Status |
|---|---|
| Live read, XP/XM 10.4, ItemService REST with cookie login (rung 2) | proven |
| Live read, Authoring and Management GraphQL (10.3+, off by default) | open |
| Repo, Unicorn / Rainbow YAML, no running instance (rung 0) | proven |
| Install packages only, no repo or instance (rung 0) | proven |
| Repo, SCS (`*.module.json`, YAML) | documented |
| Repo, TDS (Team Development for Sitecore) | open |
| URL only, scrape to neutral model (rung 1) | proven |
| URL + backend + code (rung 3, portability inventory) | open |
| Source version XP 10.4 | proven |
| Source version 9.x (repo or packages) | proven |
| Source version 10.0-10.3, live read | open |
| Source version 8.x or older | open |
| Live read blocked (no admin, locked-down managed cloud) | open |
| Sitecore-provided content transfer tool (XM/XP to SitecoreAI, keeps hierarchy, no restructuring) | documented |
| Developer items (templates, renderings, layouts): client serialization, else the content read API plus baseline subtraction | proven |
| Page composition (rendering x placeholder x datasource) read from __Final Renderings | proven |
| Binding and assets from the source code repo (fields a rendering outputs, SCSS, tokens, fonts, icons) | open |
| Master and core database backup restored into an operator-controlled instance (last resort) | open |

## Presentation technology (`presentation`)

| Value | Status |
|---|---|
| SXA MVC | proven |
| MVC, Helix (non-SXA) | proven |
| WebForms layouts and sublayouts with XSLT renderings | proven |
| MVC, custom non-Helix controllers and code-behind logic | open |
| JSS (React/Next.js) to Content SDK App Router | documented |
| Headless SXA (Next.js) to Content SDK App Router | documented |
| Content SDK 1.x to 2.x (older App Router or Pages Router) | documented |
| JSS Angular | documented |
| JSS Vue or other frameworks | open |
| ASP.NET Core rendering SDK head | open |
| Redesign onto a new front end (`presentation_values: redesign`) | open |
| Presentation intent: clone (rebuild the components from the visuals against the migrated model) | proven |
| Presentation intent: port (carry a headless source onto the Content SDK) | documented |
| Presentation intent: none (content migrated, no presentation carried) | open |

## Layout model (`layout`)

| Value | Status |
|---|---|
| SXA grid, page designs and partial designs to headless SXA | proven |
| Helix MVC layout: per-page presentation re-keyed onto owners in dynamic placeholder form, header and footer as partial designs | proven |
| WebForms layout with sublayouts and static placeholders | proven |
| Rendering variants, parameters and styles carried | proven |
| Grid and column sublayouts to stock Container + Column Splitter | proven |
| Layout stored on page-template standard values | open |
| Page branches for landing and campaign pages | open |
| Per-language layout delta (`composition_by_language`) | open |
| Per-page-type page designs beyond header/footer | open |
| Devices (mobile, print layouts) | documented |

## Architecture (Helix or not) (`architecture`)

| Value | Status |
|---|---|
| Helix Foundation / Feature / Project layering | proven |
| SXA-based architecture | proven |
| Non-Helix, non-SXA (flat or ad hoc templates) | open |
| Mixed Helix + legacy modules | open |
| Repo with SXA or SCS only, no rendering code | open |
| Custom pipelines, processors, code-behind business logic | open |

## Multisite (`multisite`)

| Value | Status |
|---|---|
| Single site into one collection | proven |
| Several sibling sites from one instance, each recreated | proven |
| Site config definitions to collection + site + Site Grouping; rename, swap and split (/migrate step 7d) | proven |
| `Global` / shared content folder to site `Data` folder | proven |
| Shared site for cross-site content | open |
| Microsites and sister sites as sites in one collection with sharing | open |
| Hybrid cut-over with request routing between old and new site | documented |
| Many sites (10 or more) from one source | open |

## Languages and versioning (`languages`)

| Value | Status |
|---|---|
| Single language (default) | proven |
| Multiple languages, all carried | proven |
| Language fallback (Site Grouping + Edge setting) | documented |
| Newest final version plus prior versions above it | open |
| Workflow state and workflow definitions | open |
| Unversioned, shared and versioned fields that differ per language | open |

## Personalization and testing (`personalization`)

| Value | Status |
|---|---|
| XP personalization rules, profiles, patterns | documented |
| Experience Optimization content tests | documented |
| xDB contacts, history, goals | documented |
| Analytics, FXM, EXM, marketing automation | documented |
| Personalization wiring in the head app (`personalize()`) | documented |
| Automated rebuild of rules into variants | open |
| Portability report of what is dropped (XP flag) | open |

## Forms (`forms`)

| Value | Status |
|---|---|
| WFFM (Web Forms for Marketers, 8.x / 9.0) | documented |
| Sitecore Forms (XP 9.1+) | documented |
| Custom MVC or WebForms forms posting to controllers or handlers | documented |
| BYOC or external forms | documented |
| Render path in the head app (Content SDK `Form` component, FormId) | documented |
| Automated rebuild of a source form into SitecoreAI Forms (fields, logic, actions, webhook) | open |

## Search (`search`)

| Value | Status |
|---|---|
| Solr content search pages (ContentSearch API, results components) | documented |
| SXA search components (search box, results, facets) | documented |
| Custom search indexes in code | documented |
| Sitecore Search or Discover already in use | documented |
| Phased approach: keep Solr first, move search later | documented |
| Third-party engine (external index) | open |
| Integrated search sources + Content SDK search UI as a migration target | open |

## Media (`media`)

| Value | Status |
|---|---|
| Media Library items read from the live instance, scoped publish of the media root | proven |
| Media in a 1:1 recreate, links resolved on Edge | proven |
| Media scraped from a URL into an asset bundle (admissible blueprint) | proven |
| Media Library items from a repo or install package (blobs) | open |
| DAM / Content Hub linked media (CMP and DAM connector) | documented |
| Large media volume (bulk) | documented |
| Media on external CDN or file system outside the library | open |

## Commerce (`commerce`)

| Value | Status |
|---|---|
| No commerce on the source | open |
| Sitecore Experience Commerce (XC), Commerce Connect, SXA Storefront | documented |
| OrderCloud (headless commerce) as the target backend | documented |
| uCommerce | open |
| Custom or third-party commerce integration in code | open |
